/**
 * live-ops.routes.ts
 *
 * New admin routes for the Live Operations Dashboard.
 * These are ADDITIONAL routes — they do NOT replace anything in admin.routes.ts.
 *
 * Register this file in src/app.ts by adding:
 *   import liveOpsRoutes from "./modules/admin/live-ops.routes.js";
 *   app.use(`${api}/admin`, liveOpsRoutes);
 *
 * See INTEGRATION_INSTRUCTIONS.md for exact placement.
 */

import { Router, Request, Response } from "express";
import { z } from "zod";
import { adminAuthenticate, requireSuperAdmin, requireSupportAdmin} from "./admin-auth.service";
import {
  getFullLiveDashboard,
  getLiveActiveUsers,
  getLiveAIRequests,
  getLiveQueueStatus,
  getActiveAlerts,
  getRecentErrors,
  createAlert,
  resolveAlert,
  logError,
} from "./live-ops.service";
import { validate } from "../../common/pipes/validate.pipe";
import { sendSuccess, sendNoContent } from "../../common/utils/response";
import type { AdminRequest } from "./admin-auth.service";

const router = Router();
router.use(adminAuthenticate);

// ── Full Dashboard (single call for the UI) ───────────────────────────────────

/**
 * GET /v1/admin/live-ops/dashboard
 *
 * Returns ALL live ops data in one response:
 *   - active_users          (Live Active Users)
 *   - live_requests         (Live Payments + Live AI Requests + Live DMs)
 *   - queues                (Live Queue Status + Live Workers + Active Background Jobs)
 *   - alerts                (Active Alerts)
 *   - recent_errors         (Recent Errors)
 *   - scheduler             (Background Job schedule + last run)
 *   - system_status         (Overall System Status: operational / degraded / critical)
 *
 * Poll this every 10–30 seconds from the frontend dashboard.
 */
router.get("/live-ops/dashboard", async (_req: Request, res: Response) => {
  const data = await getFullLiveDashboard();
  sendSuccess(res, data);
});

// ── Granular endpoints (for targeted refreshes) ───────────────────────────────

/**
 * GET /v1/admin/live-ops/active-users
 * Live Active Users — users seen in the last 5 minutes.
 */
router.get("/live-ops/active-users", async (_req: Request, res: Response) => {
  const data = await getLiveActiveUsers();
  sendSuccess(res, data);
});

/**
 * GET /v1/admin/live-ops/ai-requests
 * Live AI Requests — counts for last 1 min, 5 min, and today.
 */
router.get("/live-ops/ai-requests", async (_req: Request, res: Response) => {
  const data = await getLiveAIRequests();
  sendSuccess(res, data);
});

/**
 * GET /v1/admin/live-ops/queues
 * Both Bull queues (dm-sender + payment-reminders):
 *   job counts, worker counts, currently active jobs.
 */
router.get("/live-ops/queues", async (_req: Request, res: Response) => {
  const data = await getLiveQueueStatus();
  sendSuccess(res, data);
});

// ── Alerts ────────────────────────────────────────────────────────────────────

/**
 * GET /v1/admin/live-ops/alerts
 * All unresolved system alerts.
 */
router.get("/live-ops/alerts", async (_req: Request, res: Response) => {
  const data = await getActiveAlerts();
  sendSuccess(res, data);
});

/**
 * POST /v1/admin/live-ops/alerts
 * Manually create a system alert (founder can pin a message to the ops board).
 */
router.post(
  "/live-ops/alerts",
  requireSuperAdmin,
  validate(z.object({
    level: z.enum(["info", "warning", "critical"]),
    category: z.string().min(1).max(50),
    title: z.string().min(1).max(200),
    message: z.string().min(1).max(1000),
    metadata: z.record(z.unknown()).optional(),
  })),
  async (req: Request, res: Response) => {
    const { level, category, title, message, metadata } = req.body;
    await createAlert(level, category, title, message, metadata ?? {});
    sendSuccess(res, { created: true }, 201, "Alert created");
  }
);

/**
 * PATCH /v1/admin/live-ops/alerts/:alertId/resolve
 * Mark an alert as resolved.
 */
router.patch(
  "/live-ops/alerts/:alertId/resolve",
  requireSupportAdmin,
  async (req: Request, res: Response) => {
    const adminReq = req as AdminRequest;
    await resolveAlert(req.params.alertId, adminReq.admin.adminId);
    sendSuccess(res, { resolved: true });
  }
);

// ── Error Logs ────────────────────────────────────────────────────────────────

/**
 * GET /v1/admin/live-ops/errors?limit=50
 * Recent application errors from error_logs table.
 */
router.get("/live-ops/errors", async (req: Request, res: Response) => {
  const limit = Math.min(parseInt((req.query.limit as string) ?? "50", 10), 200);
  const data = await getRecentErrors(limit);
  sendSuccess(res, data);
});

export default router;
