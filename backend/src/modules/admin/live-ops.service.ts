/**
 * live-ops.service.ts
 *
 * Provides the complete Live Operations Dashboard data:
 *   1. Live Active Users     — Redis presence + DB fallback
 *   2. Live AI Requests      — analytics_events last 60s
 *   3. Live Queue Status     — BOTH Bull queues (DM + reminder)
 *   4. Live Workers          — Bull worker counts per queue
 *   5. Active Background Jobs — getActive() on each queue
 *   6. Active Alerts         — system_alerts table
 *   7. Recent Errors         — error_logs table
 *   8. Live Payments         — already existed, included for completeness
 *   9. System Status         — already existed, included for completeness
 *
 * HOW TO USE:
 *   Import this file into src/modules/admin/admin.service.ts OR
 *   call it directly from a new route (shown in live-ops.routes.ts).
 *   See INTEGRATION_INSTRUCTIONS.md for exact placement.
 */

import { supabaseAdmin } from "../../config/supabase";
import { getRedis } from "../../config/redis";
import { logger } from "../../config/logger";

// ── Constants ─────────────────────────────────────────────────────────────────

/** A user is "active" if seen within this many seconds */
const ACTIVE_USER_WINDOW_SECONDS = 300; // 5 minutes

/** Redis key prefix for presence tracking */
const PRESENCE_KEY_PREFIX = "presence:user:";

// ── 1. Live Active Users ──────────────────────────────────────────────────────

/**
 * Returns count of users active in the last 5 minutes.
 * Primary source: Redis KEYS presence:user:* (fast, O(n) on user count).
 * Fallback: user_presence table if Redis is unavailable.
 */
export async function getLiveActiveUsers(): Promise<{
  count: number;
  source: "redis" | "database";
  users: Array<{ userId: string; path: string | null; lastSeenAt: string }>;
}> {
  // Try Redis first
  try {
    const redis = getRedis();
    const keys = await redis.keys(`${PRESENCE_KEY_PREFIX}*`);

    const users: Array<{ userId: string; path: string | null; lastSeenAt: string }> = [];

    for (const key of keys) {
      const raw = await redis.get(key);
      if (raw) {
        try {
          const data = JSON.parse(raw);
          users.push({
            userId: key.replace(PRESENCE_KEY_PREFIX, ""),
            path: data.path ?? null,
            lastSeenAt: data.lastSeenAt ?? new Date().toISOString(),
          });
        } catch {
          // ignore malformed entries
        }
      }
    }

    return { count: users.length, source: "redis", users };
  } catch {
    // Redis unavailable — fall back to DB
    const cutoff = new Date(Date.now() - ACTIVE_USER_WINDOW_SECONDS * 1000).toISOString();

    const { data, error } = await supabaseAdmin
      .from("user_presence")
      .select("user_id, path, last_seen_at")
      .gte("last_seen_at", cutoff)
      .order("last_seen_at", { ascending: false })
      .limit(200);

    if (error) {
      logger.error({ error }, "Failed to get active users from DB");
      return { count: 0, source: "database", users: [] };
    }

    const users = (data ?? []).map((r) => ({
      userId: r.user_id,
      path: r.path,
      lastSeenAt: r.last_seen_at,
    }));

    return { count: users.length, source: "database", users };
  }
}

/**
 * Called by the authenticate middleware on every authenticated request.
 * Updates Redis presence key (TTL = ACTIVE_USER_WINDOW_SECONDS).
 * Also upserts to user_presence table as Redis fallback.
 */
export async function updateUserPresence(
  userId: string,
  path: string,
  ip?: string
): Promise<void> {
  const now = new Date().toISOString();
  const data = JSON.stringify({ path, lastSeenAt: now, ip });

  // Redis (primary — fast, auto-expiring)
  try {
    const redis = getRedis();
    await redis.setex(`${PRESENCE_KEY_PREFIX}${userId}`, ACTIVE_USER_WINDOW_SECONDS, data);
  } catch {
    // Non-fatal — fall through to DB
  }

  // DB fallback (upsert on primary key = user_id)
  await supabaseAdmin
    .from("user_presence")
    .upsert({ user_id: userId, last_seen_at: now, ip_address: ip ?? null, path })
    .then(null, (err: any) => logger.debug({ err }, "Presence DB upsert failed — non-fatal"));
}

// ── 2. Live AI Requests ───────────────────────────────────────────────────────

/**
 * Returns AI reply count in the last 60 seconds and last 5 minutes.
 */
export async function getLiveAIRequests(): Promise<{
  last_minute: number;
  last_5_minutes: number;
  total_today: number;
}> {
  const minute = new Date(Date.now() - 60_000).toISOString();
  const fiveMin = new Date(Date.now() - 300_000).toISOString();
  const todayStart = new Date().toISOString().split("T")[0] + "T00:00:00.000Z";

  const [lastMinute, lastFive, today] = await Promise.all([
    supabaseAdmin
      .from("analytics_events")
      .select("id", { count: "exact", head: true })
      .eq("event_type", "ai_reply")
      .gte("created_at", minute),
    supabaseAdmin
      .from("analytics_events")
      .select("id", { count: "exact", head: true })
      .eq("event_type", "ai_reply")
      .gte("created_at", fiveMin),
    supabaseAdmin
      .from("analytics_events")
      .select("id", { count: "exact", head: true })
      .eq("event_type", "ai_reply")
      .gte("created_at", todayStart),
  ]);

  return {
    last_minute: lastMinute.count ?? 0,
    last_5_minutes: lastFive.count ?? 0,
    total_today: today.count ?? 0,
  };
}

// ── 3 + 4 + 5. Live Queue Status, Workers, Active Jobs ───────────────────────

export interface QueueSnapshot {
  name: string;
  status: "ok" | "degraded" | "down";
  jobs: {
    waiting: number;
    active: number;
    completed: number;
    failed: number;
    delayed: number;
    paused: number;
  } | null;
  worker_count: number;
  active_jobs: Array<{
    id: string | number;
    name: string;
    data: any;
    progress: number;
    started_at: number | undefined;
  }>;
}

async function snapshotQueue(
  queueGetter: () => any,
  name: string
): Promise<QueueSnapshot> {
  try {
    const queue = queueGetter();

    const [counts, workers, activeJobs] = await Promise.all([
      queue.getJobCounts() as Promise<{
        waiting: number; active: number; completed: number;
        failed: number; delayed: number; paused: number;
      }>,
      // Bull exposes getWorkers() in v4+
      typeof queue.getWorkers === "function"
        ? (queue.getWorkers() as Promise<any[]>)
        : Promise.resolve([]),
      queue.getActive(0, 20) as Promise<any[]>,
    ]);

    const activeJobsSummary = activeJobs.map((j) => ({
      id: j.id,
      name: j.name ?? name,
      data: j.data,
      progress: j._progress ?? 0,
      started_at: j.processedOn,
    }));

    return {
      name,
      status: "ok",
      jobs: counts,
      worker_count: Array.isArray(workers) ? workers.length : 0,
      active_jobs: activeJobsSummary,
    };
  } catch (err: any) {
    logger.warn({ err, queue: name }, "Queue snapshot failed");
    return {
      name,
      status: "down",
      jobs: null,
      worker_count: 0,
      active_jobs: [],
    };
  }
}

/**
 * Returns a snapshot of BOTH Bull queues:
 *   - dm-sender (AutoDM delivery)
 *   - payment-reminders (abandoned checkout + renewal)
 */
export async function getLiveQueueStatus(): Promise<{
  queues: QueueSnapshot[];
  total_active_jobs: number;
  total_failed_jobs: number;
  total_workers: number;
}> {
  const { getDMQueue } = await import("../automations/dm-queue.worker.js");
  const { getReminderQueue } = await import("../scheduler/reminder.worker.js");

  const [dmSnapshot, reminderSnapshot] = await Promise.all([
    snapshotQueue(getDMQueue, "dm-sender"),
    snapshotQueue(getReminderQueue, "payment-reminders"),
  ]);

  const queues = [dmSnapshot, reminderSnapshot];
  const totalActive = queues.reduce((s, q) => s + (q.jobs?.active ?? 0), 0);
  const totalFailed = queues.reduce((s, q) => s + (q.jobs?.failed ?? 0), 0);
  const totalWorkers = queues.reduce((s, q) => s + q.worker_count, 0);

  return {
    queues,
    total_active_jobs: totalActive,
    total_failed_jobs: totalFailed,
    total_workers: totalWorkers,
  };
}

// ── 6. Active Alerts ──────────────────────────────────────────────────────────

export interface SystemAlert {
  id: string;
  level: "info" | "warning" | "critical";
  category: string;
  title: string;
  message: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

/**
 * Returns all unresolved system alerts, newest first.
 */
export async function getActiveAlerts(): Promise<{
  alerts: SystemAlert[];
  counts: { critical: number; warning: number; info: number; total: number };
}> {
  const { data, error } = await supabaseAdmin
    .from("system_alerts")
    .select("id, level, category, title, message, metadata, created_at")
    .eq("is_resolved", false)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    logger.error({ error }, "Failed to fetch active alerts");
    return { alerts: [], counts: { critical: 0, warning: 0, info: 0, total: 0 } };
  }

  const alerts = (data ?? []) as SystemAlert[];
  return {
    alerts,
    counts: {
      critical: alerts.filter((a) => a.level === "critical").length,
      warning: alerts.filter((a) => a.level === "warning").length,
      info: alerts.filter((a) => a.level === "info").length,
      total: alerts.length,
    },
  };
}

/**
 * Create a new system alert.
 * Call this from any service when a threshold is breached.
 */
export async function createAlert(
  level: "info" | "warning" | "critical",
  category: string,
  title: string,
  message: string,
  metadata: Record<string, unknown> = {}
): Promise<void> {
  // De-duplicate: don't create the same alert twice within 10 minutes
  const dedupeKey = `alert:dedup:${category}:${title.toLowerCase().replace(/\s+/g, "_")}`;
  try {
    const redis = getRedis();
    const exists = await redis.exists(dedupeKey);
    if (exists) return;
    await redis.setex(dedupeKey, 600, "1"); // 10-minute cooldown
  } catch {
    // Redis unavailable — allow duplicate for now
  }

  await supabaseAdmin
    .from("system_alerts")
    .insert({ level, category, title, message, metadata })
    .then(null, (err: any) => logger.error({ err }, "Failed to create system alert"));

  logger.warn({ level, category, title }, "System alert created");
}

/**
 * Resolve an alert (admin acknowledged it).
 */
export async function resolveAlert(alertId: string, adminId: string): Promise<void> {
  await supabaseAdmin
    .from("system_alerts")
    .update({ is_resolved: true, resolved_at: new Date().toISOString(), resolved_by: adminId })
    .eq("id", alertId);
}

// ── 7. Recent Errors ──────────────────────────────────────────────────────────

export interface ErrorLogEntry {
  id: string;
  source: string;
  error_code: string | null;
  message: string;
  request_path: string | null;
  user_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

/**
 * Returns the most recent application errors from the error_logs table.
 */
export async function getRecentErrors(limit = 50): Promise<{
  errors: ErrorLogEntry[];
  total_last_hour: number;
  total_last_24h: number;
}> {
  const hourAgo = new Date(Date.now() - 3_600_000).toISOString();
  const dayAgo = new Date(Date.now() - 86_400_000).toISOString();

  const [recent, lastHour, last24h] = await Promise.all([
    supabaseAdmin
      .from("error_logs")
      .select("id, source, error_code, message, request_path, user_id, metadata, created_at")
      .order("created_at", { ascending: false })
      .limit(limit),
    supabaseAdmin
      .from("error_logs")
      .select("id", { count: "exact", head: true })
      .gte("created_at", hourAgo),
    supabaseAdmin
      .from("error_logs")
      .select("id", { count: "exact", head: true })
      .gte("created_at", dayAgo),
  ]);

  return {
    errors: (recent.data ?? []) as ErrorLogEntry[],
    total_last_hour: lastHour.count ?? 0,
    total_last_24h: last24h.count ?? 0,
  };
}

/**
 * Log an application error to the error_logs table.
 * Call this from the global error handler or any catch block.
 */
export async function logError(
  source: string,
  message: string,
  opts: {
    errorCode?: string;
    stackTrace?: string;
    requestPath?: string;
    userId?: string;
    metadata?: Record<string, unknown>;
  } = {}
): Promise<void> {
  await supabaseAdmin
    .from("error_logs")
    .insert({
      source,
      message,
      error_code: opts.errorCode ?? null,
      stack_trace: opts.stackTrace ?? null,
      request_path: opts.requestPath ?? null,
      user_id: opts.userId ?? null,
      metadata: opts.metadata ?? {},
    })
    .then(null, (err: any) => logger.error({ err }, "Failed to write error log — non-fatal"));

  // Auto-create a critical alert if error rate is high
  const hourAgo = new Date(Date.now() - 3_600_000).toISOString();
  const { count } = await supabaseAdmin
    .from("error_logs")
    .select("id", { count: "exact", head: true })
    .gte("created_at", hourAgo);

  if ((count ?? 0) >= 50) {
    await createAlert(
      "critical",
      "errors",
      "High error rate detected",
      `${count} errors logged in the last hour. Immediate investigation required.`,
      { error_count: count, source }
    );
  }
}

// ── Complete Live Dashboard ───────────────────────────────────────────────────

/**
 * Single endpoint that returns ALL live ops data in one call.
 * Used by GET /v1/admin/live-ops/dashboard
 */
export async function getFullLiveDashboard() {
  const [
    activeUsers,
    aiRequests,
    queueStatus,
    activeAlerts,
    recentErrors,
    recentPayments,
    recentDMs,
    schedulerStatus,
  ] = await Promise.allSettled([
    getLiveActiveUsers(),
    getLiveAIRequests(),
    getLiveQueueStatus(),
    getActiveAlerts(),
    getRecentErrors(20),
    supabaseAdmin
      .from("payment_orders")
      .select("id", { count: "exact", head: true })
      .eq("status", "paid")
      .gte("created_at", new Date(Date.now() - 60_000).toISOString()),
    supabaseAdmin
      .from("analytics_events")
      .select("id", { count: "exact", head: true })
      .eq("event_type", "dm_sent")
      .gte("created_at", new Date(Date.now() - 60_000).toISOString()),
    import("../scheduler/scheduler.js").then((m) => m.getSchedulerStatus()),
  ]);

  const resolve = <T>(r: PromiseSettledResult<T>, fallback: T): T =>
    r.status === "fulfilled" ? r.value : fallback;

  const paymentsCount =
    recentPayments.status === "fulfilled" ? (recentPayments.value.count ?? 0) : 0;
  const dmsCount =
    recentDMs.status === "fulfilled" ? (recentDMs.value.count ?? 0) : 0;

  return {
    generated_at: new Date().toISOString(),
    active_users: resolve(activeUsers, { count: 0, source: "database" as const, users: [] }),
    live_requests: {
      payments_last_minute: paymentsCount,
      dms_last_minute: dmsCount,
      ai_requests: resolve(aiRequests, { last_minute: 0, last_5_minutes: 0, total_today: 0 }),
    },
    queues: resolve(queueStatus, { queues: [], total_active_jobs: 0, total_failed_jobs: 0, total_workers: 0 }),
    alerts: resolve(activeAlerts, { alerts: [], counts: { critical: 0, warning: 0, info: 0, total: 0 } }),
    recent_errors: resolve(recentErrors, { errors: [], total_last_hour: 0, total_last_24h: 0 }),
    scheduler: resolve(schedulerStatus, []),
    system_status: deriveSystemStatus(
      resolve(activeAlerts, { alerts: [], counts: { critical: 0, warning: 0, info: 0, total: 0 } }),
      resolve(queueStatus, { queues: [], total_active_jobs: 0, total_failed_jobs: 0, total_workers: 0 }),
      resolve(recentErrors, { errors: [], total_last_hour: 0, total_last_24h: 0 })
    ),
  };
}

function deriveSystemStatus(
  alerts: Awaited<ReturnType<typeof getActiveAlerts>>,
  queues: Awaited<ReturnType<typeof getLiveQueueStatus>>,
  errors: Awaited<ReturnType<typeof getRecentErrors>>
): { status: "operational" | "degraded" | "critical"; reasons: string[] } {
  const reasons: string[] = [];

  if (alerts.counts.critical > 0) reasons.push(`${alerts.counts.critical} critical alert(s) active`);
  if (errors.total_last_hour >= 50) reasons.push(`High error rate: ${errors.total_last_hour} errors/hour`);
  if (queues.queues.some((q) => q.status === "down")) reasons.push("One or more queues are down");
  if (queues.total_failed_jobs > 100) reasons.push(`${queues.total_failed_jobs} failed jobs in queues`);

  if (reasons.length === 0) return { status: "operational", reasons: [] };
  if (alerts.counts.critical > 0 || errors.total_last_hour >= 100) {
    return { status: "critical", reasons };
  }
  return { status: "degraded", reasons };
}
