/**
 * payments.service.webhook.ts
 * Stripe & Razorpay webhook handlers — separated for cleanliness.
 * Called from payments.routes.ts webhook endpoints.
 */

import { supabaseAdmin } from "../../config/supabase";
import { logger } from "../../config/logger";
import { AppError } from "../../common/utils/errors";
import { config } from "../../config/index";
import { paymentService, getStripe } from "./payments.service";

export async function handleStripeWebhook(rawBody: Buffer, signature: string): Promise<void> {
  const stripe = getStripe();

  let event: any;
  try {
    event = stripe.webhooks.constructEvent(
      rawBody,
      signature,
      config.stripe.webhookSecret
    );
  } catch (err) {
    logger.error({ err }, "Stripe webhook signature verification failed");
    throw new AppError("Invalid Stripe webhook signature", 400);
  }

  logger.info({ type: event.type }, "Stripe webhook received");

  switch (event.type) {

    // ── Recurring payment succeeded → renew plan ──────────────────────────
    case "invoice.paid": {
      const invoice = event.data.object;
      // Skip the first invoice — already handled by checkout session
      if (invoice.billing_reason === "subscription_create") break;

      const customerId = invoice.customer;
      const { data: profile } = await supabaseAdmin
        .from("profiles")
        .select("id, plan, billing_cycle")
        .eq("stripe_customer_id", customerId)
        .single();

      if (!profile) {
        logger.warn({ customerId }, "Stripe invoice.paid: no profile found");
        break;
      }

      const amount = invoice.amount_paid;
      const currency = invoice.currency.toUpperCase();
      const billingCycle = (profile as any).billing_cycle ?? "monthly";

      await paymentService.activatePlan(
        profile.id,
        profile.plan,
        amount,
        currency,
        "stripe",
        invoice.id,
        null,
        billingCycle
      );

      logger.info({ userId: profile.id, plan: profile.plan }, "Stripe auto-renewal activated");
      break;
    }

    // ── Subscription fully cancelled → downgrade to free ──────────────────
    case "customer.subscription.deleted": {
      const subscription = event.data.object;
      const customerId = subscription.customer;

      const { data: profile } = await supabaseAdmin
        .from("profiles")
        .select("id, plan")
        .eq("stripe_customer_id", customerId)
        .single();

      if (!profile) {
        logger.warn({ customerId }, "Stripe subscription.deleted: no profile found");
        break;
      }

      await supabaseAdmin
        .from("profiles")
        .update({
          plan: "free",
          subscription_status: "expired",
          stripe_subscription_id: null,
          subscription_expired_at: new Date().toISOString(),
        })
        .eq("id", profile.id);

      await supabaseAdmin.from("subscription_events").insert({
        user_id: profile.id,
        event_type: "downgraded",
        from_plan: profile.plan,
        to_plan: "free",
        initiated_by: "system",
        reason: "Stripe subscription cancelled",
      });

      logger.info({ userId: profile.id }, "Stripe subscription deleted — downgraded to free");
      break;
    }

    // ── Payment failed → log it (scheduler handles downgrade at expiry) ───
    case "invoice.payment_failed": {
      const invoice = event.data.object;
      const customerId = invoice.customer;

      const { data: profile } = await supabaseAdmin
        .from("profiles")
        .select("id, plan")
        .eq("stripe_customer_id", customerId)
        .single();

      if (profile) {
        logger.warn({ userId: profile.id }, "Stripe payment failed — scheduler will downgrade at expiry");
      }
      break;
    }

    // ── Checkout completed → store subscription ID ────────────────────────
    case "checkout.session.completed": {
      const session = event.data.object;

      // ── Subscription flow → store subscription ID
      if (session.mode === "subscription") {
        const userId = session.metadata?.user_id;
        const subscriptionId = session.subscription;
        if (!userId || !subscriptionId) break;

        await supabaseAdmin
          .from("profiles")
          .update({ stripe_subscription_id: subscriptionId })
          .eq("id", userId);

        logger.info({ userId, subscriptionId }, "Stripe subscription ID stored");
        break;
      }

      // ── One-time coin purchase flow
      if (session.mode === "payment") {
        const userId = session.metadata?.user_id;
        const product = session.metadata?.product; // "drip_iq" or "campaign"
        const coins = parseInt(session.metadata?.coins ?? "0", 10);
        const purchaseId = session.metadata?.purchase_id;

        if (!userId || !product || !coins || !purchaseId) {
          logger.warn({ metadata: session.metadata }, "Stripe coin payment: missing metadata");
          break;
        }

        // ── Idempotency check — Stripe can replay this event ──────────────────
        // Check BEFORE crediting. If status is already "paid", a previous
        // delivery of this exact webhook already credited the coins. Skip it.
        const { data: existingPurchase } = await supabaseAdmin
          .from("coin_purchases")
          .select("status")
          .eq("id", purchaseId)
          .single();

        if (!existingPurchase || existingPurchase.status === "paid") {
          logger.info({ purchaseId }, "Stripe coin webhook: already processed — skipping (idempotent)");
          break;
        }

        // Mark purchase as paid
        await supabaseAdmin
          .from("coin_purchases")
          .update({ status: "paid", provider_payment_id: session.payment_intent })
          .eq("id", purchaseId);

        // Credit coins via the correct RPC
        const rpcName = product === "drip_iq" ? "add_drip_iq_coins" : "add_campaign_coins";
        await supabaseAdmin.rpc(rpcName, {
          p_user_id: userId,
          p_amount: coins,
        });

        logger.info({ userId, product, coins }, "Stripe coin purchase credited");
        break;
      }

      break;
    }

    default:
      logger.debug({ type: event.type }, "Stripe webhook event ignored");
  }
}

export async function handleRazorpayWebhook(rawBody: Buffer, signature: string): Promise<void> {
  const crypto = await import("crypto");

  // Verify Razorpay webhook signature
  const expectedSig = crypto
    .createHmac("sha256", config.razorpay.webhookSecret)
    .update(rawBody)
    .digest("hex");

  if (expectedSig !== signature) {
    logger.error("Razorpay webhook signature verification failed");
    throw new AppError("Invalid Razorpay webhook signature", 400);
  }

  const event = JSON.parse(rawBody.toString());
  logger.info({ event: event.event }, "Razorpay webhook received");

  switch (event.event) {

    // ── One-time coin purchase succeeded ──────────────────────────────────
    case "payment.captured": {
      const payment = event.payload.payment?.entity;
      if (!payment) break;

      const notes = payment.notes ?? {};
      const product = notes.product as string | undefined;
      const userId = notes.user_id as string | undefined;
      const purchaseId = notes.purchase_id as string | undefined;
      const coins = parseInt(notes.coins ?? "0", 10);

      // Only handle coin purchases — subscription payments have no product note
      if (!product || !userId || !purchaseId || !coins) break;
      if (!["drip_iq", "campaign"].includes(product)) break;

      // Idempotency — skip if already credited
      const { data: existing } = await supabaseAdmin
        .from("coin_purchases")
        .select("status")
        .eq("id", purchaseId)
        .single();

      if (!existing || existing.status === "paid") break;

      await supabaseAdmin
        .from("coin_purchases")
        .update({ status: "paid", provider_payment_id: payment.id })
        .eq("id", purchaseId);

      const rpcName = product === "drip_iq" ? "add_drip_iq_coins" : "add_campaign_coins";
      await supabaseAdmin.rpc(rpcName, {
        p_user_id: userId,
        p_amount: coins,
      });

      logger.info({ userId, product, coins }, "Razorpay coin purchase credited via webhook");
      break;
    }

    // ── Recurring charge succeeded → renew plan ───────────────────────────
    case "subscription.charged": {
      const payment = event.payload.payment?.entity;
      const subscription = event.payload.subscription?.entity;
      if (!payment || !subscription) break;

      // Skip first charge — already handled by verify-razorpay endpoint
      if (subscription.paid_count <= 1) break;

      const { data: profile } = await supabaseAdmin
        .from("profiles")
        .select("id, plan, billing_cycle")
        .eq("razorpay_subscription_id", subscription.id)
        .single();

      if (!profile) {
        logger.warn({ subscriptionId: subscription.id }, "Razorpay charged: no profile found");
        break;
      }

      const billingCycle = (profile as any).billing_cycle ?? "monthly";

      await paymentService.activatePlan(
        profile.id,
        profile.plan,
        payment.amount,
        "INR",
        "razorpay",
        payment.id,
        null,
        billingCycle
      );

      logger.info({ userId: profile.id, plan: profile.plan }, "Razorpay auto-renewal activated");
      break;
    }

    // ── Subscription cancelled → downgrade at expiry (scheduler handles) ──
    case "subscription.cancelled": {
      const subscription = event.payload.subscription?.entity;
      if (!subscription) break;

      const { data: profile } = await supabaseAdmin
        .from("profiles")
        .select("id")
        .eq("razorpay_subscription_id", subscription.id)
        .single();

      if (profile) {
        await supabaseAdmin
          .from("profiles")
          .update({ subscription_status: "cancelled" })
          .eq("id", profile.id);

        logger.info({ userId: profile.id }, "Razorpay subscription cancelled");
      }
      break;
    }

    // ── Payment failed too many times → downgrade immediately ─────────────
    case "subscription.halted": {
      const subscription = event.payload.subscription?.entity;
      if (!subscription) break;

      const { data: profile } = await supabaseAdmin
        .from("profiles")
        .select("id, plan")
        .eq("razorpay_subscription_id", subscription.id)
        .single();

      if (profile) {
        await supabaseAdmin
          .from("profiles")
          .update({
            plan: "free",
            subscription_status: "expired",
            razorpay_subscription_id: null,
            subscription_expired_at: new Date().toISOString(),
          })
          .eq("id", profile.id);

        await supabaseAdmin.from("subscription_events").insert({
          user_id: profile.id,
          event_type: "downgraded",
          from_plan: profile.plan,
          to_plan: "free",
          initiated_by: "system",
          reason: "Razorpay subscription halted — payment failed",
        });

        logger.info({ userId: profile.id }, "Razorpay subscription halted — downgraded to free");
      }
      break;
    }

    default:
      logger.debug({ event: event.event }, "Razorpay webhook event ignored");
  }
}