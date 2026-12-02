import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import jwksClient from "jwks-rsa";
import { config } from "../../config/index";
import { cache, cacheKeys } from "../../config/redis";
import { supabaseAdmin } from "../../config/supabase";
import { AppError } from "../utils/errors";
import { logger } from "../../config/logger";
import type { Profile } from "../../database/types";

// TTL for cached profiles — 60 seconds is long enough to absorb request
// bursts, short enough that plan upgrades / suspensions propagate quickly.
// Any write that changes plan or subscription_status calls invalidateProfileCache()
// immediately so the stale window is effectively 0 for those critical fields.
const PROFILE_CACHE_TTL_SECONDS = 60;
export async function invalidateProfileCache(userId: string): Promise<void> {
  try {
    await cache.del(cacheKeys.profile(userId));
    logger.debug({ userId }, "Profile cache invalidated");
  } catch (err) {
    // Non-fatal — the TTL will expire the key naturally within 60 seconds
    logger.warn({ err, userId }, "Failed to invalidate profile cache");
  }
}

export interface AuthenticatedRequest extends Request {
  user: { id: string; email: string; role: "authenticated" };
  profile: Profile;
  accessToken: string;
}

const jwks = jwksClient({
  jwksUri: `${config.supabase.url}/auth/v1/.well-known/jwks.json`,
  cache: true,
  cacheMaxEntries: 5,
  cacheMaxAge: 600_000, // 10 minutes
});

function getSigningKey(header: jwt.JwtHeader): Promise<string> {
  return new Promise((resolve, reject) => {
    jwks.getSigningKey(header.kid!, (err, key) => {
      if (err) return reject(err);
      resolve(key!.getPublicKey());
    });
  });
}

function verifyToken(token: string): Promise<any> {
  return new Promise((resolve, reject) => {
    jwt.verify(token, (header, callback) => {
      getSigningKey(header)
        .then((key) => callback(null, key))
        .catch(callback);
    }, { algorithms: ["ES256"] }, (err, decoded) => {
      if (err) reject(err);
      else resolve(decoded);
    });
  });
}

export async function authenticate(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    return next(new AppError("Missing or malformed Authorization header", 401));
  }

  const token = authHeader.slice(7);

  try {
    const decoded = await verifyToken(token) as {
      sub: string;
      email: string;
      role: string;
      exp: number;
      jti?: string;
    };

    if (decoded.role !== "authenticated") {
      return next(new AppError("Invalid token role", 401));
    }

    // ── Profile lookup (Redis-cached) ─────────────────────────────────────────
    // Cache-aside: read from Redis first, fall back to Supabase on miss,
    // then write the result back to Redis for the next 60 seconds.
    // This eliminates a DB round-trip on every single authenticated request.
    const profileCacheKey = cacheKeys.profile(decoded.sub);
    let profile = await cache.get<Profile>(profileCacheKey);

    if (!profile) {
      const { data, error } = await supabaseAdmin
        .from("profiles")
        .select("*")
        .eq("id", decoded.sub)
        .single();

      if (error || !data) {
        logger.warn({ userId: decoded.sub }, "Profile not found for authenticated user");
        return next(new AppError("User profile not found", 401));
      }

      profile = data as Profile;

      // Write to cache — fire-and-forget, never block the request on this
      cache.set(profileCacheKey, profile, PROFILE_CACHE_TTL_SECONDS).catch((err) =>
        logger.warn({ err, userId: decoded.sub }, "Failed to cache profile")
      );
    }

    // ── Suspension gate ───────────────────────────────────────────────────────
    if (profile.subscription_status === "suspended") {
      logger.warn({ userId: decoded.sub }, "Suspended user attempted API access");
      return next(new AppError("Your account has been suspended. Please contact support.", 403, "ACCOUNT_SUSPENDED"));
    }

    const authReq = req as AuthenticatedRequest;
    authReq.user = { id: decoded.sub, email: decoded.email, role: "authenticated" };
    authReq.profile = profile as Profile;
    authReq.accessToken = token;
    (req as any)._decoded = decoded;

    if ((profile as any).two_factor_enabled) {
      const is2FARoute = req.path.includes("/2fa");
      if (!is2FARoute) {
        if (!decoded.jti) {
          logger.error({ userId: decoded.sub }, "JWT missing jti — cannot scope 2FA check to session");
          return next(new AppError("Authentication error: token missing session identifier", 401));
        }
        const verified = await cache.get(cacheKeys.twoFaVerified(decoded.jti));
        if (!verified) {
          return next(new AppError("2FA verification required", 401, "TWO_FACTOR_REQUIRED"));
        }
      }
    }

    next();
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      return next(new AppError("Token expired", 401));
    }
    if (err instanceof jwt.JsonWebTokenError) {
      return next(new AppError("Invalid token", 401));
    }
    logger.error({ err }, "Token verification failed");
    next(new AppError("Authentication failed", 401));
  }
}

export async function optionalAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) return next();
  try {
    await authenticate(req, res, next);
  } catch {
    next();
  }
}