import { Router, Request, Response } from "express";
import { z } from "zod";
import { paymentService } from "./payments.service";
import { authenticate } from "../../common/middleware/auth.middleware";
import { validate } from "../../common/pipes/validate.pipe";
import { sendSuccess, sendCreated } from "../../common/utils/response";
import { resolvePaymentCountry } from "../../common/utils/payment-router";
import { rateLimiters } from "../../common/middleware/rate-limit.middleware";
import { logger } from "../../config/logger";
import type { AuthenticatedRequest } from "../../common/middleware/auth.middleware";
import { handleStripeWebhook, handleRazorpayWebhook } from "./payments.service.webhook";

const router = Router();

const createOrderSchema = z.object({
  plan: z.enum(["link_pro", "dm_starter", "creator", "creator_pro", "agency"]),
  coupon_code: z.string().max(50).optional(),
  billing_country: z.string().length(2).toUpperCase().optional(),
  billing_cycle: z.enum(["monthly", "annual"]).default("monthly"),
  referral_coins_to_use: z.number().int().min(0).max(100000).default(0),
});

const verifyRazorpaySchema = z.object({
  razorpay_order_id: z.string(),
  razorpay_payment_id: z.string(),
  razorpay_signature: z.string(),
});

const subscriptionActionSchema = z.object({
  reason: z.string().max(500).optional(),
});

/**
 * GET /v1/payments/detect-provider
 * Returns the appropriate payment provider + country for this user's IP.
 * Called before showing the checkout UI so frontend knows which gateway to render.
 */
router.get("/detect-provider", authenticate, (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const { country, provider, source } = resolvePaymentCountry(req, authReq.profile.billing_country);
  sendSuccess(res, { country, provider, source });
});

/**
 * POST /v1/payments/create-order
 * Creates a Razorpay order (India) or Stripe Checkout Session (international).
 * Returns the data the frontend needs to launch the payment UI.
 */
router.post(
  "/create-order",
  authenticate,
  rateLimiters.payment,
  validate(createOrderSchema),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const { plan, coupon_code, billing_country, billing_cycle, referral_coins_to_use} = req.body;

    const result = await paymentService.createOrder(
      req,
      authReq.user.id,
      authReq.user.email,
      authReq.profile.display_name,
      plan,
      coupon_code,
      billing_country,
      billing_cycle,
      referral_coins_to_use ?? 0
    );

    sendCreated(res, result);
  }
);

/**
 * POST /v1/payments/verify-razorpay
 * Verifies Razorpay payment signature on the frontend after successful payment.
 * Activates the plan immediately upon valid verification.
 */
router.post(
  "/verify-razorpay",
  authenticate,
  validate(verifyRazorpaySchema),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    await paymentService.handleRazorpaySuccess(
      authReq.user.id,
      req.body.razorpay_order_id,
      req.body.razorpay_payment_id,
      req.body.razorpay_signature
    );
    sendSuccess(res, { activated: true }, 200, "Subscription activated successfully");
  }
);

/**
 * GET /v1/payments/stripe-return
 * Stripe redirects here after hosted checkout.
 * We look up the session and activate the plan if paid.
 */
router.get("/stripe-return", authenticate, async (req: Request, res: Response) => {
  const { session_id } = req.query as { session_id?: string };
  const authReq = req as AuthenticatedRequest;

  if (!session_id) {
    return sendSuccess(res, { activated: false, message: "No session ID" });
  }

  const { data: order } = await (await import("../../config/supabase.js")).supabaseAdmin
    .from("payment_orders")
    .select("*")
    .eq("provider_session_id", session_id)
    .eq("user_id", authReq.user.id)
    .single();

  if (!order || order.status === "paid") {
    return sendSuccess(res, { activated: order?.status === "paid" });
  }

  // Stripe webhook should handle this, but this is a safety net
  sendSuccess(res, { activated: false, message: "Awaiting payment confirmation" });
});

/**
 * PATCH /v1/payments/subscription/pause
 */
router.patch(
  "/subscription/pause",
  authenticate,
  validate(subscriptionActionSchema),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    await paymentService.pauseSubscription(authReq.user.id, req.body.reason);
    sendSuccess(res, { status: "paused" }, 200, "Subscription paused");
  }
);

/**
 * PATCH /v1/payments/subscription/resume
 */
router.patch("/subscription/resume", authenticate, async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  await paymentService.resumeSubscription(authReq.user.id);
  sendSuccess(res, { status: "active" }, 200, "Subscription resumed");
});

/**
 * DELETE /v1/payments/subscription
 * Cancel subscription (downgrade to free at next billing date)
 */
router.delete(
  "/subscription",
  authenticate,
  validate(subscriptionActionSchema),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    await paymentService.cancelSubscription(authReq.user.id, req.body.reason);
    sendSuccess(res, { status: "cancelled" }, 200, "Subscription cancelled");
  }
);

/**
 * GET /v1/payments/subscription/history
 */
/**
 * GET /v1/payments/subscription/history
 */
router.get("/subscription/history", authenticate, async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const { supabaseAdmin } = await import("../../config/supabase.js");
  const { data } = await supabaseAdmin
    .from("subscription_events")
    .select("*")
    .eq("user_id", authReq.user.id)
    .order("created_at", { ascending: false })
    .limit(50);
  sendSuccess(res, data ?? []);
});

/**
 * POST /v1/payments/webhook/stripe
 * Receives Stripe events (invoice.paid, subscription.deleted, etc.)
 * No auth middleware — Stripe signs the request instead.
 * Body must be raw (express.raw) — configured in app.ts BEFORE express.json().
 */
router.post("/webhook/stripe", async (req: Request, res: Response) => {
  const signature = req.headers["stripe-signature"] as string;

  if (!signature) {
    logger.warn("Stripe webhook received without signature");
    res.status(400).json({ error: "Missing stripe-signature header" });
    return;
  }

  try {
    await handleStripeWebhook(req.body as Buffer, signature);
    res.json({ received: true });
  } catch (err: any) {
    logger.error({ err }, "Stripe webhook processing failed");
    res.status(400).json({ error: err.message });
  }
});

/**
 * POST /v1/payments/webhook/razorpay
 * Receives Razorpay events (subscription.charged, subscription.cancelled, etc.)
 * No auth middleware — Razorpay signs the request with HMAC-SHA256 instead.
 * Body must be raw (express.raw) — configured in app.ts BEFORE express.json().
 */
router.post("/webhook/razorpay", async (req: Request, res: Response) => {
  const signature = req.headers["x-razorpay-signature"] as string;

  if (!signature) {
    logger.warn("Razorpay webhook received without signature");
    res.status(400).json({ error: "Missing x-razorpay-signature header" });
    return;
  }

  try {
    await handleRazorpayWebhook(req.body as Buffer, signature);
    res.json({ received: true });
  } catch (err: any) {
    logger.error({ err }, "Razorpay webhook processing failed");
    res.status(400).json({ error: err.message });
  }
});


export default router;
