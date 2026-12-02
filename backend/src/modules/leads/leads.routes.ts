import { Router, Request, Response } from "express";
import { leadsService } from "./leads.service";
import { authenticate } from "../../common/middleware/auth.middleware";
import { requirePlan } from "../../common/guards/plan.guard";
import { validate } from "../../common/pipes/validate.pipe";
import { createLeadSchema, updateLeadSchema, listLeadsSchema } from "./leads.dto";
import { sendSuccess, sendCreated, sendNoContent } from "../../common/utils/response";
import type { AuthenticatedRequest } from "../../common/middleware/auth.middleware";

const router = Router();
router.use(authenticate);

/**
 * GET /v1/leads
 * List leads with pagination, status filter, and search
 */
router.get(
  "/",
  requirePlan("link_pro"),
  validate(listLeadsSchema, "query"),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const result = await leadsService.list(authReq.user.id, req.query as any);
    sendSuccess(res, result);
  }
);

/**
 * GET /v1/leads/summary
 * Returns counts by status (for stat cards)
 */
router.get(
  "/summary",
  requirePlan("link_pro"),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const summary = await leadsService.getSummary(authReq.user.id);
    sendSuccess(res, summary);
  }
);

/**
 * GET /v1/leads/export
 * Download leads as CSV
 */
router.get(
  "/export",
  requirePlan("link_pro"),
  validate(listLeadsSchema, "query"),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const csv = await leadsService.exportCsv(authReq.user.id, req.query as any);
    const date = new Date().toISOString().split("T")[0];
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", `attachment; filename="driplink-leads-${date}.csv"`);
    res.send(csv);
  }
);

/**
 * GET /v1/leads/:id
 */
router.get("/:id", requirePlan("link_pro"), async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const lead = await leadsService.getById(authReq.user.id, req.params.id);
  sendSuccess(res, lead);
});

/**
 * POST /v1/leads
 * Capture a new lead (called by bio page lead gate form)
 */
router.post(
  "/",
  validate(createLeadSchema),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const lead = await leadsService.create(authReq.user.id, authReq.profile.plan, req.body);
    sendCreated(res, lead);
  }
);

/**
 * PATCH /v1/leads/:id
 * Update lead status and notes
 */
router.patch(
  "/:id",
  requirePlan("link_pro"),
  validate(updateLeadSchema),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const lead = await leadsService.updateStatus(authReq.user.id, req.params.id, req.body);
    sendSuccess(res, lead);
  }
);

/**
 * DELETE /v1/leads/:id
 */
router.delete("/:id", requirePlan("link_pro"), async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  await leadsService.delete(authReq.user.id, req.params.id);
  sendNoContent(res);
});

export default router;
