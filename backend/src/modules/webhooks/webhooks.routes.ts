import { Router, Request, Response } from "express";
import crypto from "crypto";
import Stripe from "stripe";
import { config } from "../../config/index";
import { supabaseAdmin } from "../../config/supabase";
import { logger } from "../../config/logger";
import { aiConciergeService } from "../ai-concierge/ai-concierge.service";
import { paymentService } from "../payments/payments.service";
import { sendInstagramDM, hideInstagramComment, likeInstagramComment, checkFollowerStatus } from "../../common/services/meta-graph.service";
import { claudeService } from "../../common/services/claude.service";
import { emailService } from "../../common/services/email.service";
import { whatsappService } from "../../common/services/whatsapp.service";
import { dripIQService } from "../drip-iq/drip-iq.service";
import { cache } from "../../config/redis";


const router = Router();

// ── Kill switch helper ────────────────────────────────────────────────────────
const KILL_SWITCH_TTL = 30;

async function isKillSwitchActive(key: "autodm_kill_switch" | "ai_kill_switch"): Promise<boolean> {
  const cacheKey = `platform_config:${key}`;

  try {
    const cached = await cache.get<{ value: unknown }>(cacheKey);
    if (cached !== null) {
      return cached.value === true || cached.value === "true";
    }
  } catch {
    // Redis unavailable — fall through to DB
  }

  const { data } = await supabaseAdmin
    .from("platform_config")
    .select("value")
    .eq("key", key)
    .single();

  const isActive = data?.value === true || data?.value === "true";

  try {
    await cache.set(cacheKey, { value: data?.value ?? false }, KILL_SWITCH_TTL);
  } catch {
    // Redis unavailable — continue without caching
  }

  return isActive;
}

// ── Meta Instagram Webhook ────────────────────────────────────────────────────

router.get("/meta", (req: Request, res: Response) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token === config.meta.webhookVerifyToken) {
    logger.info("Meta webhook verified");
    res.status(200).send(challenge);
    return;
  }
  res.status(403).json({ error: "Verification failed" });
});

router.post("/meta", async (req: Request, res: Response) => {
  const signature = req.headers["x-hub-signature-256"] as string;
  if (!signature) { res.status(401).json({ error: "Missing signature" }); return; }

  const rawBody = (req as any).rawBody as Buffer;
  const expected = `sha256=${crypto.createHmac("sha256", config.meta.appSecret).update(rawBody).digest("hex")}`;

  if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
    logger.warn("Meta webhook signature mismatch");
    res.status(401).json({ error: "Invalid signature" });
    return;
  }

  // Acknowledge immediately — Meta requires < 20s response
  res.status(200).json({ received: true });

  processMetaWebhook(req.body as MetaWebhookPayload).catch((err) =>
    logger.error({ err }, "Error processing Meta webhook")
  );
});

interface MetaWebhookPayload {
  object: "instagram" | "page";
  entry: Array<{
    id: string;
    changes?: Array<{ field: string; value: any }>;
    messaging?: Array<any>;
  }>;
}

async function processMetaWebhook(payload: MetaWebhookPayload): Promise<void> {
  for (const entry of payload.entry) {
    const changes: Array<{ field: string; value: any }> = (entry as any).changes ?? [];
    for (const change of changes) {
      if (change.field === "comments") await processCommentEvent(entry.id, change.value);
      else if (change.field === "messages") await processDMEvent(entry.id, change.value);
      else if (change.field === "story_insights") await processStoryReplyEvent(entry.id, change.value);
      else if (change.field === "mentions") await processStoryMentionEvent(entry.id, change.value);
    }
    for (const msg of entry.messaging ?? []) {
      await processInboundDM(entry.id, msg);
    }
  }
}

async function processCommentEvent(igAccountId: string, value: any): Promise<void> {
  if (!value.from || !value.text) return;

  const { data: account } = await supabaseAdmin
    .from("instagram_accounts")
    .select("user_id, id")
    .eq("ig_user_id", igAccountId)
    .single();

  if (!account) return;

  const commentText = value.text.toUpperCase().trim();

  // Check platform kill switch (cached — avoids DB hit on every comment)
  if (await isKillSwitchActive("autodm_kill_switch")) {
    logger.info({ igAccountId }, "AutoDM kill switch active — skipping");
    return;
  }

  const { data: automations } = await supabaseAdmin
    .from("automations")
    .select("*")
    .eq("user_id", account.user_id)
    .eq("status", "active")
    .contains("trigger_types", ["comment"]);

  const matched = automations?.find((a) => commentText.includes(a.keyword));

  // FIX: Store the comment immediately with a pending classification status.
  // Keyword match and DM queue don't need AI — handle them now.
  // Spam detection and comment rules are deferred to the background.
  const { data: commentRecord } = await supabaseAdmin.from("comment_events").insert({
    user_id: account.user_id,
    ig_account_id: account.id,
    commenter_ig_user_id: value.from.id,
    commenter_username: value.from.username ?? value.from.id,
    comment_text: value.text,
    post_ref: value.media?.id ?? null,
    comment_type: matched ? "keyword" : "pending",  // ← "pending" until AI runs
    is_liked: false,
    is_hidden: false,
    dm_triggered: !!matched,
  }).select().single();

  // FIX: Keyword-triggered DM queue runs immediately — no AI needed for this.
  if (matched) {
    const gate = matched.follower_gate;

    if (gate !== "everyone") {
      const followerStatus = await checkFollowerStatus(account.id, value.from.id);
      const passes =
        followerStatus === "unknown"
          ? true
          : gate === "followers_only"
          ? followerStatus === "follower"
          : followerStatus === "non_follower";

      if (!passes) {
        logger.info(
          { gate, followerStatus, commenterId: value.from.id, automationId: matched.id },
          "DM blocked by follower gate"
        );

        if (commentRecord) {
          await supabaseAdmin
            .from("comment_events")
            .update({
              dm_triggered: false,
              metadata: { gate_blocked: true, gate, followerStatus },
            })
            .eq("id", commentRecord.id);
        }

        // Still classify in background even if DM was blocked
        classifyCommentAsync(account, commentRecord?.id ?? null, value).catch((err) =>
          logger.error({ err }, "Background comment classification failed")
        );
        return;
      }
    }

    const message = matched.message_template.replace(/\{name\}/gi, value.from.username ?? "there");

    await supabaseAdmin.from("dm_queue").insert({
      automation_id: matched.id,
      ig_account_id: account.id,
      recipient_ig_user_id: value.from.id,
      recipient_username: value.from.username ?? value.from.id,
      message,
      status: "queued",
      scheduled_at: new Date().toISOString(),
    });

    await supabaseAdmin
      .from("automations")
      .update({ queue_remaining: (matched.queue_remaining ?? 0) + 1 })
      .eq("id", matched.id);
  }

  // FIX: AI classification runs in the background — fire and forget.
  // Spam hiding and comment rules are applied once classification completes.
  // This returns immediately and does NOT block the current comment handler.
  classifyCommentAsync(account, commentRecord?.id ?? null, value).catch((err) =>
    logger.error({ err }, "Background comment classification failed")
  );
}

/**
 * Runs Claude AI classification for a stored comment in the background.
 * Updates comment_type, hides spam, and applies routing rules once done.
 * Never called on the hot path — always fire-and-forget.
 */
async function classifyCommentAsync(
  account: { user_id: string; id: string },
  commentEventId: string | null,
  value: any
): Promise<void> {
  try {
    const { type: commentType } = await claudeService.classifyComment(value.text);

    // Update the stored record with the real classification
    if (commentEventId) {
      await supabaseAdmin
        .from("comment_events")
        .update({ comment_type: commentType })
        .eq("id", commentEventId);
    }

    // Auto-hide spam via Meta Graph API
    if (commentType === "spam" && commentEventId) {
      await hideInstagramComment(account.id, value.id, true);
      await supabaseAdmin
        .from("comment_events")
        .update({ is_hidden: true })
        .eq("id", commentEventId);
    }

    // Apply comment routing rules
    await applyCommentRules(
      account.user_id,
      account.id,
      commentEventId ?? "",
      commentType,
      value.id
    );
  } catch (err) {
    logger.error({ err, commentEventId }, "classifyCommentAsync failed");
    // Non-fatal — comment is stored, DM already queued, classification just didn't update
  }
}


async function processStoryReplyEvent(igAccountId: string, value: any): Promise<void> {
  // Meta sends story replies as messaging events with a story attachment on the sender's message.
  // value.from = { id, username }, value.text = reply text, value.story = { id, ... }
  if (!value.from || !value.text) return;

  const { data: account } = await supabaseAdmin
    .from("instagram_accounts")
    .select("user_id, id")
    .eq("ig_user_id", igAccountId)
    .single();

  if (!account) return;

  // Kill switch check (cached)
  if (await isKillSwitchActive("autodm_kill_switch")) return;

  // Find automations with trigger_type = story_reply
  const { data: automations } = await supabaseAdmin
    .from("automations")
    .select("*")
    .eq("user_id", account.user_id)
    .eq("status", "active")
    .contains("trigger_types", ["story_reply"]);

  if (!automations?.length) return;

  // Story replies don't have a keyword — match the first active story_reply automation
  // or optionally match by keyword against the reply text
  const replyText = value.text.toUpperCase().trim();
  const matched =
    automations.find((a) => replyText.includes(a.keyword)) ?? automations[0];

  if (!matched) return;

  // Follower gate enforcement (same logic as comment trigger)
  if (matched.follower_gate !== "everyone") {
    const followerStatus = await checkFollowerStatus(account.id, value.from.id);
    const passes =
      followerStatus === "unknown"
        ? true
        : matched.follower_gate === "followers_only"
        ? followerStatus === "follower"
        : followerStatus === "non_follower";

    if (!passes) {
      logger.info({ gate: matched.follower_gate, followerStatus }, "Story reply DM blocked by follower gate");
      return;
    }
  }

  const message = matched.message_template.replace(/\{name\}/gi, value.from.username ?? "there");

  await supabaseAdmin.from("dm_queue").insert({
    automation_id: matched.id,
    ig_account_id: account.id,
    recipient_ig_user_id: value.from.id,
    recipient_username: value.from.username ?? value.from.id,
    message,
    status: "queued",
    scheduled_at: new Date().toISOString(),
  });

  await supabaseAdmin
    .from("automations")
    .update({ queue_remaining: (matched.queue_remaining ?? 0) + 1 })
    .eq("id", matched.id);

  logger.info({ igAccountId, fromId: value.from.id, automationId: matched.id }, "Story reply DM queued");
}

async function processStoryMentionEvent(igAccountId: string, value: any): Promise<void> {
  // Meta fires a "mentions" change when someone @-mentions your account in their story.
  // value.media_id = the story media ID, value.comment_id = the mention object ID
  // We don't get the sender's text here — we just trigger automations set to story_mention.
  if (!value.media_id) return;

  const { data: account } = await supabaseAdmin
    .from("instagram_accounts")
    .select("user_id, id")
    .eq("ig_user_id", igAccountId)
    .single();

  if (!account) return;

  // Kill switch check (cached)
  if (await isKillSwitchActive("autodm_kill_switch")) return;

  const { data: automations } = await supabaseAdmin
    .from("automations")
    .select("*")
    .eq("user_id", account.user_id)
    .eq("status", "active")
    .contains("trigger_types", ["story_mention"]);

  if (!automations?.length) return;

  // For mentions we need the mentioner's IG user ID — fetch from Meta Graph API
  // using the comment_id (mention object). Fall back gracefully if unavailable.
  let mentionerIgUserId: string | null = null;
  let mentionerUsername: string = "there";

  try {
    const { getInstagramMentionDetails } = await import("../../common/services/meta-graph.service.js");
    const mention = await getInstagramMentionDetails(account.id, value.media_id, value.comment_id);
    mentionerIgUserId = mention?.from?.id ?? null;
    mentionerUsername = mention?.from?.username ?? "there";
  } catch (err) {
    logger.warn({ err, igAccountId }, "Could not fetch mention details from Meta API — skipping story mention DM");
    return;
  }

  if (!mentionerIgUserId) return;

  const matched = automations[0];
  const message = matched.message_template.replace(/\{name\}/gi, mentionerUsername);

  await supabaseAdmin.from("dm_queue").insert({
    automation_id: matched.id,
    ig_account_id: account.id,
    recipient_ig_user_id: mentionerIgUserId,
    recipient_username: mentionerUsername,
    message,
    status: "queued",
    scheduled_at: new Date().toISOString(),
  });

  await supabaseAdmin
    .from("automations")
    .update({ queue_remaining: (matched.queue_remaining ?? 0) + 1 })
    .eq("id", matched.id);

  logger.info({ igAccountId, mentionerIgUserId, automationId: matched.id }, "Story mention DM queued");
}


async function applyCommentRules(
  userId: string,
  igAccountId: string,
  commentEventId: string,
  commentType: string,
  metaCommentId: string
): Promise<void> {
  const { data: rules } = await supabaseAdmin
    .from("comment_rules")
    .select("*")
    .eq("user_id", userId)
    .eq("is_active", true)
    .eq("trigger_type", commentType);

  if (!rules?.length) return;

  for (const rule of rules) {
    if (rule.action_type === "hide") {
      await hideInstagramComment(igAccountId, metaCommentId, true);
    } else if (rule.action_type === "like") {
      await likeInstagramComment(igAccountId, metaCommentId);
    }
  }
}

async function processDMEvent(igAccountId: string, value: any): Promise<void> {
  const messaging = value.messaging;
  if (!messaging?.length) return;
  for (const msg of messaging) {
    await processInboundDM(igAccountId, msg);
  }
}

async function processInboundDM(
  igAccountId: string,
  msg: { sender: { id: string; username?: string }; recipient: { id: string }; message?: { text: string } }
): Promise<void> {
  if (!msg.message?.text) return;

  const { data: account } = await supabaseAdmin
    .from("instagram_accounts")
    .select("user_id, id")
    .eq("ig_user_id", msg.recipient.id)
    .single();

  if (!account) return;

  // Resolve a human-readable username — Meta webhooks only guarantee sender.id.
  // We check dm_queue first (stored when the AutoDM fired), then fall back to
  // the numeric IG user ID so downstream code always has a non-null string.
  const { data: dmSenderRecord } = await supabaseAdmin
    .from("dm_queue")
    .select("recipient_username")
    .eq("ig_account_id", account.id)
    .eq("recipient_ig_user_id", msg.sender.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .single();

  const followerUsername =
    msg.sender.username ??
    dmSenderRecord?.recipient_username ??
    msg.sender.id;


  // ── Resolve automation ID (null = direct DM, no keyword trigger) ──────────
  const { data: dmRecord } = await supabaseAdmin
    .from("dm_queue")
    .select("automation_id")
    .eq("ig_account_id", account.id)
    .eq("recipient_ig_user_id", msg.sender.id)
    .eq("status", "sent")
    .order("created_at", { ascending: false })
    .limit(1)
    .single();

  const automationId = dmRecord?.automation_id ?? null;

  // ── STEP 1: Automation active session → continue DripIQ ──────────────────
  // If there's already an active qualification session, always continue it.
  // This is the existing automation-triggered flow — unchanged.
  try {
    const handled = await dripIQService.handleInboundDM(
      account.user_id,
      igAccountId,
      automationId,
      msg.sender.id,
      followerUsername,
      msg.message.text,
      account.id
    );

    if (handled) {
      logger.info({ userId: account.user_id, followerIgId: msg.sender.id }, "DripIQ handled inbound DM (automation session)");
      return;
    }
  } catch (err) {
    logger.error({ err }, "DripIQ handleInboundDM threw — continuing");
  }

  // ── STEP 2: AI Concierge (creator_pro / agency only) ─────────────────────
  // Check AI kill switch (cached)
  if (await isKillSwitchActive("ai_kill_switch")) {
    await supabaseAdmin.from("ai_conversations").upsert({
      user_id: account.user_id,
      ig_account_id: account.id,
      follower_ig_user_id: msg.sender.id,
      follower_username: followerUsername,
      last_message: msg.message.text,
      ai_reply: null,
      status: "needs_review",
    }, { onConflict: "user_id,follower_ig_user_id" });
    return;
  }

  const { data: kb } = await supabaseAdmin
    .from("ai_knowledge_base")
    .select("*")
    .eq("user_id", account.user_id)
    .single();

  const { data: profile } = await supabaseAdmin
    .from("profiles")
    .select("plan")
    .eq("id", account.user_id)
    .single();

  let aiReply: string | null = null;
  let status: "replied" | "needs_review" = "needs_review";

  if (kb?.ai_enabled && profile && ["creator_pro", "agency"].includes(profile.plan)) {
    const month = new Date().toISOString().slice(0, 7);
    const { data: usage } = await supabaseAdmin
      .from("usage_counters")
      .select("ai_replies_sent")
      .eq("user_id", account.user_id)
      .eq("month", month)
      .single();

    const { PLAN_LIMITS } = await import("../../common/utils/plan-limits.js");
    type PT = "free" | "link_pro" | "dm_starter" | "creator" | "creator_pro" | "agency";
    const limits = PLAN_LIMITS[(profile.plan as PT) ?? "free"];
    const used = usage?.ai_replies_sent ?? 0;

    if (used < limits.maxAiRepliesPerMonth) {
      const result = await aiConciergeService.generateAIReply(
        msg.message.text,
        kb.faq_content,
        kb.tone
      );

      if (result.matched) {
        // ── AI Concierge → DripIQ handoff ──────────────────────────────────
        // Before answering from FAQ, check if this message is business-relevant.
        // If relevant → DripIQ qualifies the lead instead of Concierge answering.
        try {
          const dripSettings = await dripIQService.getSettings(account.user_id);
          if (dripSettings?.is_enabled && dripSettings.context?.trim()) {
            const isRelevant = await dripIQService.isMessageRelevant(msg.message.text, dripSettings.context);
            if (isRelevant) {
              const dripHandled = await dripIQService.handleInboundDM(
                account.user_id,
                igAccountId,
                automationId,
                msg.sender.id,
                followerUsername,
                msg.message.text,
                account.id
              );
              if (dripHandled) {
                logger.info({ userId: account.user_id, followerIgId: msg.sender.id }, "AI Concierge → DripIQ handoff: lead qualified");
                return;
              }
            }
          }
        } catch (err) {
          logger.error({ err }, "DripIQ handoff check threw — falling back to AI Concierge answer");
        }
        // ── End handoff — message was not relevant, answer from FAQ ────────

        aiReply = result.reply;
        status = "replied";

        try {
          await sendInstagramDM(account.id, msg.sender.id, aiReply);
        } catch (err) {
          logger.error({ err }, "Failed to send AI DM reply via Meta API");
          status = "needs_review";
          aiReply = result.reply;
        }
      }
    } else {
      logger.warn({ userId: account.user_id, used, limit: limits.maxAiRepliesPerMonth }, "AI reply limit reached");
    }
  }

  // ── STEP 3: Direct DM + context set → DripIQ ─────────────────────────────
  // No automation, no active session, AI Concierge didn't fire or didn't match.
  // If user has set a context in DripIQ settings, check relevance and qualify.
  if (!automationId && status === "needs_review") {
    try {
      const dripSettings = await dripIQService.getSettings(account.user_id);
      if (dripSettings?.is_enabled && dripSettings.context?.trim()) {
        const dripHandled = await dripIQService.handleInboundDM(
          account.user_id,
          igAccountId,
          null,
          msg.sender.id,
          followerUsername,
          msg.message.text,
          account.id
        );
        if (dripHandled) {
          logger.info({ userId: account.user_id, followerIgId: msg.sender.id }, "DripIQ started from direct DM via context setting");
          return;
        }
      }
    } catch (err) {
      logger.error({ err }, "DripIQ direct DM check threw — saving as needs_review");
    }
  }

  await supabaseAdmin.from("ai_conversations").upsert({
    user_id: account.user_id,
    ig_account_id: account.id,
    follower_ig_user_id: msg.sender.id,
    follower_username: followerUsername,
    last_message: msg.message.text,
    ai_reply: aiReply,
    status,
  }, { onConflict: "user_id,follower_ig_user_id" });

  if (aiReply && status === "replied") {
    await supabaseAdmin.rpc("increment_usage_counter", {
      p_user_id: account.user_id,
      p_month: new Date().toISOString().slice(0, 7),
      p_field: "ai_replies_sent",
    });

    await supabaseAdmin.from("analytics_events").insert({
      user_id: account.user_id,
      ig_account_id: account.id,
      event_type: "ai_reply",
      metadata: { follower_id: msg.sender.id },
    });
  }
}

// ── Razorpay Webhook ──────────────────────────────────────────────────────────

router.post("/razorpay", async (req: Request, res: Response) => {
  const signature = req.headers["x-razorpay-signature"] as string;
  const rawBody = (req as any).rawBody as Buffer;

  const expected = crypto
    .createHmac("sha256", config.razorpay.webhookSecret)
    .update(rawBody)
    .digest("hex");

  if (!signature || !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
    logger.warn("Razorpay webhook signature mismatch");
    res.status(401).json({ error: "Invalid signature" });
    return;
  }

  res.status(200).json({ received: true });

  const event = req.body as any;
  const notes = event.payload?.payment?.entity?.notes ?? event.payload?.subscription?.entity?.notes;
  const userId = notes?.user_id;
  const plan = notes?.plan;
  const couponId = notes?.coupon_id || null;

  if (!userId || !plan) {
    logger.warn({ event: event.event }, "Razorpay webhook missing user_id or plan in notes");
    return;
  }

  try {
    if (event.event === "payment.captured" || event.event === "subscription.activated") {
      const amount = event.payload?.payment?.entity?.amount ?? 0;
      const paymentId = event.payload?.payment?.entity?.id ?? event.payload?.subscription?.entity?.id;

      await paymentService.activatePlan(userId, plan, amount, "INR", "razorpay", paymentId, couponId);

      // Fetch user details for notifications
      const { data: profile } = await supabaseAdmin
        .from("profiles")
        .select("email, display_name, phone")
        .eq("id", userId)
        .single();

      if (profile) {
        await emailService.sendPaymentConfirmation(
          profile.email, profile.display_name, plan, amount, "INR", paymentId
        );
        if (profile.phone) {
          await whatsappService.sendPaymentConfirmation(
            profile.phone, profile.display_name, plan, amount, "INR"
          );
        }
      }

      logger.info({ userId, plan }, "Plan activated via Razorpay webhook");
    }

    if (event.event === "payment.failed") {
      const amount = event.payload?.payment?.entity?.amount ?? 0;
      const retryUrl = `${config.frontendUrl}/dashboard/settings?tab=billing&action=retry`;

      const { data: profile } = await supabaseAdmin
        .from("profiles")
        .select("email, display_name, phone")
        .eq("id", userId)
        .single();

      if (profile) {
        await emailService.sendPaymentFailed(
          profile.email, profile.display_name, plan, amount, "INR", retryUrl
        );
        if (profile.phone) {
          await whatsappService.sendPaymentFailed(
            profile.phone, profile.display_name, plan, amount, "INR", retryUrl
          );
        }
      }

      // Schedule payment failed reminders
      const retryIntervals = [{ hours: 1, attempt: 1 }, { hours: 24, attempt: 2 }, { hours: 72, attempt: 3 }];
      const reminders = retryIntervals.map(({ hours, attempt }) => ({
        user_id: userId,
        type: "payment_failed" as const,
        channel: "both" as const,
        scheduled_at: new Date(Date.now() + hours * 3600 * 1000).toISOString(),
        status: "pending" as const,
        attempt_number: attempt,
        metadata: { plan, amount, currency: "INR", retry_url: retryUrl },
      }));

      await supabaseAdmin.from("payment_reminders").insert(reminders);
      logger.info({ userId, plan }, "Payment failed — reminders scheduled");
    }

    if (event.event === "refund.processed") {
      await supabaseAdmin
        .from("invoices")
        .update({ status: "refunded" })
        .eq("provider_payment_id", event.payload?.refund?.entity?.payment_id ?? "");

      await supabaseAdmin.from("subscription_events").insert({
        user_id: userId,
        event_type: "refunded",
        from_plan: plan,
        initiated_by: "system",
        reason: "Razorpay refund processed",
      });
    }
  } catch (err) {
    logger.error({ err, event: event.event, userId }, "Error processing Razorpay webhook");
  }
});

// ── Stripe Webhook ─────────────────────────────────────────────────────────────

router.post("/stripe", async (req: Request, res: Response) => {
  const signature = req.headers["stripe-signature"] as string;
  if (!signature) { res.status(401).json({ error: "Missing Stripe signature" }); return; }

  let event: Stripe.Event;

  try {
    const stripe = new Stripe(config.stripe.secretKey, { apiVersion: "2024-06-20" });
    const rawBody = (req as any).rawBody as Buffer;
    event = stripe.webhooks.constructEvent(rawBody, signature, config.stripe.webhookSecret);
  } catch (err: any) {
    logger.warn({ err: err.message }, "Stripe webhook signature verification failed");
    res.status(400).json({ error: `Webhook error: ${err.message}` });
    return;
  }

  // Acknowledge immediately
  res.status(200).json({ received: true });

  logger.info({ type: event.type }, "Stripe event received");

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        if (session.payment_status !== "paid") break;

        const userId = session.metadata?.user_id;
        const plan = session.metadata?.plan;
        const couponId = session.metadata?.coupon_id || null;

        if (!userId || !plan) {
          logger.warn({ sessionId: session.id }, "Stripe checkout missing metadata");
          break;
        }

        const amount = session.amount_total ?? 0;
        const currency = (session.currency ?? "usd").toUpperCase();

        await paymentService.activatePlan(userId, plan, amount, currency, "stripe", session.payment_intent as string, couponId);

        // Update the order record with session status
        await supabaseAdmin
          .from("payment_orders")
          .update({ status: "paid" })
          .eq("provider_session_id", session.id);

        const { data: profile } = await supabaseAdmin
          .from("profiles")
          .select("email, display_name, phone")
          .eq("id", userId)
          .single();

        if (profile) {
          await emailService.sendPaymentConfirmation(
            profile.email, profile.display_name, plan, amount, currency, session.payment_intent as string
          );
          if (profile.phone) {
            await whatsappService.sendPaymentConfirmation(
              profile.phone, profile.display_name, plan, amount, currency
            );
          }
        }

        logger.info({ userId, plan, sessionId: session.id }, "Stripe checkout completed — plan activated");
        break;
      }

      case "payment_intent.payment_failed": {
        const intent = event.data.object as Stripe.PaymentIntent;
        const userId = intent.metadata?.user_id;
        const plan = intent.metadata?.plan;

        if (!userId || !plan) break;

        const amount = intent.amount ?? 0;
        const currency = (intent.currency ?? "usd").toUpperCase();
        const retryUrl = `${config.frontendUrl}/dashboard/settings?tab=billing&action=retry`;

        const { data: profile } = await supabaseAdmin
          .from("profiles")
          .select("email, display_name, phone")
          .eq("id", userId)
          .single();

        if (profile) {
          await emailService.sendPaymentFailed(
            profile.email, profile.display_name, plan, amount, currency, retryUrl
          );
          if (profile.phone) {
            await whatsappService.sendPaymentFailed(
              profile.phone, profile.display_name, plan, amount, currency, retryUrl
            );
          }
        }

        // Schedule reminders
        const retryIntervals = [{ hours: 1, attempt: 1 }, { hours: 24, attempt: 2 }, { hours: 72, attempt: 3 }];
        const reminders = retryIntervals.map(({ hours, attempt }) => ({
          user_id: userId,
          type: "payment_failed" as const,
          channel: "both" as const,
          scheduled_at: new Date(Date.now() + hours * 3600 * 1000).toISOString(),
          status: "pending" as const,
          attempt_number: attempt,
          metadata: { plan, amount, currency, retry_url: retryUrl },
        }));
        await supabaseAdmin.from("payment_reminders").insert(reminders);

        logger.warn({ userId, plan }, "Stripe payment failed — reminders scheduled");
        break;
      }

      case "charge.refunded": {
        const charge = event.data.object as Stripe.Charge;
        if (charge.payment_intent) {
          await supabaseAdmin
            .from("invoices")
            .update({ status: "refunded" })
            .eq("provider_payment_id", charge.payment_intent as string);

          const { data: invoice } = await supabaseAdmin
            .from("invoices")
            .select("user_id, plan")
            .eq("provider_payment_id", charge.payment_intent as string)
            .single();

          if (invoice) {
            await supabaseAdmin.from("subscription_events").insert({
              user_id: invoice.user_id,
              event_type: "refunded",
              from_plan: invoice.plan,
              initiated_by: "system",
              reason: "Stripe refund processed",
            });
          }
        }
        break;
      }

      case "customer.subscription.deleted": {
        // Stripe subscription cancelled — downgrade to free
        const subscription = event.data.object as Stripe.Subscription;
        const userId = (subscription.metadata as any)?.user_id;
        if (userId) {
          await supabaseAdmin
            .from("profiles")
            .update({ plan: "free", subscription_status: "cancelled" })
            .eq("id", userId);
        }
        break;
      }

      default:
        logger.debug({ type: event.type }, "Unhandled Stripe event type");
    }
  } catch (err) {
    logger.error({ err, type: event.type }, "Error processing Stripe event");
  }
});

export default router;
