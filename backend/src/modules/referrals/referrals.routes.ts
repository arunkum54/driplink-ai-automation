import { Router, Request, Response } from "express";
import { referralsService } from "./referrals.service";
import { authenticate } from "../../common/middleware/auth.middleware";
import { sendSuccess } from "../../common/utils/response";
import type { AuthenticatedRequest } from "../../common/middleware/auth.middleware";
import { redisRateLimit } from "../../common/middleware/rate-limit.middleware";

const router = Router();

// 10 clicks per IP per referral code per hour.
// Keyed on IP + code so rotating codes doesn't bypass the limit.
const referralClickLimit = redisRateLimit({
  windowSeconds: 3600,
  max: 10,
  keyPrefix: "ref-click",
  keyFn: (req) => {
    const ip =
      (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim()
      ?? req.socket?.remoteAddress
      ?? "unknown";
    const code = (req.body?.code ?? "").toUpperCase();
    return `${ip}:${code}`;
  },
  message: "Too many clicks tracked. Please try again later.",
});

/**
 * GET /v1/referrals/me
 * Get referral code, stats, share links, and referral history
 */
router.get("/me", authenticate, async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const info = await referralsService.getMyReferralInfo(authReq.user.id);
  sendSuccess(res, info);
});

/**
 * POST /v1/referrals/track-click
 * Called client-side when a visitor lands via referral link
 * No auth required — happens before signup
 */

router.post("/link-referred", authenticate, async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const { referral_code } = req.body;
  if (!referral_code) {
    res.status(400).json({ success: false, error: { message: "referral_code is required" } });
    return;
  }
  const ip = (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ?? req.socket.remoteAddress ?? "";
  await referralsService.linkReferredUser(authReq.user.id, referral_code, ip);
  sendSuccess(res, { linked: true });
});


router.post("/track-click", referralClickLimit, async (req: Request, res: Response) => {
  const { code } = req.body as { code: string };
  if (!code) return sendSuccess(res, { tracked: false });

  const ip = (req.headers["x-forwarded-for"] as string)?.split(",")[0] ?? req.socket?.remoteAddress ?? "";
  const ua = req.headers["user-agent"] ?? "";
  await referralsService.trackReferralClick(code, ip, ua);
  sendSuccess(res, { tracked: true });
});


/**
 * GET /v1/referrals/wallet
 * Get referral wallet balance, expiring soon, and full history
 */
router.get("/wallet", authenticate, async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const info = await referralsService.getWalletInfo(authReq.user.id);
  sendSuccess(res, info);
});

export default router;
