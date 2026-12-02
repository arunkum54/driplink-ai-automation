import Stripe from "stripe";
import Razorpay from "razorpay";
import { config } from "../../config/index";
import { supabaseAdmin } from "../../config/supabase";
import { AppError, ForbiddenError } from "../../common/utils/errors";
import { logger } from "../../config/logger";
import {
  resolvePaymentCountry,
  getCurrencyForCountry,
  getPlanPrice,
  razorpayPlanCacheKey,
  PLAN_NAMES,
  type PaymentProvider,
} from "../../common/utils/payment-router";
import type { Request } from "express";
import { invalidateProfileCache } from "../../common/middleware/auth.middleware";

// Lazy-initialised clients
let stripeClient: Stripe | null = null;
let razorpayClient: Razorpay | null = null;

export function getStripe(): Stripe {
  if (!stripeClient) {
    if (!config.stripe.secretKey) throw new AppError("Stripe not configured", 503);
    stripeClient = new Stripe(config.stripe.secretKey, { apiVersion: "2024-06-20" });
  }
  return stripeClient;
}

export function getRazorpay(): Razorpay {
  if (!razorpayClient) {
    if (!config.razorpay.keyId) throw new AppError("Razorpay not configured", 503);
    razorpayClient = new Razorpay({
      key_id: config.razorpay.keyId,
      key_secret: config.razorpay.keySecret,
    });
  }
  return razorpayClient;
}

export interface CreateOrderResult {
  provider: PaymentProvider;
  orderId: string;
  amount: number;
  currency: string;
  country: string;
  checkoutUrl?: string;          // Stripe hosted checkout URL
  razorpayKeyId?: string;        // Needed by frontend Razorpay SDK
  couponApplied?: boolean;
  discountAmount?: number;
}

export class PaymentService {
  async createOrder(
      req: Request,
      userId: string,
      userEmail: string,
      displayName: string,
      plan: string,
      couponCode?: string,
      manualCountry?: string,
      billingCycle: "monthly" | "annual" = "monthly",
      referralCoinsToUse: number = 0

    ): Promise<CreateOrderResult> {
    const { country, provider } = resolvePaymentCountry(req, manualCountry);
    const currency = getCurrencyForCountry(country);
    let amount = getPlanPrice(plan, currency, billingCycle);

    // Apply referral wallet coin discount
    // India: 2 coins = ₹1 = 100 paise → 1 coin = 50 paise
    // International: 2 coins = $1 = 100 cents → 1 coin = 50 cents
    let referralDiscount = 0;
    let coinsActuallyUsed = 0;

    if (referralCoinsToUse > 0) {
      // Get active non-expired wallet batches ordered by expiry (use soonest first)
      const { data: walletBatches } = await supabaseAdmin
        .from("referral_wallet")
        .select("*")
        .eq("user_id", userId)
        .eq("currency", currency)
        .eq("status", "active")
        .gt("coins_remaining", 0)
        .gt("expires_at", new Date().toISOString())
        .order("expires_at", { ascending: true }); // use soonest-to-expire first

      const batches = walletBatches ?? [];
      let coinsLeft = Math.min(referralCoinsToUse, batches.reduce((sum, b) => sum + b.coins_remaining, 0));

      // Max discount: amount - minimum charge (100 paise / 100 cents = ₹1/$1)
      const minCharge = 100; // in paise or cents
      const maxDiscountPaise = amount - minCharge;

      // 1 coin = 50 paise/cents
      const maxCoinsByDiscount = Math.floor(maxDiscountPaise / 50);
      coinsLeft = Math.min(coinsLeft, maxCoinsByDiscount);

      // Deduct from batches soonest-expiring first
      for (const batch of batches) {
        if (coinsLeft <= 0) break;
        const deduct = Math.min(coinsLeft, batch.coins_remaining);
        const newRemaining = batch.coins_remaining - deduct;

        await supabaseAdmin
          .from("referral_wallet")
          .update({
            coins_remaining: newRemaining,
            status: newRemaining === 0 ? "exhausted" : "partially_used",
          })
          .eq("id", batch.id);

        coinsActuallyUsed += deduct;
        referralDiscount += deduct * 50; // 1 coin = 50 paise/cents
        coinsLeft -= deduct;
      }

      amount = Math.max(minCharge, amount - referralDiscount);
    }

    if (amount === 0) throw new ForbiddenError("Free plan does not require payment");

    // Validate coupon if provided
    let couponId: string | null = null;
    let discountAmount = 0;

    if (couponCode) {
      const { data: couponResult } = await supabaseAdmin.rpc("validate_and_apply_coupon", {
        p_coupon_code: couponCode,
        p_user_id: userId,
        p_plan: plan,
        p_amount: amount,
        p_country: country,
      });

      if (!couponResult?.valid) {
        throw new AppError(couponResult?.error ?? "Invalid coupon", 422, "INVALID_COUPON");
      }

      discountAmount = Math.floor(couponResult.discount_amount ?? 0);
      couponId = couponResult.coupon_id;
      amount = Math.max(0, amount - discountAmount);
    }

    let result: CreateOrderResult;

    if (provider === "razorpay") {
      result = await this.createRazorpayOrder(userId, plan, amount, couponId, billingCycle);
    } else {
      result = await this.createStripeSession(userId, userEmail, displayName, plan, amount, currency, couponId, billingCycle);
    }

    // Persist order to DB
    const { data: orderRow, error } = await supabaseAdmin
      .from("payment_orders")
      .insert({
        user_id: userId,
        provider,
        provider_order_id: result.orderId,
        provider_session_id: (result as any).sessionId,
        plan,
        amount,
        currency,
        country,
        coupon_id: couponId,
        discount_amount: discountAmount,
        status: "created",
        checkout_url: result.checkoutUrl,
        metadata: { userEmail, displayName, billing_cycle: billingCycle },
        expires_at: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
      })
      .select()
      .single();

    if (error) logger.error({ error }, "Failed to persist payment order");


        // Log referral wallet usage
    if (coinsActuallyUsed > 0) {
      await supabaseAdmin.from("referral_wallet_transactions").insert({
        user_id: userId,
        wallet_id: null, // summary record — batches already updated above
        coins_used: coinsActuallyUsed,
        amount_discounted: referralDiscount,
        currency,
        plan,
      });
    }

    // Schedule abandoned checkout reminder (1h)
    await this.scheduleAbandonedCheckoutReminder(userId, orderRow?.id ?? "", plan, provider);

    return {
      ...result,
      country,
      couponApplied: !!couponId,
      discountAmount,
    };
  }

  private async createRazorpayOrder(
      userId: string,
      plan: string,
      amount: number,
      couponId: string | null,
      billingCycle: "monthly" | "annual" = "monthly"
    ): Promise<CreateOrderResult> {
      const rz = getRazorpay();

      // ── Step 1: Get or create Razorpay Plan ──────────────────────────────────
      // Razorpay subscriptions need a Plan ID. We cache it in the DB so we
      // don't create duplicate plans on every checkout.
      const cacheKey = razorpayPlanCacheKey(plan, billingCycle);

      const { data: profileCache } = await supabaseAdmin
        .from("profiles")
        .select("razorpay_plan_cache")
        .eq("id", userId)
        .single();

      let razorpayPlanId: string = (profileCache?.razorpay_plan_cache as any)?.[cacheKey];

      if (!razorpayPlanId) {
        // Create the plan dynamically in Razorpay
        const rzPlan = await (rz as any).plans.create({
          period: billingCycle === "annual" ? "yearly" : "monthly",
          interval: 1,
          item: {
            name: `${PLAN_NAMES[plan] ?? plan} (${billingCycle})`,
            amount,
            currency: "INR",
          },
          notes: { plan, billing_cycle: billingCycle },
        });

        razorpayPlanId = rzPlan.id;

        // Cache it so future checkouts reuse the same plan
        const updatedCache = {
          ...((profileCache?.razorpay_plan_cache as any) ?? {}),
          [cacheKey]: razorpayPlanId,
        };
        await supabaseAdmin
          .from("profiles")
          .update({ razorpay_plan_cache: updatedCache })
          .eq("id", userId);

        logger.info({ userId, plan, billingCycle, razorpayPlanId }, "Created Razorpay plan");
      }

      // ── Step 2: Create Razorpay Subscription ─────────────────────────────────
      const totalCount = billingCycle === "annual" ? 12 : 120; // up to 10 years monthly

      const subscription = await (rz as any).subscriptions.create({
        plan_id: razorpayPlanId,
        total_count: totalCount,
        quantity: 1,
        customer_notify: 1,
        notes: {
          user_id: userId,
          plan,
          coupon_id: couponId ?? "",
          billing_cycle: billingCycle,
        },
      });

      // Store subscription ID on profile so cancel/pause can reference it
      await supabaseAdmin
        .from("profiles")
        .update({ razorpay_subscription_id: subscription.id })
        .eq("id", userId);

      return {
        provider: "razorpay",
        orderId: subscription.id,    // subscription ID used as orderId going forward
        amount,
        currency: "INR",
        country: "IN",
        razorpayKeyId: config.razorpay.keyId,
      };
  }

  private async createStripeSession(
      userId: string,
      userEmail: string,
      displayName: string,
      plan: string,
      amount: number,
      currency: string,
      couponId: string | null,
      billingCycle: "monthly" | "annual" = "monthly"
    ): Promise<CreateOrderResult> {
      const stripe = getStripe();

      // ── Step 1: Get or create Stripe Customer ────────────────────────────────
      // Reuse existing customer so payment methods and invoices are linked
      const { data: profileData } = await supabaseAdmin
        .from("profiles")
        .select("stripe_customer_id")
        .eq("id", userId)
        .single();

      let stripeCustomerId: string = (profileData as any)?.stripe_customer_id;

      if (!stripeCustomerId) {
        const customer = await stripe.customers.create({
          email: userEmail,
          name: displayName,
          metadata: { user_id: userId },
        });
        stripeCustomerId = customer.id;

        await supabaseAdmin
          .from("profiles")
          .update({ stripe_customer_id: stripeCustomerId })
          .eq("id", userId);

        logger.info({ userId, stripeCustomerId }, "Created Stripe customer");
      }

      // ── Step 2: Create recurring price dynamically ───────────────────────────
      const billingDesc = billingCycle === "annual"
        ? "Annual subscription (2 months free) · Cancel anytime"
        : "Monthly subscription · Cancel anytime";

      const price = await stripe.prices.create({
        currency: currency.toLowerCase(),
        unit_amount: amount,
        recurring: {
          interval: billingCycle === "annual" ? "year" : "month",
        },
        product_data: {
          name: `${PLAN_NAMES[plan] ?? plan} Plan`,
          metadata: { plan, billing_cycle: billingCycle },
        },
        metadata: { plan, billing_cycle: billingCycle },
      });

      // ── Step 3: Create Checkout Session in subscription mode ─────────────────
      const session = await stripe.checkout.sessions.create({
        payment_method_types: ["card"],
        customer: stripeCustomerId,
        line_items: [
          {
            price: price.id,
            quantity: 1,
          },
        ],
        mode: "subscription",   // ✅ recurring, not one-time
        subscription_data: {
          description: billingDesc,
          metadata: {
            user_id: userId,
            plan,
            coupon_id: couponId ?? "",
            billing_cycle: billingCycle,
          },
        },
        success_url: `${config.frontendUrl}/dashboard/settings?tab=billing&payment=success&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${config.frontendUrl}/dashboard/settings?tab=billing&payment=cancelled`,
        metadata: {
          user_id: userId,
          plan,
          coupon_id: couponId ?? "",
          display_name: displayName,
          billing_cycle: billingCycle,
        },
        allow_promotion_codes: false,
      });

      const r: CreateOrderResult & { sessionId?: string } = {
        provider: "stripe",
        orderId: session.id,   // use session ID — subscription ID comes via webhook
        amount,
        currency,
        country: "INTL",
        checkoutUrl: session.url ?? undefined,
      };
      r.sessionId = session.id;
      return r;
    }

  async verifyRazorpayPayment(
    razorpayOrderId: string,
    razorpayPaymentId: string,
    razorpaySignature: string
  ): Promise<boolean> {
    const crypto = await import("crypto");
    const expectedSignature = crypto
      .createHmac("sha256", config.razorpay.keySecret)
      .update(`${razorpayOrderId}|${razorpayPaymentId}`)
      .digest("hex");

    return expectedSignature === razorpaySignature;
  }

  async handleRazorpaySuccess(
    userId: string,
    razorpayOrderId: string,
    razorpayPaymentId: string,
    razorpaySignature: string
  ): Promise<void> {
    const valid = await this.verifyRazorpayPayment(razorpayOrderId, razorpayPaymentId, razorpaySignature);
    if (!valid) throw new AppError("Payment signature verification failed", 400, "INVALID_SIGNATURE");

    // Fetch the order using the subscription ID — that is what provider_order_id was stored with
    const { data: order } = await supabaseAdmin
      .from("payment_orders")
      .select("*")
      .eq("provider_order_id", razorpayOrderId)
      .eq("user_id", userId)
      .single();

    if (!order) throw new AppError("Order not found", 404);
    if (order.status === "paid") return; 

    await supabaseAdmin
      .from("payment_orders")
      .update({ provider_payment_id: razorpayPaymentId })
      .eq("id", order.id);

    const billingCycle = order.metadata?.billing_cycle ?? "monthly";
    await this.activatePlan(userId, order.plan, order.amount, "INR", "razorpay", razorpayOrderId, order.coupon_id, billingCycle);
  }

  async activatePlan(
    userId: string,
    plan: string,
    amount: number,
    currency: string,
    provider: PaymentProvider,
    providerId: string,
    couponId?: string | null,
    billingCycle: "monthly" | "annual" = "monthly"
  ): Promise<void> {
    const { data: existingInvoice } = await supabaseAdmin
      .from("invoices")
      .select("id")
      .eq("provider_payment_id", providerId)
      .eq("user_id", userId)
      .maybeSingle();

    if (existingInvoice) {
      logger.info({ userId, providerId }, "activatePlan: already processed — skipping (idempotent)");
      return;
    }

    const now = new Date();
    const renewsAt = billingCycle === "annual"
      ? new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000)
      : new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    // Fetch current plan for subscription event
    const { data: currentProfile } = await supabaseAdmin
      .from("profiles")
      .select("plan")
      .eq("id", userId)
      .single();

    // Activate plan
    await supabaseAdmin
      .from("profiles")
      .update({
        plan,
        plan_activated_at: now.toISOString(),
        plan_renews_at: renewsAt.toISOString(),
        has_chosen_plan: true,
        subscription_status: "active",
        billing_cycle: billingCycle,
      })
      .eq("id", userId);
    
    // Evict cached profile — plan and subscription_status just changed
    await invalidateProfileCache(userId);

    // Create invoice
    const { data: invoice } = await supabaseAdmin
      .from("invoices")
      .insert({
        user_id: userId,
        plan,
        amount,
        currency,
        status: "paid",
        provider,
        provider_payment_id: providerId,
        period_start: now.toISOString(),
        period_end: renewsAt.toISOString(),
      })
      .select()
      .single();

    // Update order status
    await supabaseAdmin
      .from("payment_orders")
      .update({ status: "paid" })
      .eq("provider_order_id", providerId)
      .eq("user_id", userId);

    // Record subscription event
    await supabaseAdmin.from("subscription_events").insert({
      user_id: userId,
      event_type: currentProfile?.plan === "free" ? "created" : "upgraded",
      from_plan: currentProfile?.plan,
      to_plan: plan,
      amount,
      currency,
      invoice_id: invoice?.id,
    });

    // Apply coupon redemption
    if (couponId) {
      // Look up the actual discount from the payment order — avoids passing it
      // through every call site while still recording the real value.
      const { data: paidOrder } = await supabaseAdmin
        .from("payment_orders")
        .select("discount_amount")
        .eq("coupon_id", couponId)
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(1)
        .single();

      await supabaseAdmin.from("coupon_redemptions").insert({
        coupon_id: couponId,
        user_id: userId,
        invoice_id: invoice?.id,
        discount_amount: paidOrder?.discount_amount ?? 0,
        currency,
      });
      // Increment redemption count
      await supabaseAdmin.rpc("increment_coupon_count", { p_coupon_id: couponId }).then(null, () => null);
    }

    // Process referral reward if user was referred
    await this.processReferralReward(userId, amount, currency as "INR" | "USD");

    // Cancel pending abandoned checkout reminders
    await supabaseAdmin
      .from("payment_reminders")
      .update({ status: "cancelled" })
      .eq("user_id", userId)
      .in("type", ["abandoned_checkout", "payment_failed"])
      .eq("status", "pending");

    logger.info({ userId, plan, provider }, "Plan activated");
  }

  async pauseSubscription(userId: string, reason?: string): Promise<void> {
      const { data: profile } = await supabaseAdmin
        .from("profiles")
        .select("razorpay_subscription_id, stripe_subscription_id")
        .eq("id", userId)
        .single();

      // ── Razorpay: pause via API ───────────────────────────────────────────────
      if ((profile as any)?.razorpay_subscription_id) {
        try {
          const rz = getRazorpay();
          await (rz as any).subscriptions.pause(
            (profile as any).razorpay_subscription_id,
            { pause_at: "now" }
          );
          logger.info({ userId }, "Razorpay subscription paused");
        } catch (err) {
          logger.error({ err, userId }, "Failed to pause Razorpay subscription");
        }
      }

      // ── Stripe: no native pause — just update DB status ──────────────────────
      // Stripe subscriptions keep billing even when "paused" in our DB.
      // Days still count, expiry still happens via scheduler. This is correct
      // per your business logic (pause = days still count).

      await supabaseAdmin
        .from("profiles")
        .update({ subscription_status: "paused", subscription_paused_at: new Date().toISOString() })
        .eq("id", userId);

      
      await invalidateProfileCache(userId);

      await supabaseAdmin.from("subscription_events").insert({
        user_id: userId,
        event_type: "paused",
        reason,
        initiated_by: "user",
      });
    }

  async resumeSubscription(userId: string): Promise<void> {
    await supabaseAdmin
      .from("profiles")
      .update({ subscription_status: "active", subscription_paused_at: null })
      .eq("id", userId);

    await invalidateProfileCache(userId);

    await supabaseAdmin.from("subscription_events").insert({
      user_id: userId,
      event_type: "resumed",
      initiated_by: "user",
    });
  }

  async cancelSubscription(userId: string, reason?: string): Promise<void> {
      const { data: profile } = await supabaseAdmin
        .from("profiles")
        .select("razorpay_subscription_id, stripe_subscription_id")
        .eq("id", userId)
        .single();

      // ── Stripe: cancel at period end ─────────────────────────────────────────
      // cancel_at_period_end = true means user keeps access until paid period ends
      if ((profile as any)?.stripe_subscription_id) {
        try {
          const stripe = getStripe();
          await stripe.subscriptions.update(
            (profile as any).stripe_subscription_id,
            { cancel_at_period_end: true }
          );
          logger.info({ userId }, "Stripe subscription set to cancel at period end");
        } catch (err) {
          logger.error({ err, userId }, "Failed to cancel Stripe subscription");
        }
      }

      // ── Razorpay: cancel at cycle end ─────────────────────────────────────────
      if ((profile as any)?.razorpay_subscription_id) {
        try {
          const rz = getRazorpay();
          await (rz as any).subscriptions.cancel(
            (profile as any).razorpay_subscription_id,
            { cancel_at_cycle_end: 1 }
          );
          logger.info({ userId }, "Razorpay subscription set to cancel at cycle end");
        } catch (err) {
          logger.error({ err, userId }, "Failed to cancel Razorpay subscription");
        }
      }

      await supabaseAdmin
        .from("profiles")
        .update({
          subscription_status: "cancelled",
          subscription_cancelled_at: new Date().toISOString(),
        })
        .eq("id", userId);
      
      await invalidateProfileCache(userId);

      await supabaseAdmin.from("subscription_events").insert({
        user_id: userId,
        event_type: "cancelled",
        reason,
        initiated_by: "user",
      });
  }

  private async processReferralReward(userId: string, planAmount: number, currency: "INR" | "USD"): Promise<void> {
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("referred_by, referral_code")
      .eq("id", userId)
      .single();

    if (!profile?.referred_by) return;

    // Only reward on first purchase — status must be pending
    const { data: referral } = await supabaseAdmin
      .from("referrals")
      .select("*")
      .eq("referrer_id", profile.referred_by)
      .eq("referred_id", userId)
      .eq("status", "pending")
      .single();

    if (!referral) return;

    // Calculate coins: floor(plan_price_in_main_unit / 2)
    // India: planAmount is in paise → convert to rupees first
    // International: planAmount is in cents → convert to dollars first
    const planAmountInMainUnit = currency === "INR"
      ? Math.floor(planAmount / 100)   // paise → rupees
      : Math.floor(planAmount / 100);  // cents → dollars

    const coinsToGrant = Math.floor(planAmountInMainUnit / 2);

    if (coinsToGrant <= 0) return;

    // Expiry: 2 months from now
    const expiresAt = new Date();
    expiresAt.setMonth(expiresAt.getMonth() + 2);

    // Grant coins to referrer's wallet
    await supabaseAdmin.from("referral_wallet").insert({
      user_id: profile.referred_by,
      referral_id: referral.id,
      coins: coinsToGrant,
      coins_remaining: coinsToGrant,
      currency,
      earned_at: new Date().toISOString(),
      expires_at: expiresAt.toISOString(),
      status: "active",
    });

    // Mark referral as rewarded
    await supabaseAdmin
      .from("referrals")
      .update({
        status: "rewarded",
        conversions: referral.conversions + 1,
        converted_at: new Date().toISOString(),
        rewarded_at: new Date().toISOString(),
      })
      .eq("id", referral.id);

    await supabaseAdmin.from("referral_events").insert({
      referral_id: referral.id,
      event_type: "reward_issued",
      metadata: {
        referred_user_id: userId,
        coins_granted: coinsToGrant,
        currency,
        plan_amount: planAmount,
      },
    });

    logger.info({ referrerId: profile.referred_by, referredId: userId, coinsToGrant, currency }, "Referral wallet coins granted");
  }

  private async scheduleAbandonedCheckoutReminder(
    userId: string,
    orderId: string,
    plan: string,
    provider: PaymentProvider
  ): Promise<void> {
    const intervals = [
      { hours: 1,    attempt: 1 },
      { hours: 24,   attempt: 2 },
      { hours: 72,   attempt: 3 },
      { hours: 168,  attempt: 4 },
    ];

    const reminders = intervals.map(({ hours, attempt }) => ({
      user_id: userId,
      type: "abandoned_checkout" as const,
      payment_order_id: orderId || null,
      channel: "both" as const,
      scheduled_at: new Date(Date.now() + hours * 3600 * 1000).toISOString(),
      status: "pending" as const,
      attempt_number: attempt,
      metadata: { plan, provider },
    }));

    try {
      await supabaseAdmin.from("payment_reminders").insert(reminders);
    } catch (err: any) {
      logger.error({ err }, "Failed to schedule abandoned checkout reminders");
    }
  }
}

export const paymentService = new PaymentService();
