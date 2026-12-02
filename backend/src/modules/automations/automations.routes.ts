import { Router, Request, Response } from "express";
import { automationsService } from "./automations.service";
import { authenticate } from "../../common/middleware/auth.middleware";
import { requirePlan } from "../../common/guards/plan.guard";
import { validate } from "../../common/pipes/validate.pipe";
import {
  createAutomationSchema,
  updateAutomationSchema,
  listAutomationsSchema,
} from "./automations.dto";
import { sendSuccess, sendCreated, sendNoContent } from "../../common/utils/response";
import type { AuthenticatedRequest } from "../../common/middleware/auth.middleware";

const router = Router();
router.use(authenticate);
// DM automations require at minimum dm_starter plan
router.use(requirePlan("dm_starter"));

/**
 * GET /v1/automations
 * List automations with pagination and optional status filter
 */
router.get(
  "/",
  validate(listAutomationsSchema, "query"),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const result = await automationsService.list(authReq.user.id, req.query as any);
    sendSuccess(res, result);
  }
);

/**
 * GET /v1/automations/:id
 */
router.get("/:id", async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const automation = await automationsService.getById(authReq.user.id, req.params.id);
  sendSuccess(res, automation);
});

/**
 * POST /v1/automations
 * Create a new AutoDM rule
 */
router.post(
  "/",
  validate(createAutomationSchema),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const automation = await automationsService.create(
      authReq.user.id,
      authReq.profile.plan,
      req.body
    );
    sendCreated(res, automation);
  }
);

/**
 * PATCH /v1/automations/:id
 * Update automation fields
 */
router.patch(
  "/:id",
  validate(updateAutomationSchema),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const automation = await automationsService.update(authReq.user.id, req.params.id, req.body);
    sendSuccess(res, automation);
  }
);

/**
 * POST /v1/automations/:id/toggle
 * Toggle active/paused status
 */
router.post("/:id/toggle", async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const automation = await automationsService.toggle(authReq.user.id, req.params.id);
  sendSuccess(res, automation);
});

/**
 * POST /v1/automations/:id/duplicate
 * Duplicate an automation with a new keyword
 */
router.post("/:id/duplicate", async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const automation = await automationsService.duplicate(
    authReq.user.id,
    req.params.id,
    authReq.profile.plan
  );
  sendCreated(res, automation);
});

/**
 * GET /v1/automations/:id/stats
 * Get DM/click/lead stats for a specific automation
 */
router.get("/:id/stats", async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const stats = await automationsService.getStats(authReq.user.id, req.params.id);
  sendSuccess(res, stats);
});

/**
 * DELETE /v1/automations/:id
 * Archive (soft-delete) an automation
 */
router.delete("/:id", async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  await automationsService.delete(authReq.user.id, req.params.id);
  sendNoContent(res);
});

export default router;
