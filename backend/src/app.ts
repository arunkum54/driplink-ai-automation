import "express-async-errors";
import express, { Request, Response } from "express";
import helmet from "helmet";
import cors from "cors";
import compression from "compression";
import pinoHttp from "pino-http";
import { redisRateLimit } from "./common/middleware/rate-limit.middleware";

import { config } from "./config/index";
import { logger } from "./config/logger";
import { globalErrorHandler, notFoundHandler } from "./common/filters/error.filter";

import dripIQRoutes from "./modules/drip-iq/drip-iq.routes";
import campaignRoutes from "./modules/campaign-generator/campaign-generator.routes";

import profileRoutes from "./modules/profile/profile.routes";
import notificationsRoutes from "./modules/profile/notifications.routes";
import billingRoutes from "./modules/profile/billing.routes";
import instagramRoutes from "./modules/instagram/instagram.routes";
import automationsRoutes from "./modules/automations/automations.routes";
import leadsRoutes from "./modules/leads/leads.routes";
import analyticsRoutes from "./modules/analytics/analytics.routes";
import aiRoutes from "./modules/ai-concierge/ai-concierge.routes";
import bioRoutes from "./modules/bio/bio.routes";
import commentsRoutes from "./modules/comments/comments.routes";
import reportsRoutes from "./modules/reports/reports.routes";
import webhooksRoutes from "./modules/webhooks/webhooks.routes";
import paymentsRoutes from "./modules/payments/payments.routes";
import referralsRoutes from "./modules/referrals/referrals.routes";
import couponsRoutes from "./modules/coupons/coupons.routes";
import teamRoutes from "./modules/team/team.routes";
import supportRoutes from "./modules/support/support.routes";
import securityRoutes from "./modules/security/security.routes";

import adminRoutes from "./modules/admin/admin.routes";
import adminExtendedRoutes from "./modules/admin/admin-extended.routes";
import liveOpsRoutes from "./modules/admin/live-ops.routes";
import adminSupportRoutes from "./modules/admin/admin-support.routes";

//for DripIQ admin features
import dripIQAdminRouter from "./modules/admin/dripiq/dripiq-admin.routes";

export function createApp(): express.Application {
  const app = express();
  app.set("trust proxy", 1);

  app.use(helmet({
    contentSecurityPolicy: config.isProd(),
    crossOriginResourcePolicy: { policy: "cross-origin" },
  }));

  app.use(cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (config.cors.origins.includes(origin)) return callback(null, true);
      callback(new Error(`CORS: origin ${origin} not allowed`));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Request-ID"],
    exposedHeaders: ["X-Request-ID"],
  }));

  app.use(compression());

  // ✅ Webhook routes need raw body for signature verification
  // Must be registered BEFORE express.json() middleware
  app.use(
    `/${config.apiVersion}/payments/webhook`,
    express.raw({ type: "application/json" })
  );

  app.use(express.json({
    limit: `${config.upload.maxFileSizeMb}mb`,
    verify: (req: Request, _res, buf) => { (req as any).rawBody = buf; },
  }));
  app.use(express.urlencoded({ extended: true, limit: "1mb" }));

  app.use(pinoHttp({
    logger,
    customLogLevel: (_req: any, res: any) => {
      if (res.statusCode >= 500) return "error";
      if (res.statusCode >= 400) return "warn";
      return "info";
    },
    customSuccessMessage: (req: any, res: any) =>
      `${req.method} ${req.url} → ${res.statusCode}`,
  } as any));

  // Global in-memory rate limit (Redis per-route limiter used on sensitive routes)
  // Global Redis-backed rate limit — works correctly across all instances.
  // In-memory (express-rate-limit) was replaced because with N instances
  // each user effectively got N × the allowed quota.
  app.use(redisRateLimit({
    windowSeconds: Math.floor(config.rateLimit.windowMs / 1000),
    max: config.rateLimit.maxRequests,
    keyPrefix: "global",
    skip: (req) => req.path === "/health",
    message: "Too many requests",
  }));

  // ── Health check ────────────────────────────────────────────────────────────
  app.get("/health", (_req: Request, res: Response) => {
    res.status(200).json({ status: "ok" });
  });

  const api = `/${config.apiVersion}`;

  // Customer API
  app.use(`${api}/profile`, profileRoutes);
  app.use(`${api}/notifications`, notificationsRoutes);
  app.use(`${api}/billing`, billingRoutes);
  app.use(`${api}/instagram`, instagramRoutes);
  app.use(`${api}/automations`, automationsRoutes);
  app.use(`${api}/leads`, leadsRoutes);
  app.use(`${api}/analytics`, analyticsRoutes);
  app.use(`${api}/ai`, aiRoutes);
  app.use(`${api}/bio`, bioRoutes);
  app.use(`${api}/comments`, commentsRoutes);
  app.use(`${api}/reports`, reportsRoutes);
  app.use(`${api}/webhooks`, webhooksRoutes);
  app.use(`${api}/payments`, paymentsRoutes);
  app.use(`${api}/referrals`, referralsRoutes);
  app.use(`${api}/coupons`, couponsRoutes);
  app.use(`${api}/team`, teamRoutes);
  app.use(`${api}/support`, supportRoutes);
  app.use(`${api}/security`, securityRoutes);

  app.use(`${api}/drip-iq`, dripIQRoutes);
  app.use(`${api}/campaigns`, campaignRoutes);

  // Founder / Admin API
  app.use(`${api}/admin`, adminRoutes);
  app.use(`${api}/admin`, adminExtendedRoutes);
  app.use(`${api}/admin`, liveOpsRoutes);
  app.use(`${api}/admin/dripiq`, dripIQAdminRouter);
  app.use(`${api}/admin/support`, adminSupportRoutes);


  app.use(notFoundHandler);
  app.use(globalErrorHandler);

  return app;
}
