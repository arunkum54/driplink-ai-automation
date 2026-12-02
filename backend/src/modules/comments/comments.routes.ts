import { Router, Request, Response } from "express";
import { commentsService } from "./comments.service";
import { authenticate } from "../../common/middleware/auth.middleware";
import { requirePlan } from "../../common/guards/plan.guard";
import { validate } from "../../common/pipes/validate.pipe";
import {
  listCommentsSchema,
  createCommentRuleSchema,
  updateCommentRuleSchema,
  listRulesSchema,
} from "./comments.dto";
import { sendSuccess, sendCreated, sendNoContent } from "../../common/utils/response";
import type { AuthenticatedRequest } from "../../common/middleware/auth.middleware";

const router = Router();
router.use(authenticate, requirePlan("creator_pro"));

// ── Comment Feed ─────────────────────────────────────────────────────────────

/**
 * GET /v1/comments
 * List comments with type filter and search
 */
router.get(
  "/",
  validate(listCommentsSchema, "query"),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const result = await commentsService.listComments(
      authReq.user.id,
      authReq.profile.plan,
      req.query as any
    );
    sendSuccess(res, result);
  }
);

/**
 * GET /v1/comments/summary
 * Today's comment counts by type (for stat cards)
 */
router.get("/summary", async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const summary = await commentsService.getCommentSummary(authReq.user.id, authReq.profile.plan);
  sendSuccess(res, summary);
});

/**
 * POST /v1/comments/:id/like
 * Like a comment on Instagram
 */
router.post("/:id/like", async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const comment = await commentsService.likeComment(
    authReq.user.id,
    authReq.profile.plan,
    req.params.id
  );
  sendSuccess(res, comment);
});

/**
 * POST /v1/comments/:id/hide
 * Hide a comment on Instagram
 */
router.post("/:id/hide", async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  await commentsService.hideComment(authReq.user.id, authReq.profile.plan, req.params.id);
  sendNoContent(res);
});

/**
 * POST /v1/comments/:id/trigger-dm
 * Manually trigger AutoDM for a specific comment
 */
router.post("/:id/trigger-dm", async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const result = await commentsService.triggerDM(
    authReq.user.id,
    authReq.profile.plan,
    req.params.id
  );
  sendSuccess(res, result);
});

// ── Comment Rules ─────────────────────────────────────────────────────────────

/**
 * GET /v1/comments/rules
 * List all comment routing rules
 */
router.get(
  "/rules",
  validate(listRulesSchema, "query"),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const result = await commentsService.listRules(
      authReq.user.id,
      authReq.profile.plan,
      req.query as any
    );
    sendSuccess(res, result);
  }
);

/**
 * POST /v1/comments/rules
 * Create a new comment routing rule
 */
router.post(
  "/rules",
  validate(createCommentRuleSchema),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const rule = await commentsService.createRule(
      authReq.user.id,
      authReq.profile.plan,
      req.body
    );
    sendCreated(res, rule);
  }
);

/**
 * PATCH /v1/comments/rules/:ruleId
 * Update a rule (toggle active, change action)
 */
router.patch(
  "/rules/:ruleId",
  validate(updateCommentRuleSchema),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const rule = await commentsService.updateRule(
      authReq.user.id,
      authReq.profile.plan,
      req.params.ruleId,
      req.body
    );
    sendSuccess(res, rule);
  }
);

/**
 * DELETE /v1/comments/rules/:ruleId
 * Delete a routing rule
 */
router.delete("/rules/:ruleId", async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  await commentsService.deleteRule(
    authReq.user.id,
    authReq.profile.plan,
    req.params.ruleId
  );
  sendNoContent(res);
});

export default router;
