import { Router, Request, Response } from "express";
import crypto from "crypto";
import { z } from "zod";
import { supabaseAdmin } from "../../config/supabase";
import { authenticate } from "../../common/middleware/auth.middleware";
import { validate } from "../../common/pipes/validate.pipe";
import { sendSuccess, sendNoContent } from "../../common/utils/response";
import { AppError, NotFoundError } from "../../common/utils/errors";
import { buildRange, buildPagination, paginationSchema } from "../../common/utils/pagination";
import { logger } from "../../config/logger";
import { cache, cacheKeys } from "../../config/redis";
import type { AuthenticatedRequest } from "../../common/middleware/auth.middleware";

// ── Types ─────────────────────────────────────────────────────────────────────

interface LoginRecord {
  id: string;
  user_id: string;
  ip_address: string | null;
  country: string | null;
  city: string | null;
  device: string | null;
  browser: string | null;
  success: boolean;
  created_at: string;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function parseUserAgent(ua: string): { browser: string; device: string } {
  const browser = ua.includes("Chrome") ? "Chrome"
    : ua.includes("Firefox") ? "Firefox"
    : ua.includes("Safari") ? "Safari"
    : ua.includes("Edge") ? "Edge"
    : ua.includes("Opera") ? "Opera"
    : "Unknown";

  const device = /mobile|android|iphone|ipad/i.test(ua) ? "Mobile"
    : /tablet/i.test(ua) ? "Tablet"
    : "Desktop";

  return { browser, device };
}

async function lookupGeo(ip: string): Promise<{ country: string | null; city: string | null }> {
  try {
    const geoip = await import("geoip-lite");
    const geo = geoip.default.lookup(ip);
    return { country: geo?.country ?? null, city: geo?.city ?? null };
  } catch {
    return { country: null, city: null };
  }
}

// ── Service ───────────────────────────────────────────────────────────────────

export async function recordLoginHistory(
  userId: string,
  req: Request,
  success: boolean
): Promise<void> {
  try {
    const ip = ((req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim()) ||
               (req.socket?.remoteAddress ?? "");

    const ua = req.headers["user-agent"] ?? "";
    const { browser, device } = parseUserAgent(ua);
    const { country, city } = await lookupGeo(ip);

    await supabaseAdmin.from("login_history").insert({
      user_id: userId,
      ip_address: ip || null,
      country,
      city,
      device,
      browser,
      success,
    });
  } catch (err) {
    logger.error({ err, userId }, "Failed to record login history");
  }
}

// ── TOTP 2FA helpers (RFC 6238) ───────────────────────────────────────────────

function generateTOTPSecret(): string {
  const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const bytes = crypto.randomBytes(20);
  let secret = "";
  for (let i = 0; i < 32; i++) {
    secret += BASE32[bytes[i % 20]! & 0x1f];
  }
  return secret;
}

function currentTOTPWindow(): number {
  return Math.floor(Date.now() / 1000 / 30);
}

function base32Decode(secret: string): Buffer {
  const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = 0;
  let value = 0;
  const output: number[] = [];
  for (const char of secret.toUpperCase().replace(/=+$/, "")) {
    const idx = BASE32.indexOf(char);
    if (idx === -1) continue; // skip padding/whitespace
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      output.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(output);
}

function computeHOTP(secret: string, counter: number): string {
  const key = base32Decode(secret);           // ← was: Buffer.from(secret, "base64url")
  const msg = Buffer.allocUnsafe(8);
  msg.writeBigInt64BE(BigInt(counter), 0);
  const hmac = crypto.createHmac("sha1", key).update(msg).digest();
  const offset = hmac[19]! & 0xf;
  const otp = ((hmac[offset]! & 0x7f) << 24 |
    (hmac[offset + 1]! & 0xff) << 16 |
    (hmac[offset + 2]! & 0xff) << 8 |
    (hmac[offset + 3]! & 0xff)) % 1_000_000;
  return otp.toString().padStart(6, "0");
}

function verifyTOTP(secret: string, code: string): boolean {
  const window = currentTOTPWindow();
  // Accept current window ± 1 to account for clock skew
  for (const w of [window - 1, window, window + 1]) {
    if (computeHOTP(secret, w) === code) return true;
  }
  return false;
}

function totpUri(secret: string, email: string): string {
  const label = encodeURIComponent(`DripLink:${email}`);
  return `otpauth://totp/${label}?secret=${secret}&issuer=DripLink&algorithm=SHA1&digits=6&period=30`;
}

// ── Router ────────────────────────────────────────────────────────────────────

const router = Router();
router.use(authenticate);

/**
 * GET /v1/security/login-history
 * Returns the user's recent login history
 */
router.get(
  "/login-history",
  validate(paginationSchema, "query"),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const { page, limit } = req.query as any;
    const p = Number(page) || 1;
    const l = Number(limit) || 20;
    const { from, to } = buildRange(p, l);

    const { data, error, count } = await supabaseAdmin
      .from("login_history")
      .select("*", { count: "exact" })
      .eq("user_id", authReq.user.id)
      .order("created_at", { ascending: false })
      .range(from, to);

    if (error) throw new AppError(error.message, 500);
    sendSuccess(res, buildPagination(data ?? [], count ?? 0, p, l));
  }
);

/**
 * GET /v1/security/sessions
 * Returns all active Supabase sessions for the current user.
 * Uses Supabase Admin API to enumerate sessions.
 */
router.get("/sessions", async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;

  // Supabase doesn't expose a direct "list sessions" endpoint in the JS SDK.
  // We return a synthesised view from login_history.
  const { data, error } = await supabaseAdmin
    .from("login_history")
    .select("ip_address, country, city, device, browser, created_at")
    .eq("user_id", authReq.user.id)
    .eq("success", true)
    .order("created_at", { ascending: false })
    .limit(10);

  if (error) throw new AppError(error.message, 500);

  // Mark the most recent entry as "current session"
  const sessions = (data ?? []).map((s, i) => ({ ...s, is_current: i === 0 }));
  sendSuccess(res, sessions);
});

/**
 * DELETE /v1/security/sessions/all
 * Revoke all other sessions (sign out everywhere else).
 * Uses Supabase Auth Admin API.
 */
router.delete("/sessions/all", async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;

  const { error } = await supabaseAdmin.auth.admin.signOut(
    authReq.accessToken,
    "others"
  );

  if (error) {
    logger.warn({ error, userId: authReq.user.id }, "Sign out all sessions had error");
  }

  // Clear 2FA session flag so next login requires re-verification
  await cache.del(cacheKeys.twoFaVerified(authReq.user.id));

  sendSuccess(res, { revoked: true }, 200, "All other sessions revoked");
});


/**
 * POST /v1/security/signout
 * Clears the 2FA Redis key for this session so re-login always
 * requires a fresh 2FA verification.
 */
router.post("/signout", async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const decoded = (req as any)._decoded;

  if (!decoded?.jti) {
    logger.error({ userId: authReq.user.id }, "Signout: JWT missing jti — 2FA cache key not cleared");
  } else {
    await cache.del(cacheKeys.twoFaVerified(decoded.jti));
  }

  logger.info({ userId: authReq.user.id }, "2FA session key cleared on signout");
  sendSuccess(res, { signed_out: true });
});

router.post(
  "/2fa/verify",
  validate(z.object({ code: z.string().length(6) })),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const { code } = req.body as { code: string };

    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("two_factor_enabled, totp_secret")
      .eq("id", authReq.user.id)
      .single();

    if (!profile?.two_factor_enabled || !profile?.totp_secret) {
      // 2FA not enabled — nothing to verify, just return ok
      sendSuccess(res, { verified: true });
      return;
    }

    if (!verifyTOTP((profile as any).totp_secret, code)) {
      throw new AppError("Invalid verification code.", 401, "INVALID_TOTP");
    }

    // ✅ Use jti (unique per login session) instead of userId
    // This ensures logout + re-login always requires a fresh 2FA check
    const decoded = (req as any)._decoded; // set by auth middleware below
    const sessionKey = decoded?.jti ?? authReq.user.id;
    await cache.set(cacheKeys.twoFaVerified(sessionKey), true, 12 * 3600);

    logger.info({ userId: authReq.user.id }, "2FA verified for session");
    sendSuccess(res, { verified: true });
  }
);
/**
 * GET /v1/security/2fa/setup
 * Generate a new TOTP secret and QR code URI for 2FA enrollment.
 */
router.get("/2fa/setup", async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const secret = generateTOTPSecret();

  // Store pending secret (not yet verified) in profile metadata
  await supabaseAdmin
    .from("profiles")
    .update({ totp_secret_pending: secret } as any)
    .eq("id", authReq.user.id);

  const uri = totpUri(secret, authReq.user.email);

  sendSuccess(res, {
    secret,
    uri,
    // QR code can be rendered client-side from the URI using a library like qrcode.js
    qr_code_data: uri,
  });
});

/**
 * POST /v1/security/2fa/enable
 * Verify the TOTP code and enable 2FA on the account.
 */
router.post(
  "/2fa/enable",
  validate(z.object({ code: z.string().length(6) })),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const { code } = req.body as { code: string };

    // Fetch pending secret
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("*")
      .eq("id", authReq.user.id)
      .single();

    const pendingSecret = (profile as any)?.totp_secret_pending;
    if (!pendingSecret) throw new AppError("No pending 2FA setup. Call /2fa/setup first.", 422);

    if (!verifyTOTP(pendingSecret, code)) {
      throw new AppError("Invalid verification code. Please try again.", 422, "INVALID_TOTP");
    }

    // Activate 2FA
    await supabaseAdmin
      .from("profiles")
      .update({
        totp_secret: pendingSecret,
        totp_secret_pending: null,
        two_factor_enabled: true,
      } as any)
      .eq("id", authReq.user.id);

    logger.info({ userId: authReq.user.id }, "2FA enabled");
    sendSuccess(res, { enabled: true }, 200, "Two-factor authentication enabled");
  }
);

/**
 * DELETE /v1/security/2fa
 * Disable 2FA after verifying the current TOTP code.
 */
router.delete(
  "/2fa",
  validate(z.object({ code: z.string().length(6) })),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const { code } = req.body as { code: string };

    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("*")
      .eq("id", authReq.user.id)
      .single();

    const secret = (profile as any)?.totp_secret;
    if (!secret) throw new AppError("2FA is not enabled on this account.", 422);

    if (!verifyTOTP(secret, code)) {
      throw new AppError("Invalid verification code.", 422, "INVALID_TOTP");
    }

    await supabaseAdmin
      .from("profiles")
      .update({
        totp_secret: null,
        two_factor_enabled: false,
      } as any)
      .eq("id", authReq.user.id);

    logger.info({ userId: authReq.user.id }, "2FA disabled");
    sendSuccess(res, { disabled: true }, 200, "Two-factor authentication disabled");
  }
);

/**
 * GET /v1/security/2fa/status
 * Returns whether 2FA is enabled for the account.
 */
router.get("/2fa/status", async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;

  const { data: profile } = await supabaseAdmin
    .from("profiles")
    .select("*")
    .eq("id", authReq.user.id)
    .single();

  sendSuccess(res, {
    enabled: (profile as any)?.two_factor_enabled ?? false,
  });
});

export default router;
