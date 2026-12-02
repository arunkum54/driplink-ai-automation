import Bull from "bull";
import { config } from "../../config/index";
import { supabaseAdmin } from "../../config/supabase";
import { emailService} from "../../common/services/email.service";
import { whatsappService } from "../../common/services/whatsapp.service";
import { sendInstagramDM } from "../../common/services/meta-graph.service";
import { logger } from "../../config/logger";

interface ReminderJobData {
  reminderId: string;
  userId: string;
  type: "abandoned_checkout" | "renewal_reminder" | "payment_failed" | "subscription_expiring";
  channel: "email" | "whatsapp" | "both";
  attemptNumber: number;
  metadata: Record<string, any>;
}

// Bull queue backed by Redis
let reminderQueue: Bull.Queue<ReminderJobData> | null = null;

export function getReminderQueue(): Bull.Queue<ReminderJobData> {
  if (reminderQueue) return reminderQueue;

  reminderQueue = new Bull<ReminderJobData>("payment-reminders", config.redis.url, {
    defaultJobOptions: {
      removeOnComplete: 100,
      removeOnFail: 200,
      attempts: 3,
      backoff: { type: "exponential", delay: 60_000 },
    },
  });

  reminderQueue.process(async (job) => {
    await processReminder(job.data);
  });

  reminderQueue.on("completed", (job) => {
    logger.info({ jobId: job.id, type: job.data.type }, "Reminder job completed");
  });

  reminderQueue.on("failed", (job, err) => {
    logger.error({ jobId: job.id, err }, "Reminder job failed");
  });

  return reminderQueue;
}

async function processReminder(data: ReminderJobData): Promise<void> {
  const { reminderId, userId, type, channel, attemptNumber, metadata } = data;

  // Fetch user details
  const { data: profile } = await supabaseAdmin
    .from("profiles")
    .select("email, display_name, phone, plan, plan_renews_at")
    .eq("id", userId)
    .single();

  if (!profile) {
    logger.warn({ userId }, "User not found for reminder — skipping");
    await markReminderStatus(reminderId, "failed");
    return;
  }

  // Check if payment already completed (avoid sending reminder after payment)
  if (type === "abandoned_checkout" || type === "payment_failed") {
    const { data: order } = await supabaseAdmin
      .from("payment_orders")
      .select("status")
      .eq("user_id", userId)
      .eq("status", "paid")
      .order("created_at", { ascending: false })
      .limit(1)
      .single();

    if (order) {
      logger.info({ userId, type }, "Payment already completed — cancelling reminder");
      await markReminderStatus(reminderId, "cancelled");
      return;
    }
  }

  const resumeUrl = metadata.checkout_url ?? `${config.frontendUrl}/dashboard/settings?tab=billing`;
  const plan = metadata.plan ?? profile.plan;
  const amount = metadata.amount ?? 0;
  const currency = metadata.currency ?? "INR";

  let emailSent = false;
  let waSent = false;

  try {
    if (channel === "email" || channel === "both") {
      switch (type) {
        case "abandoned_checkout":
          emailSent = await emailService.sendAbandonedCheckout(
            profile.email, profile.display_name, plan, resumeUrl, attemptNumber
          ) !== undefined;
          break;
        case "payment_failed":
          emailSent = await emailService.sendPaymentFailed(
            profile.email, profile.display_name, plan, amount, currency, resumeUrl
          ) !== undefined;
          break;
        case "renewal_reminder":
        case "subscription_expiring":
          if (profile.plan_renews_at) {
            emailSent = await emailService.sendSubscriptionRenewalReminder(
              profile.email, profile.display_name, plan,
              new Date(profile.plan_renews_at), amount, currency
            ) !== undefined;
          }
          break;
      }
    }

    if ((channel === "whatsapp" || channel === "both") && profile.phone) {
      switch (type) {
        case "abandoned_checkout":
          waSent = await whatsappService.sendAbandonedCheckout(
            profile.phone, profile.display_name, plan, resumeUrl, attemptNumber
          );
          break;
        case "payment_failed":
          waSent = await whatsappService.sendPaymentFailed(
            profile.phone, profile.display_name, plan, amount, currency, resumeUrl
          );
          break;
        case "renewal_reminder":
          if (profile.plan_renews_at) {
            waSent = await whatsappService.sendRenewalReminder(
              profile.phone, profile.display_name, plan,
              new Date(profile.plan_renews_at), amount, currency
            );
          }
          break;
      }
    }

    await markReminderStatus(reminderId, "sent");
    logger.info({ userId, type, attemptNumber, emailSent, waSent }, "Reminder delivered");
  } catch (err) {
    logger.error({ err, userId, type }, "Failed to deliver reminder");
    await markReminderStatus(reminderId, "failed");
    throw err; // Allow Bull to retry
  }
}

async function markReminderStatus(
  reminderId: string,
  status: "sent" | "failed" | "cancelled"
): Promise<void> {
  await supabaseAdmin
    .from("payment_reminders")
    .update({ status, sent_at: status === "sent" ? new Date().toISOString() : null })
    .eq("id", reminderId);
}

/**
 * Poll pending reminders and enqueue them.
 * Called by a cron job every minute.
 */
export async function enqueuePendingReminders(): Promise<void> {
  const now = new Date().toISOString();

  const { data: due, error } = await supabaseAdmin
    .from("payment_reminders")
    .select("*")
    .eq("status", "pending")
    .lte("scheduled_at", now)
    .limit(50);

  if (error) {
    logger.error({ error }, "Failed to fetch pending reminders");
    return;
  }

  if (!due?.length) return;

  const queue = getReminderQueue();

  for (const reminder of due) {
    await queue.add({
      reminderId: reminder.id,
      userId: reminder.user_id,
      type: reminder.type,
      channel: reminder.channel,
      attemptNumber: reminder.attempt_number,
      metadata: reminder.metadata ?? {},
    });

    // Mark as processing to prevent double-enqueueing
    await supabaseAdmin
      .from("payment_reminders")
      .update({ status: "sent" })
      .eq("id", reminder.id);
  }

  logger.info({ count: due.length }, "Enqueued payment reminders");
}

/**
 * Schedule renewal reminders for subscriptions expiring in 7 and 3 days.
 * Called daily by cron.
 */
export async function scheduleRenewalReminders(): Promise<void> {
  const checkpoints = [
    { days: 7, attempt: 1 },
    { days: 3, attempt: 2 },
    { days: 1, attempt: 3 },
  ];

  for (const { days, attempt } of checkpoints) {
    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() + days);
    const dateStr = targetDate.toISOString().slice(0, 10);

    const { data: expiring } = await supabaseAdmin
      .from("profiles")
      .select("id, plan, plan_renews_at")
      .eq("subscription_status", "active")
      .neq("plan", "free")
      .gte("plan_renews_at", `${dateStr}T00:00:00.000Z`)
      .lte("plan_renews_at", `${dateStr}T23:59:59.999Z`);

    if (!expiring?.length) continue;

    const reminders = expiring.map((p) => ({
      user_id: p.id,
      type: "renewal_reminder" as const,
      channel: "both" as const,
      scheduled_at: new Date().toISOString(),
      status: "pending" as const,
      attempt_number: attempt,
      metadata: { plan: p.plan, renews_at: p.plan_renews_at },
    }));

    // Upsert to avoid duplicates
    try {
      await supabaseAdmin
        .from("payment_reminders")
        .upsert(reminders, { onConflict: "user_id,type,attempt_number" });
    } catch (err: any) {
      logger.error({ err }, "Failed to schedule renewal reminders");
    }

    logger.info({ count: expiring.length, days }, "Scheduled renewal reminders");
  }

}

export async function sendPendingCampaignFollowUps(): Promise<void> {
  const now = new Date().toISOString();

  const { data: campaigns, error } = await supabaseAdmin
    .from("generated_campaigns")
    .select("id, user_id, follow_up_message, follow_up_scheduled_at")
    .eq("status", "applied")
    .not("follow_up_message", "is", null)
    .is("follow_up_sent_at", null)
    .lte("follow_up_scheduled_at", now)
    .limit(50);

  if (error) {
    logger.error({ error }, "sendPendingCampaignFollowUps: query failed");
    return;
  }

  if (!campaigns?.length) return;

  for (const campaign of campaigns) {
    try {
      // Get all automations created by this campaign application
      // and send the follow-up to anyone who triggered them but hasn't replied
      const { data: automations } = await supabaseAdmin
        .from("automations")
        .select("id")
        .eq("user_id", campaign.user_id);

      if (!automations?.length) continue;

      const automationIds = automations.map((a) => a.id);

      // Find DM recipients from the last 24h who have not sent any reply
      const { data: leads } = await supabaseAdmin
        .from("dm_logs")
        .select("ig_user_id, ig_account_id")
        .in("automation_id", automationIds)
        .gte("sent_at", campaign.follow_up_scheduled_at
          ? new Date(new Date(campaign.follow_up_scheduled_at).getTime() - 24 * 60 * 60 * 1000).toISOString()
          : new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
        )
        .limit(200);

      if (leads?.length) {
        for (const lead of leads) {
          try {
            await sendInstagramDM(
              lead.ig_account_id,
              lead.ig_user_id,
              campaign.follow_up_message
            );
          } catch (err) {
            logger.error({ err, campaignId: campaign.id }, "Failed to send follow-up DM");
          }
        }
      }

      // Mark as sent regardless — avoid re-sending on next tick
      await supabaseAdmin
        .from("generated_campaigns")
        .update({ follow_up_sent_at: new Date().toISOString() })
        .eq("id", campaign.id);

      logger.info({ campaignId: campaign.id, userId: campaign.user_id }, "Campaign follow-up sent");
    } catch (err) {
      logger.error({ err, campaignId: campaign.id }, "sendPendingCampaignFollowUps: campaign failed");
    }
  }
}



export async function abandonStaleDripIQSessions(): Promise<void> {
  const { error } = await supabaseAdmin
    .from("lead_qual_sessions")
    .update({ status: "abandoned" })
    .eq("status", "active")
    .lt("updated_at", new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString());

  if (error) {
    logger.error({ error }, "Failed to abandon stale DripIQ sessions");
  } else {
    logger.info("Stale DripIQ sessions marked as abandoned");
  }
}

export async function expireSubscriptions(): Promise<void> {
  const now = new Date().toISOString();

  const { data: overdue, error } = await supabaseAdmin
    .from("profiles")
    .select("id, email, display_name, phone, plan, plan_renews_at, free_months_credit")
    .in("subscription_status", ["active", "cancelled", "paused"])
    .neq("plan", "free")
    .lt("plan_renews_at", now);

  if (error) {
    logger.error({ error }, "expireSubscriptions: query failed");
    return;
  }

  if (!overdue?.length) return;

  for (const profile of overdue) {
    try {
      // Consume a free month credit before downgrading
      if ((profile.free_months_credit ?? 0) > 0) {
        const extended = new Date(
          new Date(profile.plan_renews_at!).getTime() + 30 * 24 * 60 * 60 * 1000
        ).toISOString();

        await supabaseAdmin
          .from("profiles")
          .update({ plan_renews_at: extended, free_months_credit: profile.free_months_credit - 1 })
          .eq("id", profile.id);

        await supabaseAdmin.from("subscription_events").insert({
          user_id: profile.id,
          event_type: "renewed",
          from_plan: profile.plan,
          to_plan: profile.plan,
          initiated_by: "system",
          reason: "Free month credit applied",
        });

        logger.info({ userId: profile.id }, "expireSubscriptions: free month credit consumed");
        continue;
      }

      // No credit — downgrade to free
      await supabaseAdmin
        .from("profiles")
        .update({
          plan: "free",
          subscription_status: "expired",
          subscription_expired_at: now,
        })
        .eq("id", profile.id);

      await supabaseAdmin.from("subscription_events").insert({
        user_id: profile.id,
        event_type: "downgraded",
        from_plan: profile.plan,
        to_plan: "free",
        initiated_by: "system",
        reason: "Subscription expired — payment not renewed",
      });

      const renewUrl = `${config.frontendUrl}/dashboard/settings?tab=billing&action=renew`;
      await emailService.sendSubscriptionExpired(profile.email, profile.display_name, profile.plan, renewUrl);
      if (profile.phone) {
        await whatsappService.sendSubscriptionExpired(profile.phone, profile.display_name, profile.plan, renewUrl);
      }

      logger.info({ userId: profile.id, fromPlan: profile.plan }, "expireSubscriptions: downgraded to free");
    } catch (err) {
      logger.error({ err, userId: profile.id }, "expireSubscriptions: error processing user");
    }
  }
}