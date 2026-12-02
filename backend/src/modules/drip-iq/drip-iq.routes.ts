import { Router, Request, Response } from "express";
import { z } from "zod";
import { dripIQService, DRIP_IQ_COIN_COST } from "./drip-iq.service";
import { authenticate } from "../../common/middleware/auth.middleware";
import { validate } from "../../common/pipes/validate.pipe";
import { sendSuccess, sendCreated } from "../../common/utils/response";
import { ForbiddenError, AppError } from "../../common/utils/errors";
import { supabaseAdmin } from "../../config/supabase";
import { resolvePaymentCountry } from "../../common/utils/payment-router";
import { logger } from "../../config/logger";
import type { AuthenticatedRequest } from "../../common/middleware/auth.middleware";
import Razorpay from "razorpay";
import Stripe from "stripe";
import { config } from "../../config/index";
import crypto from "crypto";

const router = Router();

const ALLOWED_PLANS = ["dm_starter", "creator", "creator_pro", "agency"];

// Price per coin in smallest unit
// India: ₹2 per coin = 200 paise. International: $0.05 per coin = 5 cents
const COIN_PRICE_INR_PAISE = 200;   // ₹2 per coin
const COIN_PRICE_USD_CENTS = 10;     // $0.1 per coin

const settingsSchema = z.object({
  is_enabled: z.boolean().optional(),
  questions: z.array(z.string().min(1).max(200)).min(1).max(8).optional(),
  tone: z.enum(["friendly", "formal", "regional"]).optional(),
  opening_message: z.string().min(1).max(500).optional(),
  closing_message: z.string().min(1).max(500).optional(),
  whatsapp_number: z.string().max(20).optional(),
  context: z.string().max(500).optional(),
});

const buyCoinsSchema = z.object({
  coins: z.number().int().min(1).max(100000),
  billing_country: z.string().length(2).toUpperCase().optional(),
});

// ── GET /v1/drip-iq/settings ───────────────────────────────
router.get("/settings", authenticate, async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const plan = authReq.profile.plan;
  if (!ALLOWED_PLANS.includes(plan)) {
    throw new ForbiddenError("DripIQ requires DM Starter plan or above.");
  }
  const settings = await dripIQService.getSettings(authReq.user.id);
  sendSuccess(res, settings);
});

// ── PUT /v1/drip-iq/settings ───────────────────────────────
router.put(
  "/settings",
  authenticate,
  validate(settingsSchema),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    if (!ALLOWED_PLANS.includes(authReq.profile.plan)) {
      throw new ForbiddenError("DripIQ requires DM Starter plan or above.");
    }
    const result = await dripIQService.saveSettings(authReq.user.id, req.body);
    sendSuccess(res, result);
  }
);

// ── GET /v1/drip-iq/dashboard ──────────────────────────────
router.get("/dashboard", authenticate, async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  if (!ALLOWED_PLANS.includes(authReq.profile.plan)) {
    throw new ForbiddenError("DripIQ requires DM Starter plan or above.");
  }
  const data = await dripIQService.getDashboard(authReq.user.id);
  sendSuccess(res, data);
});

// ── GET /v1/drip-iq/leads ──────────────────────────────────
router.get("/leads", authenticate, async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  if (!ALLOWED_PLANS.includes(authReq.profile.plan)) {
    throw new ForbiddenError("DripIQ requires DM Starter plan or above.");
  }
  const { tier, page, limit } = req.query as any;
  const result = await dripIQService.listLeads(
    authReq.user.id,
    tier,
    parseInt(page ?? "1"),
    parseInt(limit ?? "20")
  );
  sendSuccess(res, result);
});

// ── GET /v1/drip-iq/coins ──────────────────────────────────
router.get("/coins", authenticate, async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const balance = await dripIQService.getCoinBalance(authReq.user.id);
  const { country, provider } = resolvePaymentCountry(req, authReq.profile.billing_country);
  const isIndia = country === "IN";
  sendSuccess(res, {
    balance,
    coin_cost_per_lead: DRIP_IQ_COIN_COST,
    price_per_coin_inr: COIN_PRICE_INR_PAISE / 100,
    price_per_coin_usd: COIN_PRICE_USD_CENTS / 100,
    country,
    provider,
    price_per_coin: isIndia ? COIN_PRICE_INR_PAISE / 100 : COIN_PRICE_USD_CENTS / 100,
    currency: isIndia ? "INR" : "USD",
  });
});

// ── POST /v1/drip-iq/coins/buy ─────────────────────────────
// Creates a payment order for N coins (user chooses how many)
router.post(
  "/coins/buy",
  authenticate,
  validate(buyCoinsSchema),
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    if (!ALLOWED_PLANS.includes(authReq.profile.plan)) {
      throw new ForbiddenError("DripIQ requires DM Starter plan or above.");
    }

    const { coins, billing_country } = req.body;
    const { country, provider } = resolvePaymentCountry(req, billing_country ?? authReq.profile.billing_country);
    const isIndia = country === "IN";
    const minCoins = 100;
    if (coins < minCoins) {
      res.status(400).json({ error: `Minimum purchase is ${minCoins} coins` });
      return;
    }
    const amount = isIndia
      ? coins * COIN_PRICE_INR_PAISE
      : coins * COIN_PRICE_USD_CENTS;
    const currency = isIndia ? "INR" : "USD";

    // Save pending purchase
    const { data: purchase } = await supabaseAdmin
      .from("coin_purchases")
      .insert({
        user_id: authReq.user.id,
        product: "drip_iq",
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
          product: "drip_iq",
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
              name: `DripIQ — ${coins} Lead Coins`,
              description: `${coins} coins × ${COIN_PRICE_USD_CENTS / 100} USD each = $${(coins * COIN_PRICE_USD_CENTS / 100).toFixed(2)}`,
            },
            unit_amount: amount,
          },
          quantity: 1,
        }],
        mode: "payment",
        success_url: `${config.frontendUrl}/dashboard/drip-iq?payment=success`,
        cancel_url: `${config.frontendUrl}/dashboard/drip-iq?payment=cancelled`,
        metadata: {
          user_id: authReq.user.id,
          product: "drip_iq",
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

const verifyRazorpaySchema = z.object({
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
  purchase_id: z.string().uuid(),
});

router.post(
  "/coins/verify-razorpay",
  authenticate,
  validate(verifyRazorpaySchema),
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
    if (purchase.status === "paid") {
      return sendSuccess(res, { credited: true });
    }

    await supabaseAdmin
      .from("coin_purchases")
      .update({ status: "paid", provider_payment_id: razorpay_payment_id })
      .eq("id", purchase.id);

    // Atomically add coins
    await supabaseAdmin.rpc("add_drip_iq_coins", {
      p_user_id: authReq.user.id,
      p_amount: purchase.coins,
    });

    logger.info({ userId: authReq.user.id, coins: purchase.coins }, "DripIQ coins credited via Razorpay");
    sendSuccess(res, { credited: true, coins_added: purchase.coins });
  }
);


// ── GET /v1/drip-iq/coins/purchases ───────────────────────
router.get("/coins/purchases", authenticate, async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  const { page, limit } = req.query as any;

  const pageNum = parseInt(page ?? "1");
  const limitNum = parseInt(limit ?? "20");

  const { data, count, error } = await supabaseAdmin
    .from("coin_purchases")
    .select("id, product, coins, amount, currency, provider, status, created_at", { count: "exact" })
    .eq("user_id", authReq.user.id)
    .eq("product", "drip_iq")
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


// ── GET /v1/drip-iq/leads/export ──────────────────────────
router.get("/leads/export", authenticate, async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  if (!ALLOWED_PLANS.includes(authReq.profile.plan)) {
    throw new ForbiddenError("DripIQ requires DM Starter plan or above.");
  }

  const { tier } = req.query as any;

  let query = supabaseAdmin
    .from("lead_qual_sessions")
    .select("follower_username, tier, score, answers, created_at")
    .eq("user_id", authReq.user.id)
    .eq("status", "completed")
    .order("created_at", { ascending: false })
    .limit(5000);

  if (tier && ["hot", "warm", "cold"].includes(tier)) {
    query = query.eq("tier", tier);
  }

  const { data, error } = await query;
  if (error) throw new AppError("Failed to export leads", 500);

  const rows = data ?? [];

  // Build CSV
  const allAnswerKeys = Array.from(
    new Set(rows.flatMap((r) => Object.keys(r.answers ?? {})))
  );

  const headers = ["username", "tier", "score", "date", ...allAnswerKeys];

  const csvLines = [
    headers.join(","),
    ...rows.map((r) => {
      const base = [
        `@${r.follower_username}`,
        r.tier ?? "",
        r.score ?? "",
        new Date(r.created_at).toLocaleDateString(),
      ];
      const answers = allAnswerKeys.map((k) => {
        const val = r.answers?.[k] ?? "";
        // Escape commas and quotes inside cell values
        return `"${String(val).replace(/"/g, '""')}"`;
      });
      return [...base, ...answers].join(",");
    }),
  ];

  const csv = csvLines.join("\n");

  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", `attachment; filename="drip-iq-leads-${Date.now()}.csv"`);
  res.send(csv);
});


// ── PATCH /v1/drip-iq/leads/:id ───────────────────────────
router.patch("/leads/:id", authenticate, async (req: Request, res: Response) => {
  const authReq = req as AuthenticatedRequest;
  if (!ALLOWED_PLANS.includes(authReq.profile.plan)) {
    throw new ForbiddenError("DripIQ requires DM Starter plan or above.");
  }

  const { status } = req.body;
  const allowed = ["contacted", "converted", "archived"];
  if (!status || !allowed.includes(status)) {
    throw new AppError("Invalid status. Must be one of: contacted, converted, archived", 400);
  }

  const { data, error } = await supabaseAdmin
    .from("lead_qual_sessions")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", req.params.id)
    .eq("user_id", authReq.user.id)
    .select()
    .single();

  if (error || !data) throw new AppError("Failed to update lead status", 500);
  sendSuccess(res, data);
});



export default router;
