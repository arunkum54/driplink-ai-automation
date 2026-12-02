import geoip from "geoip-lite";
import { Request } from "express";
import { logger } from "../../config/logger";

export type PaymentProvider = "razorpay" | "stripe";

/**
 * Determines the correct payment gateway based on billing country.
 * India → Razorpay (UPI, Cards, Net Banking, Wallets)
 * All other countries → Stripe (international cards, bank transfers)
 */
export function getPaymentProvider(country: string): PaymentProvider {
  return country === "IN" ? "razorpay" : "stripe";
}

/**
 * Detect customer country from request IP using MaxMind GeoLite2.
 * Falls back to 'IN' if detection fails (conservative — keeps Razorpay for unknown IPs).
 */
export function detectCountryFromIp(req: Request): string {
  const ip =
    (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ||
    req.headers["x-real-ip"] as string ||
    req.socket?.remoteAddress ||
    "";

  // Skip for localhost
  if (!ip || ip === "::1" || ip === "127.0.0.1" || ip.startsWith("192.168.")) {
    return "IN"; // Default to India for local dev
  }

  try {
    const geo = geoip.lookup(ip);
    const country = geo?.country ?? "IN";
    logger.debug({ ip, country }, "GeoIP country detected");
    return country;
  } catch (err) {
    logger.warn({ err, ip }, "GeoIP lookup failed — defaulting to IN");
    return "IN";
  }
}

/**
 * Combine GeoIP detection with user preference.
 * User-provided billing country takes precedence over GeoIP.
 */
export function resolvePaymentCountry(
  req: Request,
  userBillingCountry?: string | null
): { country: string; provider: PaymentProvider; source: "user" | "geoip" } {
  if (userBillingCountry) {
    return {
      country: userBillingCountry,
      provider: getPaymentProvider(userBillingCountry),
      source: "user",
    };
  }

  const country = detectCountryFromIp(req);
  return {
    country,
    provider: getPaymentProvider(country),
    source: "geoip",
  };
}

/** Currency for a given country */
export function getCurrencyForCountry(country: string): "INR" | "USD" {
  return country === "IN" ? "INR" : "USD";
}

/** Plan price in smallest currency unit (paise for INR, cents for USD) */
export const PLAN_PRICES: Record<string, { INR: number; USD: number }> = {
  free:        { INR: 0,      USD: 0 },
  link_pro:    { INR: 19900,  USD: 700 },    // ₹199  / $7
  dm_starter:  { INR: 39900,  USD: 1200 },   // ₹399  / $12
  creator:     { INR: 59900,  USD: 1900 },   // ₹599  / $19  ← was ₹799/$18
  creator_pro: { INR: 99900,  USD: 3500 },   // ₹999  / $35  ← was ₹1499/$29
  agency:      { INR: 249900, USD: 7900 },   // ₹2499 / $79  ← was ₹2999/$59
};

/** Human-readable plan names — used in Stripe/Razorpay plan creation */
export const PLAN_NAMES: Record<string, string> = {
  link_pro:    "DripLink Link Pro",
  dm_starter:  "DripLink DM Starter",
  creator:     "DripLink Creator",
  creator_pro: "DripLink Creator Pro",
  agency:      "DripLink Agency",
};


/** Returns price in smallest currency unit (paise for INR, cents for USD).
 *  Annual billing = 10× monthly (2 months free). */
export function getPlanPrice(
  plan: string,
  currency: "INR" | "USD",
  billingCycle: "monthly" | "annual" = "monthly"
): number {
  const monthly = PLAN_PRICES[plan]?.[currency] ?? 0;
  return billingCycle === "annual" ? monthly * 10 : monthly;
}

/** Razorpay plan cache key — unique per plan + billing cycle + currency */
export function razorpayPlanCacheKey(
  plan: string,
  billingCycle: "monthly" | "annual"
): string {
  return `${plan}_${billingCycle}_INR`;
}