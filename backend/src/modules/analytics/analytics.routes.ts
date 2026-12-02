import { Router, Request, Response } from "express";
import { analyticsService } from "./analytics.service";
import { authenticate } from "../../common/middleware/auth.middleware";
import { requirePlan } from "../../common/guards/plan.guard";
import { validate } from "../../common/pipes/validate.pipe";
import { analyticsQuerySchema, trackEventSchema } from "./analytics.dto";
import { sendSuccess, sendCreated } from "../../common/utils/response";
import type { AuthenticatedRequest } from "../../common/middleware/auth.middleware";

const router = Router();
router.use(authenticate);

/**
 * GET /v1/analytics/overview
 * Current-month top-level stats (DMs sent, clicks, leads, AI replies, CVR)
 */
router.get(
  "/overview",
  requirePlan("dm_starter"),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const stats = await analyticsService.getOverviewStats(authReq.user.id, authReq.profile.plan);
    sendSuccess(res, stats);
  }
);

/**
 * GET /v1/analytics/timeline
 * Daily breakdown for chart (DMs, clicks, leads, AI replies) over a time range
 */
router.get(
  "/timeline",
  requirePlan("dm_starter"),
  validate(analyticsQuerySchema, "query"),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const timeline = await analyticsService.getDailyTimeline(
      authReq.user.id,
      authReq.profile.plan,
      req.query as any
    );
    sendSuccess(res, timeline);
  }
);

/**
 * GET /v1/analytics/top-posts
 * Top performing posts by DMs generated — requires Creator plan
 */
router.get(
  "/top-posts",
  requirePlan("creator"),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 10;
    const posts = await analyticsService.getTopPosts(authReq.user.id, authReq.profile.plan, limit);
    sendSuccess(res, posts);
  }
);

/**
 * GET /v1/analytics/traffic-sources
 * Traffic source breakdown (Reel/Post/Story/Carousel/Bio) — requires Creator
 */
router.get(
  "/traffic-sources",
  requirePlan("creator"),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const sources = await analyticsService.getTrafficSources(authReq.user.id, authReq.profile.plan);
    sendSuccess(res, sources);
  }
);

/**
 * POST /v1/analytics/events
 * Track a platform event (called server-side on DM send, link click, lead capture)
 */
router.post(
  "/events",
  validate(trackEventSchema),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    await analyticsService.trackEvent(authReq.user.id, req.body);
    sendCreated(res, { tracked: true });
  }
);

export default router;
