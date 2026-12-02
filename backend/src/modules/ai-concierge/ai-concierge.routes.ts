import { Router, Request, Response } from "express";
import { aiConciergeService } from "./ai-concierge.service";
import { authenticate } from "../../common/middleware/auth.middleware";
import { requirePlan } from "../../common/guards/plan.guard";
import { validate } from "../../common/pipes/validate.pipe";
import {
  updateKnowledgeBaseSchema,
  updateAISettingsSchema,
  testAIReplySchema,
  sendManualReplySchema,
  listConversationsSchema,
} from "./ai-concierge.dto";
import { sendSuccess } from "../../common/utils/response";
import type { AuthenticatedRequest } from "../../common/middleware/auth.middleware";

const router = Router();
router.use(authenticate, requirePlan("creator_pro"));

/**
 * GET /v1/ai/knowledge-base
 * Fetch the user's FAQ / knowledge base content
 */
router.get("/knowledge-base", async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const kb = await aiConciergeService.getKnowledgeBase(authReq.user.id, authReq.profile.plan);
  sendSuccess(res, kb);
});

/**
 * PUT /v1/ai/knowledge-base
 * Create or replace the knowledge base (FAQ content + settings)
 */
router.put(
  "/knowledge-base",
  validate(updateKnowledgeBaseSchema),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const kb = await aiConciergeService.upsertKnowledgeBase(
      authReq.user.id,
      authReq.profile.plan,
      req.body
    );
    sendSuccess(res, kb, 200, "Knowledge base saved and trained");
  }
);

/**
 * PATCH /v1/ai/settings
 * Toggle AI on/off, change tone
 */
router.patch(
  "/settings",
  validate(updateAISettingsSchema),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const kb = await aiConciergeService.updateSettings(
      authReq.user.id,
      authReq.profile.plan,
      req.body
    );
    sendSuccess(res, kb);
  }
);

/**
 * POST /v1/ai/test-reply
 * Test how the AI would respond to a given question
 */
router.post(
  "/test-reply",
  validate(testAIReplySchema),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const result = await aiConciergeService.testReply(
      authReq.user.id,
      authReq.profile.plan,
      req.body
    );
    sendSuccess(res, result);
  }
);

/**
 * GET /v1/ai/conversations
 * List AI DM conversations with pagination and status filter
 */
router.get(
  "/conversations",
  validate(listConversationsSchema, "query"),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const result = await aiConciergeService.listConversations(
      authReq.user.id,
      authReq.profile.plan,
      req.query as any
    );
    sendSuccess(res, result);
  }
);

/**
 * POST /v1/ai/conversations/:id/reply
 * Send a manual reply to a conversation that needs review
 */
router.post(
  "/conversations/:id/reply",
  validate(sendManualReplySchema),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const conv = await aiConciergeService.sendManualReply(
      authReq.user.id,
      authReq.profile.plan,
      req.params.id,
      req.body
    );
    sendSuccess(res, conv);
  }
);

/**
 * GET /v1/ai/usage
 * Monthly AI reply usage vs limit
 */
router.get("/usage", async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const usage = await aiConciergeService.getUsageSummary(authReq.user.id, authReq.profile.plan);
  sendSuccess(res, usage);
});

export default router;
