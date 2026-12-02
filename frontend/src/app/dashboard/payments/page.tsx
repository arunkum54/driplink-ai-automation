"use client";
import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import {
  CreditCard, CheckCircle, Sparkles, Globe, ChevronDown,
  Shield, Zap, AlertCircle, Loader2, Tag, X, Coins,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api";
import { PLAN_LIMITS } from "@/lib/plans";
import type { Plan } from "@/types";
import { useAppStore } from "@/lib/store";

const PLAN_NAMES: Record<Plan, string> = {
  free: "Free", link_pro: "Link Pro", dm_starter: "DM Starter",
  creator: "Creator", creator_pro: "Creator Pro", agency: "Agency",
};

declare global {
  interface Window { Razorpay: any; }
}

function CheckoutContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const planParam = (searchParams.get("plan") ?? "creator_pro") as Plan;
  const billingParam = (searchParams.get("billing") ?? "monthly") as "monthly" | "annual";

  const [plan] = useState<Plan>(planParam);
  const [billingCycle] = useState<"monthly" | "annual">(billingParam);
  const limits = PLAN_LIMITS[plan];

  // Annual = 10x monthly (2 months free)
  const baseINR = limits.priceINR;
  const baseUSD = limits.priceUSD;
  const priceINR = billingCycle === "annual" ? Math.round(baseINR * 10) : baseINR;
  const priceUSD = billingCycle === "annual" ? Math.round(baseUSD * 10) : baseUSD;
  const monthlyINR = baseINR;
  const monthlyUSD = baseUSD;

  const [provider, setProvider] = useState<"razorpay" | "stripe" | null>(null);
  const [country, setCountry] = useState<string>("IN");
  const [detecting, setDetecting] = useState(true);

  const [couponCode, setCouponCode] = useState("");
  const [couponApplied, setCouponApplied] = useState<{ discount: number; type: string; description: string } | null>(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [availableCoupons, setAvailableCoupons] = useState<{ code: string; type: string; description: string; discount_value: number; expires_at: string | null }[]>([]);

  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  // Referral wallet
  const [walletCoins, setWalletCoins] = useState(0);
  const [walletValue, setWalletValue] = useState("0");
  const [coinsToUse, setCoinsToUse] = useState(0);
  const [walletApplied, setWalletApplied] = useState(false);

  const displayPrice = country === "IN" ? `₹${priceINR}` : `$${priceUSD}`;
  const billingLabel = billingCycle === "annual" ? "year" : "month";
  const perMonthINR = monthlyINR;
  const perMonthUSD = monthlyUSD;
  const discountAmt = couponApplied
    ? Math.round(couponApplied.discount / 100 * 100) / 100
    : 0;
  // Referral wallet discount: 2 coins = ₹1 or $1
  const walletDiscount = walletApplied ? Math.floor(coinsToUse / 2) : 0;
  const basePrice = country === "IN" ? priceINR : priceUSD;
  const minCharge = 1; // always charge minimum ₹1 or $1
  const afterCoupon = Math.max(minCharge, Math.round((basePrice - discountAmt) * 100) / 100);
  // wallet discount can only reduce what's left after coupon, minimum ₹1/$1
  const actualWalletDiscount = Math.min(walletDiscount, afterCoupon - minCharge);
  const finalPrice = Math.max(minCharge, Math.round((afterCoupon - actualWalletDiscount) * 100) / 100);

  useEffect(() => {
    api.detectProvider().then(({ data }) => {
      if (data) { setProvider(data.provider); setCountry(data.country); }
      setDetecting(false);
    });
    api.availableCoupons().then(({ data }) => {
      if (Array.isArray(data) && data.length > 0) setAvailableCoupons(data);
    });
    api.referralWallet().then(({ data }) => {
      if (data) {
        const coins = country === "IN" ? data.inr_coins : data.usd_coins;
        const value = country === "IN" ? data.inr_value : data.usd_value;
        setWalletCoins(coins);
        setWalletValue(value);
      }
    });
  }, []);
  

  const handleQuickApply = async (code: string) => {
    setCouponCode(code);
    setCouponLoading(true);
    setCouponError(null);
    const amountSmallest = country === "IN" ? priceINR * 100 : priceUSD * 100;
    const { data } = await api.validateCoupon({ code, plan, amount: amountSmallest, country });
    setCouponLoading(false);
    if (!data?.valid) { setCouponError(data?.error ?? "Invalid coupon"); return; }
    setCouponApplied({ discount: data.discount_amount, type: data.coupon_type, description: data.description ?? "" });
  };

  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) return;
    setCouponLoading(true);
    setCouponError(null);
    const amountSmallest = country === "IN" ? priceINR * 100 : priceUSD * 100;
    const { data } = await api.validateCoupon({ code: couponCode, plan, amount: amountSmallest, country });
    setCouponLoading(false);
    if (!data?.valid) { setCouponError(data?.error ?? "Invalid coupon"); return; }
    setCouponApplied({ discount: data.discount_amount, type: data.coupon_type, description: data.description ?? "" });
  };

  const handleRemoveCoupon = () => {
    setCouponApplied(null);
    setCouponCode("");
    setCouponError(null);
  };

  const handleCheckout = async () => {
    setProcessing(true);
    setError(null);

    const { data: order, error: orderErr } = await api.createOrder({
      plan,
      coupon_code: couponApplied ? couponCode : undefined,
      billing_country: country,
      billing_cycle: billingCycle,
      referral_coins_to_use: walletApplied ? coinsToUse : 0,
    });

    if (orderErr || !order) {
      setError(orderErr ?? "Could not create order. Please try again.");
      setProcessing(false);
      return;
    }

  if (order.provider === "razorpay") {
      // Load Razorpay SDK
      if (!window.Razorpay) {
        const script = document.createElement("script");
        script.src = "https://checkout.razorpay.com/v1/checkout.js";
        document.head.appendChild(script);
        await new Promise((resolve) => { script.onload = resolve; });
      }

      // ✅ Backend now creates a Razorpay Subscription (not an Order).
      // Subscription checkout uses `subscription_id` instead of `order_id`.
      // First charge is handled by the webhook (subscription.charged).
      // We poll /profile/usage after the modal closes to confirm activation.
      const rzp = new window.Razorpay({
        key: order.razorpayKeyId,
        subscription_id: order.orderId,   // ✅ was order_id — now subscription_id
        amount: order.amount,
        currency: "INR",
        name: "DripLink",
        description: `${PLAN_NAMES[plan]} Plan — ${billingCycle === "annual" ? "Annual" : "Monthly"}`,
        image: "/logo.png",
        theme: { color: "#7C5CFC" },
        handler: async (_response: any) => {
          // ✅ For subscriptions, Razorpay webhook (subscription.charged) activates
          // the plan server-side. We poll usage for up to 8 seconds to confirm,
          // then redirect — webhook is near-instant in practice.
          let activated = false;
          for (let i = 0; i < 8; i++) {
            await new Promise((r) => setTimeout(r, 1000));
            const { data: usage } = await api.usage();
            if (usage?.plan && usage.plan !== "free") {
              useAppStore.getState().setPlan(usage.plan);
              activated = true;
              break;
            }
          }
          if (!activated) {
            // Webhook may be slightly delayed — still show success and
            // let the dashboard refresh naturally
            setError(null);
          }
          setSuccess(true);
          setTimeout(() => router.push("/dashboard?payment=success"), 2000);
        },
        modal: {
          ondismiss: () => setProcessing(false),
        },
      });
      rzp.open();
    } else {
      // Stripe — redirect to hosted checkout
      if (order.checkoutUrl) {
        window.location.href = order.checkoutUrl;
      } else {
        setError("Stripe checkout URL not returned. Please try again.");
        setProcessing(false);
      }
    }
  };

  if (success) {
    return (
      <div className="min-h-screen bg-[var(--background)] flex items-center justify-center p-4">
        <div className="text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-[var(--green-dim)] flex items-center justify-center mx-auto">
            <CheckCircle size={32} className="text-[var(--green)]" />
          </div>
          <h1 className="text-[22px] font-bold text-[var(--text-primary)]">Payment Successful!</h1>
          <p className="text-[14px] text-[var(--text-muted)]">
            Your {PLAN_NAMES[plan]} plan is now active.
          </p>
          <p className="text-[12px] text-[var(--text-muted)]">Redirecting to dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--background)] flex flex-col">
      {/* Header */}
      <header className="border-b border-[var(--border)] px-4 py-3 flex items-center gap-2.5">
        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[var(--accent)] to-[var(--pink)] flex items-center justify-center">
          <Sparkles size={14} className="text-white" />
        </div>
        <span className="text-[16px] font-bold text-[var(--text-primary)]">DripLink</span>
        <Badge variant="info" className="ml-auto">Secure Checkout</Badge>
      </header>

      <div className="flex-1 flex items-start justify-center p-4 py-8">
        <div className="w-full max-w-md space-y-4">

          {/* Plan summary */}
          <Card className="p-5">
            <div className="flex items-start justify-between mb-4">
              <div>
                <p className="text-[12px] text-[var(--text-muted)] uppercase tracking-wide mb-1">You're upgrading to</p>
                <h2 className="text-[22px] font-bold text-[var(--text-primary)]">{PLAN_NAMES[plan]}</h2>
                <p className="text-[13px] text-[var(--text-muted)]">
                  {billingCycle === "annual" ? "Billed annually · 2 months free" : "Billed monthly"} · Cancel anytime
                </p>
              </div>
              <div className="text-right">
                <p className="text-[26px] font-bold text-[var(--text-primary)]">{displayPrice}</p>
                <p className="text-[12px] text-[var(--text-muted)]">/{billingLabel}</p>
                {billingCycle === "annual" && baseINR > 0 && (
                  <p className="text-[11px] text-[var(--green)] mt-0.5">
                    {country === "IN" ? `₹${perMonthINR}` : `$${perMonthUSD}`}/mo · save 2 months
                  </p>
                )}
              </div>
            </div>

            {/* Key features */}
            <div className="space-y-2">
              {[
                limits.maxDmsPerMonth !== 0 && `${limits.maxDmsPerMonth === "unlimited" ? "Unlimited" : limits.maxDmsPerMonth.toLocaleString()} DMs/month`,
                limits.maxTriggers !== 0 && `${limits.maxTriggers === "unlimited" ? "Unlimited" : limits.maxTriggers} keyword triggers`,
                limits.hasAiConcierge && "AI DM Concierge",
                limits.hasLeadCapture && "Lead capture",
                limits.hasAnalytics && "Advanced analytics",
              ].filter(Boolean).slice(0, 4).map((f, i) => (
                <div key={i} className="flex items-center gap-2">
                  <CheckCircle size={13} className="text-[var(--green)] flex-shrink-0" />
                  <span className="text-[12px] text-[var(--text-secondary)]">{f as string}</span>
                </div>
              ))}
            </div>
          </Card>

          {/* Payment method */}
          <Card className="p-4">
            <div className="flex items-center gap-2 mb-3">
              <Globe size={14} className="text-[var(--text-muted)]" />
              <p className="text-[12px] font-medium text-[var(--text-secondary)]">Payment method</p>
              {detecting && <Loader2 size={12} className="animate-spin text-[var(--text-muted)]" />}
            </div>

            {!detecting && (
              <div className={cn(
                "flex items-center gap-3 p-3 rounded-[var(--radius-sm)] border",
                provider === "razorpay" ? "border-[var(--accent)]30 bg-[var(--accent-dim)]" : "border-[var(--border)] bg-[var(--surface-2)]"
              )}>
                <div className="w-8 h-8 rounded-[6px] bg-[var(--surface)] flex items-center justify-center">
                  <CreditCard size={16} className="text-[var(--text-muted)]" />
                </div>
                <div>
                  <p className="text-[13px] font-semibold text-[var(--text-primary)]">
                    {provider === "razorpay" ? "Razorpay — UPI, Cards, Net Banking" : "Stripe — International Cards"}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {country === "IN" ? "🇮🇳 India · INR pricing" : `🌍 ${country} · USD pricing`}
                  </p>
                </div>
                <Badge variant={provider === "razorpay" ? "info" : "default"} className="ml-auto text-[10px]">
                  {provider === "razorpay" ? "Domestic" : "International"}
                </Badge>
              </div>
            )}
          </Card>

          {/* Coupon */}
          <Card className="p-4">
            <p className="text-[12px] font-medium text-[var(--text-secondary)] mb-3 flex items-center gap-1.5">
              <Tag size={13} /> Discounts & Offers
            </p>
            {/* Referral Wallet */}
            {walletCoins > 0 && (
              <div className="mb-4 p-4 bg-[var(--surface-2)] border border-[var(--border)] rounded-[var(--radius)]">
                <div className="flex items-center gap-2 mb-3">
                  <Coins size={15} className="text-[var(--accent)]" />
                  <p className="text-[13px] font-semibold text-[var(--text-primary)]">
                    Referral Wallet
                  </p>
                  <span className="text-[12px] text-[var(--text-muted)]">
                    — {walletCoins} coins = {country === "IN" ? `₹${walletValue}` : `$${walletValue}`} available
                  </span>
                </div>

                {!walletApplied ? (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={2}
                        max={walletCoins}
                        value={coinsToUse || ""}
                        onChange={(e) => {
                          const val = Math.min(walletCoins, Math.max(0, parseInt(e.target.value) || 0));
                          setCoinsToUse(val); // allow free typing
                        }}
                        onBlur={(e) => {
                          // only round to even when user finishes typing
                          const val = Math.min(walletCoins, Math.max(0, parseInt(e.target.value) || 0));
                          setCoinsToUse(val % 2 === 0 ? val : val - 1);
                        }}
                        placeholder={`Max ${walletCoins} coins`}
                        className="flex-1 bg-[var(--surface)] border border-[var(--border)] rounded-lg px-3 py-2 text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                      />
                      <Button
                        size="sm"
                        onClick={() => {
                          if (coinsToUse >= 2) setWalletApplied(true);
                        }}
                        disabled={coinsToUse < 2}
                      >
                        Apply
                      </Button>
                    </div>
                    <div className="flex gap-2">
                      {[Math.min(walletCoins, 50), Math.min(walletCoins, 100), walletCoins].filter((v, i, a) => a.indexOf(v) === i && v >= 2).map((n) => (
                        <button
                          key={n}
                          onClick={() => setCoinsToUse(n % 2 === 0 ? n : n - 1)}
                          className={cn(
                            "px-3 py-1 rounded-lg text-[12px] border transition-colors",
                            coinsToUse === n
                              ? "bg-[var(--accent)] text-white border-[var(--accent)]"
                              : "border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--accent)]"
                          )}
                        >
                          {n} coins = {country === "IN" ? `₹${Math.floor(n / 2)}` : `$${Math.floor(n / 2)}`} off
                        </button>
                      ))}
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)]">2 coins = {country === "IN" ? "₹1" : "$1"} discount · Must be even number</p>
                  </div>
                ) : (
                  <div className="flex items-center justify-between bg-[var(--accent-dim)] rounded-lg px-3 py-2">
                    <div className="flex items-center gap-2">
                      <CheckCircle size={14} className="text-[var(--accent)]" />
                        <span className="text-[13px] text-[var(--accent-hover)] font-medium">
                          {coinsToUse} coins applied — {country === "IN" ? `₹${actualWalletDiscount}` : `$${actualWalletDiscount}`} off
                        </span>
                    </div>
                    <button
                      onClick={() => { setWalletApplied(false); setCoinsToUse(0); }}
                      className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}
              </div>
            )}

            {couponApplied ? (
              <div className="flex items-center gap-2 p-3 bg-[var(--green-dim)] border border-[var(--green)]40 rounded-[var(--radius-sm)]">
                <CheckCircle size={16} className="text-[var(--green)] flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-bold text-[var(--green)]">
                    {couponCode.toUpperCase()} applied!
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                    {couponApplied.description || "Discount will be reflected in the total below"}
                  </p>
                </div>
                <button onClick={handleRemoveCoupon} className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors flex-shrink-0">
                  <X size={14} />
                </button>
              </div>
            ) : (
              <>
                {/* Available public coupons */}
                {availableCoupons.length > 0 && (
                  <div className="mb-4 space-y-2">
                    <p className="text-[11px] text-[var(--text-muted)] uppercase tracking-wide font-medium">Available offers</p>
                    {availableCoupons.map((c) => {
                      const isPercent = c.type === "percentage";
                      const isFreeMonth = c.type === "free_month";
                      const savingLabel = isFreeMonth
                        ? "1 month free"
                        : isPercent
                        ? `${c.discount_value}% off`
                        : country === "IN"
                        ? `₹${c.discount_value} off`
                        : `$${c.discount_value} off`;

                      const expiresSoon = c.expires_at
                        ? Math.ceil((new Date(c.expires_at).getTime() - Date.now()) / (1000 * 60 * 60 * 24)) <= 3
                        : false;
                      const daysLeft = c.expires_at
                        ? Math.ceil((new Date(c.expires_at).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
                        : null;

                      return (
                        <button
                          key={c.code}
                          onClick={() => handleQuickApply(c.code)}
                          disabled={couponLoading}
                          className="w-full flex items-center gap-3 p-3 rounded-[var(--radius-sm)] border border-dashed border-[var(--accent)]40 bg-[var(--accent-dim)] hover:border-[var(--accent)] hover:bg-[var(--accent-dim)] transition-all text-left group"
                        >
                          {/* Discount badge */}
                          <div className="w-12 h-12 rounded-[var(--radius-sm)] bg-gradient-to-br from-[var(--accent)] to-[var(--pink)] flex items-center justify-center flex-shrink-0 shadow-sm">
                            <span className="text-white font-bold text-[11px] text-center leading-tight px-1">
                              {isFreeMonth ? "FREE\nMO" : isPercent ? `${c.discount_value}%` : `${country === "IN" ? "₹" : "$"}${c.discount_value}`}
                            </span>
                          </div>

                          {/* Details */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-0.5">
                              <span className="text-[13px] font-bold text-[var(--accent)] font-mono tracking-wide">{c.code}</span>
                              {expiresSoon && (
                                <span className="text-[10px] font-semibold text-[var(--orange)] bg-[var(--orange-dim)] px-1.5 py-0.5 rounded-full">
                                  {daysLeft === 0 ? "Expires today!" : `${daysLeft}d left`}
                                </span>
                              )}
                            </div>
                            <p className="text-[12px] font-semibold text-[var(--text-primary)]">
                              Save {savingLabel}
                            </p>
                            {c.description && (
                              <p className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">{c.description}</p>
                            )}
                            {daysLeft !== null && !expiresSoon && (
                              <p className="text-[10px] text-[var(--text-muted)] mt-0.5">Expires in {daysLeft} days</p>
                            )}
                          </div>

                          {/* Apply CTA */}
                          <div className="flex-shrink-0">
                            <span className="text-[11px] font-semibold text-[var(--accent)] group-hover:underline">
                              {couponLoading ? "..." : "Apply →"}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Manual entry */}
                <p className="text-[11px] text-[var(--text-muted)] mb-2">
                  {availableCoupons.length > 0 ? "Or enter a code manually:" : "Enter your coupon code:"}
                </p>
                <div className="flex gap-2">
                  <Input
                    placeholder="e.g. SAVE20"
                    value={couponCode}
                    onChange={(e) => { setCouponCode(e.target.value.toUpperCase()); setCouponError(null); }}
                    error={couponError ?? undefined}
                    className="uppercase"
                  />
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={couponLoading}
                    onClick={handleApplyCoupon}
                    disabled={!couponCode.trim()}
                    className="flex-shrink-0"
                  >
                    Apply
                  </Button>
                </div>
              </>
            )}
          </Card>

          {/* Order summary */}
          <Card className="p-4">
            <p className="text-[12px] font-medium text-[var(--text-secondary)] mb-3">Order summary</p>
            <div className="space-y-2">
              <div className="flex justify-between text-[13px]">
                <span className="text-[var(--text-secondary)]">
                  {PLAN_NAMES[plan]} × {billingCycle === "annual" ? "12 months" : "1 month"}
                </span>
                <span className="text-[var(--text-primary)]">{displayPrice}</span>
              </div>
              {couponApplied && (
                <div className="flex justify-between text-[13px]">
                  <span className="text-[var(--green)]">Coupon discount</span>
                  <span className="text-[var(--green)]">
                    -{country === "IN" ? `₹${discountAmt}` : `$${discountAmt}`}
                  </span>
                </div>
              )}
              {walletApplied && (
                <div className="flex justify-between text-[13px]">
                  <span className="text-[var(--accent)]">Referral Wallet ({coinsToUse} coins)</span>
                  <span className="text-[var(--accent)]">
                    -{country === "IN" ? `₹${actualWalletDiscount}` : `$${actualWalletDiscount}`}
                  </span>
                </div>
              )}
              <div className="border-t border-[var(--border)] pt-2 flex justify-between text-[14px] font-bold">
                <span className="text-[var(--text-primary)]">Total</span>
                <span className="text-[var(--text-primary)]">
                  {country === "IN" ? `₹${finalPrice}` : `$${finalPrice}`}
                </span>
              </div>
            </div>
          </Card>

          {/* Error */}
          {error && (
            <div className="flex items-start gap-2.5 p-3 bg-[var(--orange-dim)] border border-[var(--orange)]30 rounded-[var(--radius-sm)]">
              <AlertCircle size={14} className="text-[var(--orange)] flex-shrink-0 mt-0.5" />
              <p className="text-[12px] text-[var(--orange)]">{error}</p>
            </div>
          )}

          {/* CTA */}
          <Button
            size="lg"
            fullWidth
            loading={processing || detecting}
            onClick={handleCheckout}
            disabled={detecting}
          >
            {detecting ? "Detecting payment method..." : `Pay ${country === "IN" ? `₹${finalPrice}` : `$${finalPrice}`} →`}
          </Button>

          {/* Trust badges */}
          <div className="flex items-center justify-center gap-4 text-[11px] text-[var(--text-muted)]">
            <span className="flex items-center gap-1"><Shield size={11} /> Secure payment</span>
            <span>·</span>
            <span>Cancel anytime</span>
            <span>·</span>
            <span>Instant activation</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PaymentsPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[var(--background)] flex items-center justify-center">
        <Loader2 size={24} className="animate-spin text-[var(--accent)]" />
      </div>
    }>
      <CheckoutContent />
    </Suspense>
  );
}
