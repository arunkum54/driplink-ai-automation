import { Router, Request, Response } from "express";
import { instagramService } from "./instagram.service";
import { authenticate } from "../../common/middleware/auth.middleware";
import { validate } from "../../common/pipes/validate.pipe";
import { connectInstagramSchema, updateInstagramSchema } from "./instagram.dto";
import { sendSuccess, sendCreated, sendNoContent } from "../../common/utils/response";
import type { AuthenticatedRequest } from "../../common/middleware/auth.middleware";

const router = Router();

/**
 * GET /v1/instagram/oauth/url
 * Returns the Meta OAuth URL to redirect users to
 */
router.get(
  "/oauth/url",
  authenticate,
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    // getOAuthUrl is now async — it stores the nonce in Redis
    const url = await instagramService.getOAuthUrl(authReq.user.id);
    sendSuccess(res, { url });
  }
);

/**
 * GET /v1/instagram/oauth/callback
 * Meta redirects here after the user grants permission.
 * Exchanges the code for a token and connects the account.
 */
router.get(
  "/oauth/callback",
  async (req: Request, res: Response) => {
    // state is now a nonce — rename from userId to nonce to be explicit
    const { code, state: nonce, error } = req.query as Record<string, string>;

    if (error) {
      return res.redirect(`${process.env.FRONTEND_URL ?? "http://localhost:3000"}/dashboard/settings?tab=instagram&error=${error}`);
    }

    if (!nonce || !code) {
      return res.redirect(`${process.env.FRONTEND_URL ?? "http://localhost:3000"}/dashboard/settings?tab=instagram&error=missing_params`);
    }

    // Pass nonce to service — it verifies against Redis and gets the real userId
    const account = await instagramService.handleOAuthCallback(code, nonce);
    sendSuccess(res, account, 200, "Instagram account connected successfully");
  }
);

/**
 * GET /v1/instagram/accounts
 * List all connected Instagram accounts
 */
router.get(
  "/accounts",
  authenticate,
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const accounts = await instagramService.getAccounts(authReq.user.id);
    sendSuccess(res, accounts);
  }
);

/**
 * POST /v1/instagram/accounts
 * Connect a new Instagram account (dev flow — production uses OAuth)
 */
router.post(
  "/accounts",
  authenticate,
  validate(connectInstagramSchema),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const account = await instagramService.connectAccount(
      authReq.user.id,
      authReq.profile.plan,
      req.body
    );
    sendCreated(res, account);
  }
);

/**
 * PATCH /v1/instagram/accounts/:accountId
 * Update account (follower count refresh, set primary)
 */
router.patch(
  "/accounts/:accountId",
  authenticate,
  validate(updateInstagramSchema),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const account = await instagramService.updateAccount(
      authReq.user.id,
      req.params.accountId,
      req.body
    );
    sendSuccess(res, account);
  }
);

/**
 * DELETE /v1/instagram/accounts/:accountId
 * Disconnect an Instagram account
 */
router.delete(
  "/accounts/:accountId",
  authenticate,
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    await instagramService.disconnectAccount(authReq.user.id, req.params.accountId);
    sendNoContent(res);
  }
);

export default router;
