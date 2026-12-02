import { Request, Response, NextFunction } from "express";
import { cache, cacheKeys } from "../../config/redis";
import { AppError } from "../utils/errors";
import { logger } from "../../config/logger";

interface RedisRateLimitOptions {
  /** Window size in seconds */
  windowSeconds: number;
  /** Max requests per window */
  max: number;
  /** Key prefix for grouping */
  keyPrefix?: string;
  /** Function to extract identifier (default: IP) */
  keyFn?: (req: Request) => string;
  /** Skip function — return true to bypass */
  skip?: (req: Request) => boolean;
  message?: string;
}

/**
 * Redis-backed distributed rate limiter.
 * Unlike express-rate-limit (in-memory), this works correctly across
 * multiple API server instances behind a load balancer.
 */
export function redisRateLimit(opts: RedisRateLimitOptions) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (opts.skip?.(req)) {
      return next();
    }

    const identifier = opts.keyFn
      ? opts.keyFn(req)
      : ((req.ip ?? req.socket?.remoteAddress) || "unknown");

    const key = `rl:${opts.keyPrefix ?? "global"}:${identifier}`;

    try {
      const count = await cache.incr(key, opts.windowSeconds);

      res.setHeader("X-RateLimit-Limit", opts.max);
      res.setHeader("X-RateLimit-Remaining", Math.max(0, opts.max - count));

      if (count > opts.max) {
        res.setHeader("Retry-After", opts.windowSeconds);
        return next(
          new AppError(
            opts.message ?? "Too many requests. Please try again later.",
            429,
            "RATE_LIMITED"
          )
        );
      }

      next();
    } catch (err) {
      // On Redis failure, fail open (don't block legitimate traffic)
      logger.error({ err, key }, "Redis rate limit error — failing open");
      next();
    }
  };
}

/** Pre-configured rate limiters for common use-cases */
export const rateLimiters = {
  /** Global API rate limit per user */
  api: redisRateLimit({
    windowSeconds: 900, // 15 minutes
    max: 400,
    keyPrefix: "api",
    keyFn: (req) => {
      const authReq = req as any;
      return authReq.user?.id ?? req.ip ?? "anon";
    },
    skip: (req) => req.path === "/health",
  }),

  /** Tight limit for auth-adjacent routes */
  auth: redisRateLimit({
    windowSeconds: 900,
    max: 10,
    keyPrefix: "auth",
    message: "Too many authentication attempts. Please try again in 15 minutes.",
  }),

  /**
   * Admin login — stricter than regular auth.
   * Two separate limiters are applied together in admin.routes.ts:
   *
   *   1. adminLoginByIp   → 5 attempts per 15 min per IP address
   *      Blocks a single machine from rapid guessing.
   *
   *   2. adminLoginByEmail → 10 attempts per 15 min per email
   *      Blocks distributed attacks targeting one admin account
   *      even when the attacker rotates IPs.
   */
  adminLoginByIp: redisRateLimit({
    windowSeconds: 900, // 15 minutes
    max: 5,
    keyPrefix: "admin-login-ip",
    keyFn: (req) => req.ip ?? req.socket?.remoteAddress ?? "unknown",
    message: "Too many login attempts. Please try again in 15 minutes.",
  }),

  adminLoginByEmail: redisRateLimit({
    windowSeconds: 900, // 15 minutes
    max: 10,
    keyPrefix: "admin-login-email",
    keyFn: (req) => {
      // Key by email so distributed (rotating-IP) attacks are also caught
      const email = (req.body?.email ?? "").toLowerCase().trim();
      return email || req.ip || "unknown";
    },
    message: "Too many login attempts for this account. Please try again in 15 minutes.",
  }),

  /** Payment order creation — prevent duplicate orders */
  payment: redisRateLimit({
    windowSeconds: 60,
    max: 5,
    keyPrefix: "payment",
    keyFn: (req) => (req as any).user?.id ?? req.ip ?? "anon",
    message: "Too many payment requests. Please wait a moment before trying again.",
  }),

  /** Webhook endpoints — generous limit for Meta/Razorpay callbacks */
  webhook: redisRateLimit({
    windowSeconds: 60,
    max: 200,
    keyPrefix: "webhook",
  }),
};
