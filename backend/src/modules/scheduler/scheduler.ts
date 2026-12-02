import { logger } from "../../config/logger";
import { getRedis } from "../../config/redis";
import { enqueuePendingReminders, scheduleRenewalReminders, expireSubscriptions, abandonStaleDripIQSessions, sendPendingCampaignFollowUps } from "./reminder.worker";
import { enqueuePendingDMs, refreshExpiringTokens } from "../automations/dm-queue.worker";

interface CronJob {
  name: string;
  intervalMs: number;
  handler: () => Promise<void>;
  lastRun?: Date;
  lastError?: string;
}

const jobs: CronJob[] = [
  {
    name: "process-dm-queue",
    intervalMs: 60_000,             // Every 1 minute
    handler: enqueuePendingDMs,
  },
  {
    name: "process-payment-reminders",
    intervalMs: 60_000,             // Every 1 minute
    handler: enqueuePendingReminders,
  },
  {
    name: "expire-subscriptions",
    intervalMs: 3600 * 1000,        // Every 1 hour
    handler: expireSubscriptions,
  },
  {
    name: "schedule-renewal-reminders",
    intervalMs: 6 * 3600 * 1000,   // Every 6 hours
    handler: scheduleRenewalReminders,
  },
  {
    name: "refresh-instagram-tokens",
    intervalMs: 24 * 3600 * 1000,  // Every 24 hours
    handler: refreshExpiringTokens,
  },
  {
    name: "abandon-stale-drip-iq-sessions",
    intervalMs: 3600 * 1000,        // Every 1 hour
    handler: abandonStaleDripIQSessions,
  },
  {
    name: "send-campaign-follow-ups",
    intervalMs: 15 * 60 * 1000,    // Every 15 minutes
    handler: sendPendingCampaignFollowUps,
  },
];

const timers: NodeJS.Timeout[] = [];

/**
 * Acquire a Redis distributed lock for a cron job.
 *
 * Uses SET NX EX — atomic in Redis. Only one instance across the entire
 * cluster will get the lock. All others see it already set and skip.
 *
 * TTL is set to (intervalMs / 1000) - 5 seconds so the lock always
 * expires before the next scheduled run, even if the winning instance
 * crashes mid-job and never releases it manually.
 *
 * On Redis failure we fail OPEN (log a warning and run the job anyway)
 * so a Redis outage doesn't silently stop all background work.
 */
async function withDistributedLock(
  jobName: string,
  ttlSeconds: number,
  fn: () => Promise<void>
): Promise<void> {
  let lockAcquired = false;
  const lockKey = `scheduler:lock:${jobName}`;

  try {
    const redis = getRedis();
    // SET key value NX EX ttl  — only sets if key does NOT exist
    const result = await redis.set(lockKey, "1", "EX", ttlSeconds, "NX");
    lockAcquired = result === "OK";
  } catch (err) {
    // Redis is down — fail open so jobs still run on at least one instance
    logger.warn({ err, jobName }, "Scheduler: Redis lock check failed — running job without lock");
    lockAcquired = true;
  }

  if (!lockAcquired) {
    logger.debug({ jobName }, "Scheduler: lock held by another instance — skipping this tick");
    return;
  }

  try {
    await fn();
  } finally {
    // Best-effort release. If this fails the TTL will expire it naturally.
    try {
      await getRedis().del(lockKey);
    } catch {
      // Ignore — TTL ensures eventual cleanup
    }
  }
}

export function startScheduler(): void {
  logger.info({ jobCount: jobs.length }, "Starting cron scheduler");

  for (const job of jobs) {
    // Lock TTL = interval - 5 seconds.
    // Guarantees the lock expires before the next tick even if the job
    // crashes and never reaches the finally{} release.
    const lockTtlSeconds = Math.max(5, Math.floor(job.intervalMs / 1000) - 5);

    // Stagger initial runs to avoid thundering herd on boot
    const delay = Math.random() * 10_000;

    setTimeout(async () => {
      try {
        await withDistributedLock(job.name, lockTtlSeconds, job.handler);
        job.lastRun = new Date();
      } catch (err: any) {
        job.lastError = err?.message;
        logger.error({ err, job: job.name }, "Initial cron run failed");
      }
    }, delay);

    const timer = setInterval(async () => {
      try {
        await withDistributedLock(job.name, lockTtlSeconds, job.handler);
        job.lastRun = new Date();
        job.lastError = undefined;
        logger.debug({ job: job.name }, "Cron job completed");
      } catch (err: any) {
        job.lastError = err?.message;
        logger.error({ err, job: job.name }, "Cron job failed");
      }
    }, job.intervalMs);

    timers.push(timer);
    logger.info({ job: job.name, intervalMs: job.intervalMs, lockTtlSeconds }, "Cron job registered");
  }
}

export function stopScheduler(): void {
  for (const timer of timers) clearInterval(timer);
  timers.length = 0;
  logger.info("Cron scheduler stopped");
}

export function getSchedulerStatus() {
  return jobs.map((j) => ({
    name: j.name,
    intervalMs: j.intervalMs,
    lastRun: j.lastRun?.toISOString() ?? null,
    lastError: j.lastError ?? null,
  }));
}