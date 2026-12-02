import { Router, Request, Response } from "express";
import { z } from "zod";
import { campaignGeneratorService, CAMPAIGN_COIN_COST } from "./campaign-generator.service";
import { authenticate } from "../../common/middleware/auth.middleware";
import { validate } from "../../common/pipes/validate.pipe";
import { sendSuccess, sendCreated } from "../../common/utils/response";
import { AppError, ForbiddenError } from "../../common/utils/errors";
import { supabaseAdmin } from "../../config/supabase";
import { resolvePaymentCountry } from "../../common/utils/payment-router";
import { config } from "../../config/index";
import { logger } from "../../config/logger";
import type { AuthenticatedRequest } from "../../common/middleware/auth.middleware";
import Razorpay from "razorpay";
import Stripe from "stripe";
import crypto from "crypto";

const router = Router();
const ALLOWED_PLANS = ["dm_starter", "creator", "creator_pro", "agency"];

// ₹20 per coin = 200paise | $0.1 per coin = 10 cents
const COIN_PRICE_INR_PAISE = 200;
const COIN_PRICE_USD_CENTS = 10;

const generateSchema = z.object({
  description: z.string().min(10).max(1000),
  ig_account_id: z.string().uuid().optional(),
});

const applySchema = z.object({
  ig_account_id: z.string().uuid().optional(),
  send_follow_up: z.boolean().default(false),
});

const buyCoinsSchema = z.object({
  coins: z.number().int().min(1).max(100000),
  billing_country: z.string().length(2).toUpperCase().optional(),
});

// ── POST /v1/campaigns/generate ────────────────────────────
// Free to generate — no coins deducted
router.post(
  "/generate",
  authenticate,
  validate(generateSchema),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    if (!ALLOWED_PLANS.includes(authReq.profile.plan)) {
      throw new ForbiddenError("Campaign Generator requires DM Starter plan or above.");
    }
    const result = await campaignGeneratorService.generateCampaign(
      authReq.user.id,
      req.body.description
    );
    sendCreated(res, result);
  }
);

// ── POST /v1/campaigns/:id/apply ───────────────────────────
// Deducts CAMPAIGN_COIN_COST coins
router.post(
  "/:id/apply",
  authenticate,
  validate(applySchema),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    if (!ALLOWED_PLANS.includes(authReq.profile.plan)) {
      throw new ForbiddenError("Campaign Generator requires DM Starter plan or above.");
    }
    const result = await campaignGeneratorService.applyCampaign(
      authReq.user.id,
      req.params.id,
      req.body.ig_account_id,
      req.body.send_follow_up ?? false
    );
    sendSuccess(res, result, 200, "Campaign applied successfully");
  }
);

// ── GET /v1/campaigns ──────────────────────────────────────
router.get("/", authenticate, async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  if (!ALLOWED_PLANS.includes(authReq.profile.plan)) {
    throw new ForbiddenError("Campaign Generator requires DM Starter plan or above.");
  }
  const { page, limit } = req.query as any;
  const result = await campaignGeneratorService.listCampaigns(
    authReq.user.id,
    parseInt(page ?? "1"),
    parseInt(limit ?? "20")
  );
  sendSuccess(res, result);
});

// ── GET /v1/campaigns/coins ────────────────────────────────
router.get("/coins", authenticate, async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const balance = await campaignGeneratorService.getCoinBalance(authReq.user.id);
  const { country, provider } = resolvePaymentCountry(req, authReq.profile.billing_country);
  const isIndia = country === "IN";
  sendSuccess(res, {
    balance,
    coin_cost_per_campaign: CAMPAIGN_COIN_COST,
    price_per_coin_inr: COIN_PRICE_INR_PAISE / 100,
    price_per_coin_usd: COIN_PRICE_USD_CENTS / 100,
    country,
    provider,
    price_per_coin: isIndia ? COIN_PRICE_INR_PAISE / 100 : COIN_PRICE_USD_CENTS / 100,
    currency: isIndia ? "INR" : "USD",
  });
});

// ── GET /v1/campaigns/:id ──────────────────────────────────
router.get("/:id", authenticate, async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const data = await campaignGeneratorService.getCampaign(authReq.user.id, req.params.id);
  sendSuccess(res, data);
});

// ── DELETE /v1/campaigns/:id ───────────────────────────────
router.delete("/:id", authenticate, async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  await campaignGeneratorService.discardCampaign(authReq.user.id, req.params.id);
  sendSuccess(res, { discarded: true });
});

// ── POST /v1/campaigns/coins/buy ───────────────────────────
router.post(
  "/coins/buy",
  authenticate,
  validate(buyCoinsSchema),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    if (!ALLOWED_PLANS.includes(authReq.profile.plan)) {
      throw new ForbiddenError("Campaign Generator requires DM Starter plan or above.");
    }

    const { coins, billing_country } = req.body;
    const { country, provider } = resolvePaymentCountry(req, billing_country ?? authReq.profile.billing_country);
    const isIndia = country === "IN";
    const minCoins = 100;
    if (coins < minCoins) {
      res.status(400).json({ error: `Minimum purchase is ${minCoins} coins` });
      return;
    }
    const amount = isIndia ? coins * COIN_PRICE_INR_PAISE : coins * COIN_PRICE_USD_CENTS;
    const currency = isIndia ? "INR" : "USD";

    const { data: purchase } = await supabaseAdmin
      .from("coin_purchases")
      .insert({
        user_id: authReq.user.id,
        product: "campaign",
        coins,
        amount,
        currency,
        provider,
        status: "pending",
      })
      .select()
      .single();

    if (!purchase) throw new AppError("Failed to create purchase record", 500);

    if (provider === "razorpay") {
      const rz = new Razorpay({
        key_id: config.razorpay.keyId,
        key_secret: config.razorpay.keySecret,
      });
      const order = await rz.orders.create({
        amount,
        currency: "INR",
        notes: {
          user_id: authReq.user.id,
          product: "campaign",
          coins: String(coins),
          purchase_id: purchase.id,
        },
      }) as any;

      await supabaseAdmin
        .from("coin_purchases")
        .update({ provider_order_id: order.id })
        .eq("id", purchase.id);

      sendCreated(res, {
        provider: "razorpay",
        order_id: order.id,
        purchase_id: purchase.id,
        amount,
        currency: "INR",
        coins,
        razorpay_key_id: config.razorpay.keyId,
      });
    } else {
      const stripe = new Stripe(config.stripe.secretKey!, { apiVersion: "2024-06-20" });
      const session = await stripe.checkout.sessions.create({
        payment_method_types: ["card"],
        customer_email: authReq.user.email,
        line_items: [{
          price_data: {
            currency: currency.toLowerCase(),
            product_data: {
              name: `AI Campaign Generator — ${coins} Coins`,
              description: `${coins} coins × $${(COIN_PRICE_USD_CENTS / 100).toFixed(2)} each`,
            },
            unit_amount: amount,
          },
          quantity: 1,
        }],
        mode: "payment",
        success_url: `${config.frontendUrl}/dashboard/drip-iq?payment=success&tab=campaigns`,
        cancel_url: `${config.frontendUrl}/dashboard/drip-iq?tab=campaigns`,
        metadata: {
          user_id: authReq.user.id,
          product: "campaign",
          coins: String(coins),
          purchase_id: purchase.id,
        },
      });

      await supabaseAdmin
        .from("coin_purchases")
        .update({ provider_order_id: session.id })
        .eq("id", purchase.id);

      sendCreated(res, {
        provider: "stripe",
        checkout_url: session.url,
        purchase_id: purchase.id,
        amount,
        currency,
        coins,
      });
    }
  }
);

// ── POST /v1/campaigns/coins/verify-razorpay ───────────────
router.post(
  "/coins/verify-razorpay",
  authenticate,
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, purchase_id } = req.body;

    const expectedSig = crypto
      .createHmac("sha256", config.razorpay.keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    if (expectedSig !== razorpay_signature) {
      throw new AppError("Payment signature verification failed", 400, "INVALID_SIGNATURE");
    }

    const { data: purchase } = await supabaseAdmin
      .from("coin_purchases")
      .select("*")
      .eq("id", purchase_id)
      .eq("user_id", authReq.user.id)
      .single();

    if (!purchase) throw new AppError("Purchase not found", 404);
    if (purchase.status === "paid") return sendSuccess(res, { credited: true });

    await supabaseAdmin
      .from("coin_purchases")
      .update({ status: "paid", provider_payment_id: razorpay_payment_id })
      .eq("id", purchase.id);

    await supabaseAdmin.rpc("add_campaign_coins", {
      p_user_id: authReq.user.id,
      p_amount: purchase.coins,
    });

    logger.info({ userId: authReq.user.id, coins: purchase.coins }, "Campaign coins credited via Razorpay");
    sendSuccess(res, { credited: true, coins_added: purchase.coins });
  }
);


// ── GET /v1/campaigns/coins/purchases ──────────────────────
router.get("/coins/purchases", authenticate, async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const { page, limit } = req.query as any;

  const pageNum = parseInt(page ?? "1");
  const limitNum = parseInt(limit ?? "20");

  const { data, count, error } = await supabaseAdmin
    .from("coin_purchases")
    .select("id, product, coins, amount, currency, provider, status, created_at", { count: "exact" })
    .eq("user_id", authReq.user.id)
    .eq("product", "campaign")
    .order("created_at", { ascending: false })
    .range((pageNum - 1) * limitNum, pageNum * limitNum - 1);

  if (error) throw new AppError("Failed to fetch purchase history", 500);

  sendSuccess(res, {
    items: data ?? [],
    total: count ?? 0,
    page: pageNum,
    limit: limitNum,
  });
});

export default router;
