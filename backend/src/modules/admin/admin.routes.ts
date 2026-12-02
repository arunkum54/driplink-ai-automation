import { Router, Request, Response, NextFunction } from "express";
import { adminAuthService, adminAuthenticate, requireSuperAdmin,requireSupportAdmin, requireFinanceAdmin } from "./admin-auth.service";
import { adminService } from "./admin.service";
import { validate } from "../../common/pipes/validate.pipe";
import { rateLimiters } from "../../common/middleware/rate-limit.middleware";
import { sendSuccess, sendCreated, sendNoContent } from "../../common/utils/response";
import { paginationSchema } from "../../common/utils/pagination";
import {
  adminLoginSchema, adminListUsersSchema, adminUpdateUserSchema,
  adminCreateCouponSchema, adminUpdateCouponSchema, adminListCouponsSchema,
  adminListReferralsSchema, bulkCreateCouponsSchema, configUpdateSchema,
  promptTemplateSchema,
} from "./admin.dto";
import type { AdminRequest } from "./admin-auth.service";
import { AppError } from "../../common/utils/errors";
import { logger } from "../../config/logger";
import { config } from "../../config/index";

const router = Router();

// ── CSRF: Origin check for all admin routes ───────────────────────────────────
// Admin auth uses an HttpOnly cookie (via the Next.js proxy). We verify
// the Origin header to ensure requests come from our own frontend.
// Login is excluded — it has no cookie yet and is rate-limited separately.
router.use((req: Request, res: Response, next: NextFunction) => {
  if (req.path === "/auth/login") return next(); // login is public + rate-limited

  const origin = req.headers["origin"] as string | undefined;
  const referer = req.headers["referer"] as string | undefined;
  const frontendUrl = config.frontendUrl; // e.g. "https://app.driplink.in"

  // Server-to-server calls (from the Next.js proxy) don't send Origin.
  // The proxy is on the same host as the frontend, so Referer is enough.
  // If neither header is present it's a direct API call — allow it since
  // adminAuthenticate still verifies the JWT on every request below.
  if (!origin && !referer) return next();

  const source = origin ?? referer ?? "";
  if (!source.startsWith(frontendUrl)) {
    logger.warn({ origin, referer, path: req.path }, "Admin CSRF check failed");
    return next(new AppError("Forbidden", 403, "FORBIDDEN"));
  }

  next();
});



// ── Auth (public) ─────────────────────────────────────────────────────────────

router.post(
  "/auth/login",
  rateLimiters.adminLoginByIp,    
  rateLimiters.adminLoginByEmail,
  validate(adminLoginSchema),
  async (req: Request, res: Response) => {
    const { email, password } = req.body;
    const ip = (req.headers["x-forwarded-for"] as string)?.split(",")[0] ?? req.socket?.remoteAddress ?? "";
    const ua = req.headers["user-agent"] ?? "";
    const result = await adminAuthService.login(email, password, ip, ua);
    sendSuccess(res, result);
  }
);

router.post("/auth/logout", adminAuthenticate, async (req: Request, res: Response) => {
  const token = req.headers.authorization!.slice(7);
  await adminAuthService.logout(token);
  sendNoContent(res);
});

/**
 * POST /v1/admin/auth/setup
 * One-time setup: create the first super admin account.
 * Disabled after first admin is created.
 */
if (process.env.ADMIN_SETUP_ENABLED === "true") {
  router.post(
    "/auth/setup",
    rateLimiters.adminLoginByIp,   // brute-force protection on the secret
    async (req: Request, res: Response) => {
      const { email, password, display_name, setup_secret } = req.body;
      if (setup_secret !== process.env.ADMIN_SETUP_SECRET) {
        return res.status(403).json({ success: false, error: { code: "FORBIDDEN", message: "Invalid setup secret" } });
      }
      await adminAuthService.createInitialAdmin(email, password, display_name);

      // Self-disable: remind the operator to remove the env var now
      logger.warn("Initial admin created. Remove ADMIN_SETUP_ENABLED from env immediately.");
      sendCreated(res, { created: true });
    }
  );
}

// ── All routes below require admin auth ───────────────────────────────────────
router.use(adminAuthenticate);

// ── Platform Config ───────────────────────────────────────────────────────────

router.get("/config", async (req: Request, res: Response) => {
  const config = await adminService.getConfig();
  sendSuccess(res, config);
});

router.put("/config/:key", requireSuperAdmin, validate(configUpdateSchema), async (req: Request, res: Response) => {
  const adminReq = req as AdminRequest;
  await adminService.updateConfig(req.params.key, req.body.value, adminReq.admin.adminId);
  sendSuccess(res, { updated: true }, 200, "Config updated");
});

router.patch("/config/bulk", requireSuperAdmin, async (req: Request, res: Response) => {
  const adminReq = req as AdminRequest;
  await adminService.bulkUpdateConfig(req.body, adminReq.admin.adminId);
  sendSuccess(res, { updated: true });
});

// ── Customer Management ───────────────────────────────────────────────────────

router.get("/users", validate(adminListUsersSchema, "query"), async (req: Request, res: Response) => {
  const result = await adminService.listUsers(req.query as any);
  sendSuccess(res, result);
});

router.get("/users/:userId", async (req: Request, res: Response) => {
  const detail = await adminService.getUserDetail(req.params.userId);
  sendSuccess(res, detail);
});

router.patch("/users/:userId", requireSupportAdmin, validate(adminUpdateUserSchema), async (req: Request, res: Response) => {
  const adminReq = req as AdminRequest;
  const user = await adminService.adminUpdateUser(req.params.userId, req.body, adminReq.admin.adminId);
  sendSuccess(res, user);
});

router.post("/users/:userId/suspend", requireSuperAdmin, async (req: Request, res: Response) => {
  const adminReq = req as AdminRequest;
  const { reason } = req.body as { reason: string };
  await adminService.suspendUser(req.params.userId, reason ?? "Admin action", adminReq.admin.adminId);
  sendSuccess(res, { suspended: true });
});

router.post("/users/:userId/unsuspend", requireSuperAdmin, async (req: Request, res: Response) => {
  const adminReq = req as AdminRequest;
  await adminService.unsuspendUser(req.params.userId, adminReq.admin.adminId);
  sendSuccess(res, { unsuspended: true });
});

router.post("/users/:userId/reset-usage", requireSupportAdmin, async (req: Request, res: Response) => {
  const adminReq = req as AdminRequest;
  const month = (req.body.month as string) ?? new Date().toISOString().slice(0, 7);
  await adminService.resetUserUsage(req.params.userId, month, adminReq.admin.adminId);
  sendSuccess(res, { reset: true });
});

// ── Coupon Management ─────────────────────────────────────────────────────────

router.get("/coupons", validate(adminListCouponsSchema, "query"), async (req: Request, res: Response) => {
  const result = await adminService.listCoupons(req.query as any);
  sendSuccess(res, result);
});

router.get("/coupons/analytics", async (_req: Request, res: Response) => {
  const analytics = await adminService.getCouponAnalytics();
  sendSuccess(res, analytics);
});

router.post("/coupons", requireFinanceAdmin, validate(adminCreateCouponSchema), async (req: Request, res: Response) => {
  const adminReq = req as AdminRequest;
  const coupon = await adminService.createCoupon(req.body, adminReq.admin.adminId);
  sendCreated(res, coupon);
});

router.post("/coupons/bulk", requireFinanceAdmin, validate(bulkCreateCouponsSchema), async (req: Request, res: Response) => {
  const adminReq = req as AdminRequest;
  const coupons = await adminService.bulkCreateCoupons(req.body.count, req.body.template, adminReq.admin.adminId);
  sendCreated(res, coupons);
});

router.patch("/coupons/:couponId", requireFinanceAdmin, validate(adminUpdateCouponSchema), async (req: Request, res: Response) => {
  const adminReq = req as AdminRequest;
  const coupon = await adminService.updateCoupon(req.params.couponId, req.body, adminReq.admin.adminId);
  sendSuccess(res, coupon);
});

router.delete("/coupons/:couponId", requireSuperAdmin, async (req: Request, res: Response) => {
  const adminReq = req as AdminRequest;
  await adminService.deleteCoupon(req.params.couponId, adminReq.admin.adminId);
  sendNoContent(res);
});

// ── Referral Management ───────────────────────────────────────────────────────

router.get("/referrals", validate(adminListReferralsSchema, "query"), async (req: Request, res: Response) => {
  const result = await adminService.getReferralDashboard(req.query as any);
  sendSuccess(res, result);
});

router.post("/referrals/:referralId/flag-fraud", requireSuperAdmin, async (req: Request, res: Response) => {
  const adminReq = req as AdminRequest;
  const { reason } = req.body as { reason: string };
  await adminService.flagReferralFraud(req.params.referralId, reason ?? "Manual flag", adminReq.admin.adminId);
  sendSuccess(res, { flagged: true });
});

// ── Financial Dashboard ───────────────────────────────────────────────────────

router.get("/finance/overview", async (_req: Request, res: Response) => {
  const overview = await adminService.getFinancialOverview();
  sendSuccess(res, overview);
});

router.get("/finance/churn", async (_req: Request, res: Response) => {
  const churn = await adminService.getChurnRate();
  sendSuccess(res, churn);
});

// ── Infrastructure & Live Ops ─────────────────────────────────────────────────

router.get("/infra/health", async (_req: Request, res: Response) => {
  const health = await adminService.getInfraHealth();
  sendSuccess(res, health);
});

router.get("/infra/live", async (_req: Request, res: Response) => {
  const metrics = await adminService.getLiveMetrics();
  sendSuccess(res, metrics);
});

router.get("/infra/scheduler", async (_req: Request, res: Response) => {
  const status = await adminService.getSchedulerStatus();
  sendSuccess(res, status);
});

// ── Queue / Error Management ──────────────────────────────────────────────────

router.get("/queue/failed", async (_req: Request, res: Response) => {
  const jobs = await adminService.getFailedJobs();
  sendSuccess(res, jobs);
});

router.post("/queue/retry/:jobId", requireSuperAdmin, async (req: Request, res: Response) => {
  const result = await adminService.retryFailedJob(req.params.jobId);
  sendSuccess(res, result);
});

// ── AI Prompt Management ──────────────────────────────────────────────────────

router.get("/ai/prompts", async (_req: Request, res: Response) => {
  const templates = await adminService.listPromptTemplates();
  sendSuccess(res, templates);
});

router.put("/ai/prompts", requireSuperAdmin, validate(promptTemplateSchema), async (req: Request, res: Response) => {
  const adminReq = req as AdminRequest;
  const template = await adminService.upsertPromptTemplate(req.body, adminReq.admin.adminId);
  sendSuccess(res, template);
});

// ── Audit Logs ────────────────────────────────────────────────────────────────

router.get("/audit", validate(paginationSchema, "query"), async (req: Request, res: Response) => {
  const { page, limit } = req.query as any;
  const logs = await adminService.getAuditLogs(Number(page) || 1, Number(limit) || 50);
  sendSuccess(res, logs);
});

export default router;
