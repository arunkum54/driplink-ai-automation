import { Router, Request, Response } from "express";
import { bioService } from "./bio.service";
import { authenticate, optionalAuth } from "../../common/middleware/auth.middleware";
import { validate } from "../../common/pipes/validate.pipe";
import {
  upsertBioPageSchema,
  createBioLinkSchema,
  updateBioLinkSchema,
  reorderBioLinksSchema,
  verifyDomainSchema,
} from "./bio.dto";
import { sendSuccess, sendCreated, sendNoContent } from "../../common/utils/response";
import type { AuthenticatedRequest } from "../../common/middleware/auth.middleware";
import { requirePlan } from "../../common/guards/plan.guard";
import { redisRateLimit } from "../../common/middleware/rate-limit.middleware";

const router = Router();

// 5 clicks per IP per link per minute — prevents analytics inflation
// while still allowing genuine rapid clicks on different links.
const bioClickLimit = redisRateLimit({
  windowSeconds: 60,
  max: 5,
  keyPrefix: "bio-click",
  keyFn: (req) => {
    const ip =
      (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim()
      ?? req.socket?.remoteAddress
      ?? "unknown";
    return `${ip}:${req.params.linkId}`;
  },
  message: "Too many clicks recorded. Please slow down.",
});

/**
 * GET /v1/bio/public/:slug
 * Public route — returns published bio page + active links (no auth required)
 */
router.get("/public/:slug", async (req: Request, res: Response) => {
  const { page, links } = await bioService.getPublicBioPage(req.params.slug);
  sendSuccess(res, { page, links });
});

/**
 * POST /v1/bio/public/link-click/:linkId
 * Record a link click (called client-side on the public bio page)
 */
router.post("/public/link-click/:linkId", bioClickLimit, async (req: Request, res: Response) => {
  await bioService.recordLinkClick(req.params.linkId);
  sendSuccess(res, { recorded: true });
});

// All management routes require auth
router.use(authenticate, requirePlan("link_pro"));

/**
 * GET /v1/bio
 * Get the authenticated user's bio page and all links
 */
router.get("/", async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const result = await bioService.getBioPage(authReq.user.id);
  sendSuccess(res, result);
});

/**
 * PUT /v1/bio
 * Create or update the bio page settings (theme, lead gate, custom domain, etc.)
 */
router.put(
  "/",
  validate(upsertBioPageSchema),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const page = await bioService.upsertBioPage(
      authReq.user.id,
      authReq.profile.plan,
      req.body
    );
    sendSuccess(res, page, 200, "Bio page saved");
  }
);

/**
 * POST /v1/bio/links
 * Add a new link to the bio page
 */
router.post(
  "/links",
  validate(createBioLinkSchema),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const link = await bioService.addLink(authReq.user.id, authReq.profile.plan, req.body);
    sendCreated(res, link);
  }
);

/**
 * PATCH /v1/bio/links/:linkId
 * Update a link's label, URL, or active state
 */
router.patch(
  "/links/:linkId",
  validate(updateBioLinkSchema),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const link = await bioService.updateLink(authReq.user.id, req.params.linkId, req.body);
    sendSuccess(res, link);
  }
);

/**
 * POST /v1/bio/links/reorder
 * Reorder links by providing an ordered array of IDs
 */
router.post(
  "/links/reorder",
  validate(reorderBioLinksSchema),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    await bioService.reorderLinks(authReq.user.id, req.body);
    sendSuccess(res, { reordered: true });
  }
);

/**
 * DELETE /v1/bio/links/:linkId
 * Remove a link from the bio page
 */
router.delete("/links/:linkId", async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  await bioService.deleteLink(authReq.user.id, req.params.linkId);
  sendNoContent(res);
});


/**
 * POST /v1/bio/domain/verify-token
 * Generate a DNS TXT token the user must add to prove domain ownership.
 * Stores the pending domain + token; does NOT mark it verified yet.
 */
router.post(
  "/domain/verify-token",
  validate(verifyDomainSchema),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const result = await bioService.generateDomainVerifyToken(
      authReq.user.id,
      authReq.profile.plan,
      req.body
    );
    sendSuccess(res, result, 200, "Add the TXT record to your DNS, then call /bio/domain/check");
  }
);

/**
 * GET /v1/bio/domain/check
 * Resolves DNS TXT records and marks domain_verified=true if the token matches.
 */
router.get("/domain/check", async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const result = await bioService.checkDomainOwnership(authReq.user.id);
  sendSuccess(
    res,
    result,
    200,
    result.verified ? "Domain verified successfully" : "TXT record not found yet — DNS may take up to 48h to propagate"
  );
});


export default router;
