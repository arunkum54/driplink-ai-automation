import { Router, Request, Response } from "express";
import { z } from "zod";
import { adminAuthenticate, requireSuperAdmin,requireFinanceAdmin } from "./admin-auth.service";
import {
  getCostAnalytics, generateFounderReport, getSecurityCenter,
  updateIPBlacklist, updateBlockedCountries, exportUserData,
  getDatabaseStats, listAutomationRules, upsertAutomationRule,
  deleteAutomationRule, listAdminUsers, createAdminUser,   updateAdminUser, deleteAdminUser,
} from "./admin-extended.service";
import { validate } from "../../common/pipes/validate.pipe";
import { sendSuccess, sendCreated, sendNoContent } from "../../common/utils/response";
import { paginationSchema } from "../../common/utils/pagination";
import type { AdminRequest } from "./admin-auth.service";
import { strongPassword } from "./admin.dto";

const router = Router();
router.use(adminAuthenticate);

// ── Cost Analytics ────────────────────────────────────────────────────────────

/**
 * GET /v1/admin/costs/overview?month=2024-11
 */
router.get("/costs/overview", async (req: Request, res: Response) => {
  const month = req.query.month as string | undefined;
  const data = await getCostAnalytics(month);
  sendSuccess(res, data);
});

/**
 * GET /v1/admin/costs/history
 * Last 6 months of cost data
 */
router.get("/costs/history", async (_req: Request, res: Response) => {
  const months: object[] = [];
  for (let i = 0; i < 6; i++) {
    const d = new Date();
    d.setMonth(d.getMonth() - i);
    const month = d.toISOString().slice(0, 7);
    months.push(await getCostAnalytics(month));
  }
  sendSuccess(res, months);
});

// ── Founder Reports ───────────────────────────────────────────────────────────

/**
 * GET /v1/admin/reports/daily
 * GET /v1/admin/reports/weekly
 * GET /v1/admin/reports/monthly
 */
router.get("/reports/:period", async (req: Request, res: Response) => {
  const period = req.params.period as "daily" | "weekly" | "monthly";
  if (!["daily", "weekly", "monthly"].includes(period)) {
    return res.status(400).json({ success: false, error: { code: "INVALID_PERIOD", message: "Period must be daily, weekly, or monthly" } });
  }
  const report = await generateFounderReport(period);
  sendSuccess(res, report);
});

// ── Security Center ───────────────────────────────────────────────────────────

/**
 * GET /v1/admin/security/overview
 */
router.get("/security/overview", async (_req: Request, res: Response) => {
  const data = await getSecurityCenter();
  sendSuccess(res, data);
});

/**
 * PUT /v1/admin/security/ip-blacklist
 */
router.put(
  "/security/ip-blacklist",
  requireSuperAdmin,
  validate(z.object({ ips: z.array(z.string()) })),
  async (req: Request, res: Response) => {
    const adminReq = req as AdminRequest;
    await updateIPBlacklist(req.body.ips, adminReq.admin.adminId);
    sendSuccess(res, { updated: true }, 200, "IP blacklist updated");
  }
);

/**
 * PUT /v1/admin/security/blocked-countries
 */
router.put(
  "/security/blocked-countries",
  requireSuperAdmin,
  validate(z.object({ countries: z.array(z.string().length(2)) })),
  async (req: Request, res: Response) => {
    const adminReq = req as AdminRequest;
    await updateBlockedCountries(req.body.countries, adminReq.admin.adminId);
    sendSuccess(res, { updated: true }, 200, "Blocked countries updated");
  }
);

// ── Backup & Recovery ─────────────────────────────────────────────────────────

/**
 * GET /v1/admin/backup/db-stats
 */
router.get("/backup/db-stats", async (_req: Request, res: Response) => {
  const stats = await getDatabaseStats();
  sendSuccess(res, stats);
});

/**
 * GET /v1/admin/backup/export-user/:userId
 * Export all data for a specific user (GDPR compliance)
 */
router.get("/backup/export-user/:userId", requireSuperAdmin, async (req: Request, res: Response) => {
  const data = await exportUserData(req.params.userId);
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Content-Disposition", `attachment; filename="user-export-${req.params.userId}.json"`);
  res.send(JSON.stringify(data, null, 2));
});

// ── Automation Center ─────────────────────────────────────────────────────────

/**
 * GET /v1/admin/automation-rules
 */
router.get("/automation-rules", async (_req: Request, res: Response) => {
  const rules = await listAutomationRules();
  sendSuccess(res, rules);
});

const automationRuleSchema = z.object({
  id: z.string().uuid().optional().default(() => crypto.randomUUID()),
  name: z.string().min(1).max(100),
  trigger: z.string().min(1).max(100),
  condition: z.string().max(500).optional(),
  action: z.string().min(1).max(200),
  is_active: z.boolean().default(true),
});

/**
 * PUT /v1/admin/automation-rules
 */
router.put("/automation-rules", requireSuperAdmin, validate(automationRuleSchema), async (req: Request, res: Response) => {
  const adminReq = req as AdminRequest;
  await upsertAutomationRule(req.body, adminReq.admin.adminId);
  sendSuccess(res, { saved: true });
});

/**
 * DELETE /v1/admin/automation-rules/:ruleId
 */
router.delete("/automation-rules/:ruleId", requireSuperAdmin, async (req: Request, res: Response) => {
  const adminReq = req as AdminRequest;
  await deleteAutomationRule(req.params.ruleId, adminReq.admin.adminId);
  sendNoContent(res);
});

// ── Admin User Management ─────────────────────────────────────────────────────

/**
 * GET /v1/admin/team
 */
router.get("/team", async (_req: Request, res: Response) => {
  const admins = await listAdminUsers();
  sendSuccess(res, admins);
});

/**
 * POST /v1/admin/team
 */
router.post(
  "/team",
  requireSuperAdmin,
  validate(z.object({
    email: z.string().email(),
    password: strongPassword,
    display_name: z.string().min(1).max(100),
    role: z.enum(["super_admin", "support_admin", "finance_admin"]),
  })),
  async (req: Request, res: Response) => {
    const adminReq = req as AdminRequest;
    const admin = await createAdminUser(
      req.body.email, req.body.password, req.body.display_name,
      req.body.role, adminReq.admin.adminId
    );
    sendCreated(res, admin);
  }
);

/**
 * PATCH /v1/admin/team/:id
 */
router.patch(
  "/team/:id",
  requireSuperAdmin,
  validate(z.object({
    role: z.enum(["super_admin", "support_admin", "finance_admin"]).optional(),
    is_active: z.boolean().optional(),
  })),
  async (req: Request, res: Response) => {
    const data = await updateAdminUser(req.params.id, req.body);
    sendSuccess(res, data);
  }
);

/**
 * DELETE /v1/admin/team/:id
 */
router.delete(
  "/team/:id",
  requireSuperAdmin,
  async (req: Request, res: Response) => {
    const adminReq = req as AdminRequest;
    const data = await deleteAdminUser(req.params.id, adminReq.admin.adminId);
    sendSuccess(res, data);
  }
);

export default router;
