import Bull from "bull";
import { config } from "../../config/index";
import { supabaseAdmin } from "../../config/supabase";
import { sendInstagramDM } from "../../common/services/meta-graph.service";
import { logger } from "../../config/logger";

interface DMJobData {
  dmQueueId: string;
  igAccountId: string;
  recipientIgUserId: string;
  recipientUsername: string;
  message: string;
  automationId: string;
}

let dmQueue: Bull.Queue<DMJobData> | null = null;

export function getDMQueue(): Bull.Queue<DMJobData> {
  if (dmQueue) return dmQueue;

  dmQueue = new Bull<DMJobData>("dm-sender", config.redis.url, {
    defaultJobOptions: {
      removeOnComplete: 200,
      removeOnFail: 500,
      attempts: 3,
      backoff: { type: "exponential", delay: 30_000 },
    },
    limiter: {
      max: 1,
      duration: 2000,
      bounceBack: true,
    },
  });
  dmQueue.process(1, async (job) => {
    await processDMJob(job.data);
  });

  dmQueue.on("completed", (job) => {
    logger.info({ jobId: job.id, recipient: job.data.recipientUsername }, "DM job completed");
  });

  dmQueue.on("failed", (job, err) => {
    logger.error({ jobId: job.id, recipient: job.data.recipientUsername, err }, "DM job failed");
  });

  dmQueue.on("stalled", (job) => {
    logger.warn({ jobId: job.id }, "DM job stalled");
  });

  return dmQueue;
}

async function processDMJob(data: DMJobData): Promise<void> {
  const { dmQueueId, igAccountId, recipientIgUserId, message, automationId } = data;

  // Double-check the DM hasn't been sent or claimed by another worker (idempotent)
  const { data: queueItem } = await supabaseAdmin
    .from("dm_queue")
    .select("status")
    .eq("id", dmQueueId)
    .single();

  if (!queueItem || queueItem.status === "sent" || queueItem.status === "processing") {
    // ↑ FIX: also skip "processing" — means a concurrent Bull worker already
    //   picked this up. "sent" guard remains for Bull retry scenarios.
    logger.info({ dmQueueId, status: queueItem?.status }, "DM already handled — skipping");
    return;
  }

  // Check account's subscription is still active
  const { data: account } = await supabaseAdmin
    .from("instagram_accounts")
    .select("user_id, access_token")
    .eq("id", igAccountId)
    .single();

  if (!account?.access_token) {
    await markDMFailed(dmQueueId, "No access token — Instagram account needs reconnection");
    return;
  }

  // Check monthly DM limit
  const month = new Date().toISOString().slice(0, 7);
  const { data: usage } = await supabaseAdmin
    .from("usage_counters")
    .select("dms_sent")
    .eq("user_id", account.user_id)
    .eq("month", month)
    .single();

  const { data: profile } = await supabaseAdmin
    .from("profiles")
    .select("plan")
    .eq("id", account.user_id)
    .single();

  const { PLAN_LIMITS, numericLimit } = await import("../../common/utils/plan-limits.js");
  type PT = "free" | "link_pro" | "dm_starter" | "creator" | "creator_pro" | "agency";
  const plan = (profile?.plan ?? "free") as PT;
  const limits = PLAN_LIMITS[plan];
  const sentThisMonth = usage?.dms_sent ?? 0;
  const maxDms = numericLimit(limits.maxDmsPerMonth);

  if (maxDms !== Infinity && sentThisMonth >= maxDms) {
    await markDMFailed(dmQueueId, `Monthly DM limit reached (${sentThisMonth}/${maxDms})`);
    logger.warn({ userId: account.user_id, sentThisMonth, maxDms }, "DM blocked: monthly limit reached");
    return;
  }

  try {
    // Send via Meta Graph API
    const { messageId } = await sendInstagramDM(igAccountId, recipientIgUserId, message);

    // Mark as sent in DB
    await supabaseAdmin
      .from("dm_queue")
      .update({
        status: "sent",
        sent_at: new Date().toISOString(),
        error_message: null,
      })
      .eq("id", dmQueueId);

    // Update automation counters
    await supabaseAdmin
      .from("automations")
      .update({
        dms_sent: supabaseAdmin.rpc as any, // Use increment via RPC below
        queue_remaining: 0,
      })
      .eq("id", automationId);

    // Atomic increment
    await supabaseAdmin.rpc("increment_automation_dms_sent", { p_automation_id: automationId });

    // Increment monthly usage counter
    await supabaseAdmin.rpc("increment_usage_counter", {
      p_user_id: account.user_id,
      p_month: month,
      p_field: "dms_sent",
    });

    // Track analytics event
    await supabaseAdmin.from("analytics_events").insert({
      user_id: account.user_id,
      ig_account_id: igAccountId,
      automation_id: automationId,
      event_type: "dm_sent",
      metadata: { recipient: recipientIgUserId, messageId },
    });

    logger.info({ dmQueueId, recipientIgUserId, automationId, messageId }, "DM sent successfully");
  } catch (err: any) {
    const errorMessage = err?.message ?? "Unknown error";
    await markDMFailed(dmQueueId, errorMessage);
    throw err; // Allow Bull to retry
  }
}

async function markDMFailed(dmQueueId: string, errorMessage: string): Promise<void> {
  await supabaseAdmin
    .from("dm_queue")
    .update({ status: "failed", error_message: errorMessage })
    .eq("id", dmQueueId);
}

/**
 * Poll the dm_queue table for queued DMs and push them to Bull.
 * Called every minute by the scheduler.
 */
export async function enqueuePendingDMs(): Promise<void> {
  const { data: pending, error } = await supabaseAdmin
    .from("dm_queue")
    .select("*")
    .eq("status", "queued")                          // still fetch "queued" rows
    .lte("scheduled_at", new Date().toISOString())
    .order("scheduled_at", { ascending: true })
    .limit(100);

  if (error) {
    logger.error({ error }, "Failed to fetch pending DMs");
    return;
  }

  if (!pending?.length) return;

  const queue = getDMQueue();
  const accountSlots = new Map<string, number>();
  let slotIndex = 0;

  for (const dm of pending) {
    const { data: claimed } = await supabaseAdmin
      .from("dm_queue")
      .update({ status: "processing" })
      .eq("id", dm.id)
      .eq("status", "queued")
      .select("id");

    if (!claimed?.length) {
      logger.info({ dmQueueId: dm.id }, "DM already claimed by another worker — skipping");
      continue;
    }

    // Assign this account a unique slot if it doesn't have one yet
    if (!accountSlots.has(dm.ig_account_id)) {
      accountSlots.set(dm.ig_account_id, slotIndex++);
    }
    const slot = accountSlots.get(dm.ig_account_id)!;
    const delayMs = slot * 2000; // 2 s per slot = one limiter window apart

    await queue.add(
      {
        dmQueueId: dm.id,
        igAccountId: dm.ig_account_id,
        recipientIgUserId: dm.recipient_ig_user_id,
        recipientUsername: dm.recipient_username,
        message: dm.message,
        automationId: dm.automation_id,
      },
      { delay: delayMs }
    );
  }

  logger.info({ count: pending.length }, "Enqueued pending DMs");
}


/**
 * Token refresh scheduler — runs daily, refreshes tokens expiring within 7 days.
 */
export async function refreshExpiringTokens(): Promise<void> {
  const sevenDaysFromNow = new Date(Date.now() + 7 * 86_400_000).toISOString();

  const { data: expiring } = await supabaseAdmin
    .from("instagram_accounts")
    .select("id, access_token")
    .not("access_token", "is", null)
    .lte("token_expires_at", sevenDaysFromNow);

  if (!expiring?.length) return;

  const { refreshInstagramToken } = await import("../../common/services/meta-graph.service.js");

  for (const account of expiring) {
    try {
      await refreshInstagramToken(account.id, account.access_token!);
    } catch (err) {
      logger.error({ err, accountId: account.id }, "Token refresh failed");
    }
  }

  logger.info({ count: expiring.length }, "Instagram token refresh cycle complete");
}
