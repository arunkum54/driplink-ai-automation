import { Router, Request, Response } from "express";
import { adminAuthenticate, requireSuperAdmin, requireFinanceAdmin } from "../admin-auth.service";
import { validate } from "../../../common/pipes/validate.pipe";
import { sendSuccess } from "../../../common/utils/response";
import { adminGrantCoinsSchema } from "./dripiq-admin.dto";
import {
  getCoinRevenueOverview,
  getUserDripIQDetail,
  grantCoinsToUser,
  getDripIQPlatformStats,
  getDripIQAICosts,
  getDripIQUsers,
} from "./dripiq-admin.service";
import type { AdminRequest } from "../admin-auth.service";

const router = Router();
router.use(adminAuthenticate);

// ── GET /v1/admin/dripiq/stats ─────────────────────────────
// Platform-wide DripIQ usage stats
router.get("/stats", async (_req: Request, res: Response) => {
  const data = await getDripIQPlatformStats();
  sendSuccess(res, data);
});

// ── GET /v1/admin/dripiq/finance ───────────────────────────
// Coin revenue overview for current and previous month
router.get("/finance", requireFinanceAdmin, async (_req: Request, res: Response) => {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  const prevMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString();
  const prevMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59).toISOString();

  const data = await getCoinRevenueOverview(monthStart, prevMonthStart, prevMonthEnd);
  sendSuccess(res, data);
});

// ── GET /v1/admin/dripiq/users/:userId ────────────────────
// DripIQ detail for a specific user — coins, lead stats, purchase history
router.get("/users/:userId", async (req: Request, res: Response) => {
  const data = await getUserDripIQDetail(req.params.userId);
  sendSuccess(res, data);
});

// ── POST /v1/admin/dripiq/users/:userId/grant-coins ───────
// Manually grant DripIQ or Campaign coins to a user
router.post(
  "/users/:userId/grant-coins",
  requireSuperAdmin,
  validate(adminGrantCoinsSchema),
  async (req: Request, res: Response) => {
    const adminReq = req as AdminRequest;
    await grantCoinsToUser(req.params.userId, req.body, adminReq.admin.adminId);
    sendSuccess(res, { granted: true });
  }
);

// ── GET /v1/admin/dripiq/ai-costs ─────────────────────────
// DripIQ-specific Claude AI cost breakdown
router.get("/ai-costs", requireFinanceAdmin, async (req: Request, res: Response) => {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1).toISOString();
  const data = await getDripIQAICosts(monthStart, monthEnd);
  sendSuccess(res, data);
});

// ── GET /v1/admin/dripiq/users ────────────────────────────
// Filter users by DripIQ activity — separate from main user list
router.get("/users", async (req: Request, res: Response) => {
  const filter = (req.query.filter as string) ?? "all";
  const search = req.query.search as string | undefined;
  const data = await getDripIQUsers(filter as any, search);
  sendSuccess(res, data);
});

export default router;