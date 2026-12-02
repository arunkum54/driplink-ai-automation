"use client";
import React, { useState, useEffect } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import {
  Sparkles, CheckCircle, AlertCircle, Pause, XCircle, X, Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { UsageMeter } from "@/components/ui/UsageMeter";
import { mockPlans } from "@/lib/mock-data";
import { useAppStore } from "@/lib/store";
import { useAuthStore } from "@/lib/auth-store";
import { PLAN_LIMITS } from "@/lib/plans";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { Plan } from "@/types";

export function BillingSection() {
  const { plan, billingInterval } = useAppStore();
  const { profile } = useAuthStore();
  const limits = PLAN_LIMITS[plan];

  const searchParams = useSearchParams();
  const actionParam = searchParams.get("action");
  const paymentParam = searchParams.get("payment");
  const router = useRouter();

  // Billing cycle toggle — user picks before upgrading
  const [billingCycle, setBillingCycle] = useState<"monthly" | "annual">(billingInterval);


  // Data
  const [invoices, setInvoices] = useState<any[]>([]);
  const [invoicesLoading, setInvoicesLoading] = useState(true);
  const [usage, setUsage] = useState<any>(null);
  const [subscriptionStatus, setSubscriptionStatus] = useState<string>("active");

  // Country / currency — detected from backend (same route as payment page)
  const [country, setCountry] = useState<string | null>(null);
  const [countryLoading, setCountryLoading] = useState(true);

  // Subscription actions
  const [actionLoading, setActionLoading] = useState<"pause" | "cancel" | null>(null);
  const [actionDone, setActionDone] = useState<string | null>(null);

  // Banners
  const [paymentFailedBanner, setPaymentFailedBanner] = useState(actionParam === "retry");
  const [paymentSuccessBanner, setPaymentSuccessBanner] = useState(paymentParam === "success");

  useEffect(() => {
    // Detect country from backend — same endpoint the payment page uses
    api.detectProvider().then(({ data }) => {
      if (data?.country) setCountry(data.country);
      setCountryLoading(false);
    });

    // Load invoices and usage
    api.invoices().then(({ data }) => {
      if (data?.data) setInvoices(data.data.slice(0, 5));
      setInvoicesLoading(false);
    });
    api.usage().then(({ data }) => {
      if (data) setUsage(data);
    });

    if (profile) setSubscriptionStatus((profile as any).subscription_status ?? "active");
  }, [profile]);

  useEffect(() => {
    if (paymentParam === "success") {
      // Sync updated plan into store immediately
      api.usage().then(({ data }) => {
        if (data?.plan) useAppStore.getState().setPlan(data.plan);
      });
      window.history.replaceState({}, "", "/dashboard/settings?tab=billing");
    }
  }, [paymentParam]);

  // Display the correct currency based on detected country
  // Falls back to INR while detecting (safe default — primary market)
  const isIndia = country === null || country === "IN";
  const formatPrice = (priceINR: number, priceUSD: number): string => {
    if (priceINR === 0) return "Free";
    return isIndia ? `₹${priceINR}` : `$${priceUSD}`;
  };

  const handleUpgrade = (newPlan: Plan) => {
  const countryParam = country ? `&country=${country}` : "";
   window.location.href = `/dashboard/payments?plan=${newPlan}&billing=${billingCycle}${countryParam}`;
  };

  const refreshPlanFromServer = async () => {
    const { data: usage } = await api.usage();
    if (usage?.plan) {
      useAppStore.getState().setPlan(usage.plan);
    }
    if (usage?.subscription_status) {
      setSubscriptionStatus(usage.subscription_status);
    }
  };

  const handlePause = async () => {
    if (!confirm("Pause your subscription? You'll lose access at the end of the billing period.")) return;
    setActionLoading("pause");
    const { error } = await api.pauseSubscription("User requested pause");
    if (error) { setActionLoading(null); setActionDone(`Error: ${error}`); return; }
    setSubscriptionStatus("paused");
    await refreshPlanFromServer();
    setActionLoading(null);
    setActionDone("Subscription paused. Your access continues until the billing period ends.");
  };

  const handleResume = async () => {
    setActionLoading("pause");
    const { error } = await api.resumeSubscription();
    if (error) { setActionLoading(null); setActionDone(`Error: ${error}`); return; }
    setSubscriptionStatus("active");
    await refreshPlanFromServer(); 
    setActionLoading(null);
    setActionDone("Subscription resumed!");
  };

  const handleCancel = async () => {
    if (!confirm("Cancel subscription? You'll stay on the current plan until the end of the billing period, then downgrade to Free.")) return;
    setActionLoading("cancel");
    const { error } = await api.cancelSubscription("User requested cancellation");
    if (error) { setActionLoading(null); setActionDone(`Error: ${error}`); return; }
    setSubscriptionStatus("cancelled");
    await refreshPlanFromServer(); 
    setActionLoading(null);
    setActionDone("Subscription cancelled. Access continues until end of billing period.");
  };

  const currentPlan = mockPlans.find((p) => p.id === plan)!;
  const isPaid = limits.priceINR > 0;

  return (
    <div className="space-y-5">

      {/* Account source */}
      <div className="flex items-center gap-2.5 px-3.5 py-2.5 bg-[var(--accent-dim)] border border-[var(--accent)]30 rounded-[var(--radius-sm)]">
        <Sparkles size={14} className="text-[var(--accent)] flex-shrink-0" />
        <p className="text-[12px] text-[var(--accent-hover)]">
          {profile ? `Loaded from your account (${profile.email}).` : "Demo mode — Supabase not configured."}
        </p>
      </div>

      {/* Action feedback */}
      {actionDone && (
        <div className="flex items-center gap-2.5 p-3 bg-[var(--green-dim)] border border-[var(--green)]30 rounded-[var(--radius-sm)]">
          <CheckCircle size={14} className="text-[var(--green)]" />
          <p className="text-[12px] text-[var(--green)]">{actionDone}</p>
        </div>
      )}

      {/* Payment success banner */}
      {paymentSuccessBanner && (
        <div className="flex items-start gap-3 p-4 bg-[var(--green-dim)] border border-[var(--green)] rounded-[var(--radius)]">
          <CheckCircle size={18} className="text-[var(--green)] flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-[14px] font-semibold text-[var(--green)]">Plan activated successfully!</p>
            <p className="text-[12px] text-[var(--text-muted)] mt-0.5">Your new plan is live. All features are now unlocked.</p>
          </div>
          <button onClick={() => setPaymentSuccessBanner(false)} className="text-[var(--text-muted)] hover:text-[var(--text-primary)]">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Payment failed banner */}
      {paymentFailedBanner && (
        <div className="flex items-start gap-3 p-4 bg-[var(--orange-dim)] border border-[var(--orange)] rounded-[var(--radius)]">
          <AlertCircle size={18} className="text-[var(--orange)] flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-[14px] font-semibold text-[var(--orange)]">Payment failed</p>
            <p className="text-[12px] text-[var(--text-muted)] mt-0.5">
              Your payment could not be processed. Please retry or contact support.
            </p>
            <button
              onClick={() => handleUpgrade(plan)}
              className="mt-2 text-[12px] font-semibold text-[var(--orange)] underline underline-offset-2"
            >
              Retry payment →
            </button>
          </div>
          <button onClick={() => setPaymentFailedBanner(false)} className="text-[var(--text-muted)] hover:text-[var(--text-primary)]">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Current plan card */}
      <div className="p-4 bg-gradient-to-br from-[var(--accent-dim)] to-[var(--pink-dim)] border border-[var(--accent)]30 rounded-[var(--radius)]">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Sparkles size={16} className="text-[var(--accent)]" />
            <span className="text-[14px] font-semibold text-[var(--text-primary)]">{currentPlan.name}</span>
          </div>
          <Badge
            variant={subscriptionStatus === "active" ? "success" : subscriptionStatus === "paused" ? "warning" : "danger"}
            dot
          >
            {subscriptionStatus === "active" ? "Active" : subscriptionStatus === "paused" ? "Paused" : "Cancelled"}
          </Badge>
        </div>

        {/* Price — shows detected currency, skeleton while detecting */}
        {countryLoading ? (
          <Skeleton className="h-8 w-24 rounded-[var(--radius-sm)] mb-1" />
        ) : (
            <p className="text-[24px] font-bold text-[var(--text-primary)]">
            {isPaid && billingCycle === "annual"
                ? formatPrice(Math.round(limits.priceINR * 10), Math.round(limits.priceUSD * 10))
                : formatPrice(limits.priceINR, limits.priceUSD)}
            {isPaid && (
                <span className="text-[14px] font-normal text-[var(--text-muted)]">
                /{billingCycle === "annual" ? "year" : "month"}
                </span>
            )}
            </p>
        )}

        {/* Country indicator */}
        {!countryLoading && country && (
          <p className="text-[11px] text-[var(--text-muted)] mt-0.5 mb-3">
            {country === "IN" ? "🇮🇳 India · INR pricing · Razorpay" : `🌍 ${country} · USD pricing · Stripe`}
          </p>
        )}

        {/* Pause / Resume / Cancel */}
        {isPaid && (
          <div className="flex gap-2 mt-3 flex-wrap">
            {subscriptionStatus === "active" && (
              <Button size="sm" variant="ghost" icon={<Pause size={12} />} loading={actionLoading === "pause"} onClick={handlePause}>
                Pause
              </Button>
            )}
            {subscriptionStatus === "paused" && (
              <Button size="sm" variant="secondary" loading={actionLoading === "pause"} onClick={handleResume}>
                Resume
              </Button>
            )}
            {subscriptionStatus !== "cancelled" && (
              <Button size="sm" variant="danger" icon={<XCircle size={12} />} loading={actionLoading === "cancel"} onClick={handleCancel}>
                Cancel
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Usage meters */}
      <Card className="p-4">
        <p className="text-[13px] font-semibold text-[var(--text-primary)] mb-3">Plan limits</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <UsageMeter label="DMs / month" used={usage?.usage?.dms_sent ?? 0} limit={limits.maxDmsPerMonth === "unlimited" ? "unlimited" : limits.maxDmsPerMonth} />
          <UsageMeter label="Keyword triggers" used={usage?.usage?.active_triggers ?? 0} limit={limits.maxTriggers === "unlimited" ? "unlimited" : limits.maxTriggers} />
          <UsageMeter label="AI DM replies / month" used={usage?.usage?.ai_replies_sent ?? 0} limit={limits.maxAiRepliesPerMonth} />
          <UsageMeter label="Instagram accounts" used={usage?.usage?.ig_accounts ?? 1} limit={limits.maxIgAccounts} />
        </div>
      </Card>

      {/* All plans grid
          Mobile/tablet (default): 1 col stacked
          Desktop lg+: 2 col grid (matches the web sidebar layout) */}
        {/* All plans grid */}
        <div>
        <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
            <p className="text-[13px] font-semibold text-[var(--text-primary)]">All plans</p>

            {/* Annual / Monthly toggle */}
            <div className="inline-flex items-center gap-1 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-2)] p-1 shadow-sm">
            <button
                type="button"
                onClick={() => setBillingCycle("monthly")}
                className={cn(
                "px-3 py-1 rounded-[6px] text-[12px] font-medium transition-all",
                billingCycle === "monthly"
                    ? "bg-[var(--surface-3)] text-[var(--text-primary)] shadow-sm"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                )}
            >
                Monthly
            </button>
            <button
                type="button"
                onClick={() => setBillingCycle("annual")}
                className={cn(
                "px-3 py-1 rounded-[6px] text-[12px] font-medium transition-all flex items-center gap-1.5",
                billingCycle === "annual"
                    ? "bg-[var(--surface-3)] text-[var(--text-primary)] shadow-sm"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                )}
            >
                Annual
                <span className="text-[10px] text-[var(--green)] font-semibold">−2mo</span>
            </button>
            </div>
        </div>

        {/* Show skeleton cards while country is detecting so prices don't flash */}
        {countryLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[...Array(6)].map((_, i) => (
              <Skeleton key={i} className="h-28 rounded-[var(--radius)]" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {mockPlans.map((p) => {
              const isCurrent = p.id === plan && billingCycle === billingInterval;
              const planLimits = PLAN_LIMITS[p.id as Plan];
              const isDowngrade = planLimits.priceINR < limits.priceINR;

              return (
                <div
                  key={p.id}
                  className={cn(
                    "p-4 rounded-[var(--radius)] border transition-all",
                    isCurrent
                      ? "border-[var(--accent)] bg-[var(--accent-dim)]"
                      : "border-[var(--border)] bg-[var(--surface-2)] hover:border-[var(--text-muted)]"
                  )}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[13px] font-semibold text-[var(--text-primary)]">{p.name}</span>
                    {isCurrent
                      ? <Badge variant="info">Current</Badge>
                      : p.badge
                        ? <Badge variant={p.badge.variant === "secondary" ? "default" : p.badge.variant as any}>{p.badge.text}</Badge>
                        : null
                    }
                  </div>

                  {/* Price in correct currency */}
                    {/* Price in correct currency — reflects billing cycle */}
                    {(() => {
                    const monthlyINR = planLimits.priceINR;
                    const monthlyUSD = planLimits.priceUSD;
                    const annualINR = Math.round(monthlyINR * 10);
                    const annualUSD = Math.round(monthlyUSD * 10);
                    const shownINR = billingCycle === "annual" ? annualINR : monthlyINR;
                    const shownUSD = billingCycle === "annual" ? annualUSD : monthlyUSD;
                    return (
                        <>
                        <p className="text-[20px] font-bold text-[var(--text-primary)]">
                            {formatPrice(shownINR, shownUSD)}
                            {monthlyINR > 0 && (
                            <span className="text-[12px] font-normal text-[var(--text-muted)]">
                                /{billingCycle === "annual" ? "yr" : "mo"}
                            </span>
                            )}
                        </p>
                        {billingCycle === "annual" && monthlyINR > 0 && (
                            <p className="text-[10px] text-[var(--green)] mt-0.5">
                            {isIndia ? `₹${monthlyINR}` : `$${monthlyUSD}`}/mo · 2 months free
                            </p>
                        )}
                        </>
                    );
                    })()}

                  <p className="text-[11px] text-[var(--text-muted)] mt-1 mb-3">{p.description}</p>

                  {!isCurrent && (
                    <Button
                      size="sm"
                      variant={isDowngrade ? "ghost" : "secondary"}
                      fullWidth
                      onClick={() => handleUpgrade(p.id as Plan)}
                    >
                      {isDowngrade ? "Downgrade" : p.cta}
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Invoice history — only for paid plans */}
      {isPaid && (
        <div>
          <h4 className="text-[13px] font-medium text-[var(--text-secondary)] mb-2">Invoice history</h4>
          {invoicesLoading ? (
            <div className="space-y-2">
              {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-10 rounded-[var(--radius-sm)]" />)}
            </div>
          ) : invoices.length === 0 ? (
            <p className="text-[12px] text-[var(--text-muted)] py-2">No invoices yet.</p>
          ) : (
            invoices.map((inv) => (
              <div key={inv.id} className="flex items-center justify-between py-2.5 border-b border-[var(--border-subtle)]">
                <span className="text-[13px] text-[var(--text-secondary)]">
                  {new Date(inv.created_at).toLocaleDateString("en-IN", { month: "short", year: "numeric" })} · {inv.plan}
                </span>
                <div className="flex items-center gap-3">
                  {/* Invoice amount always uses the currency it was charged in — from DB */}
                  <span className="text-[13px] font-medium text-[var(--text-primary)]">
                    {inv.currency === "INR" ? `₹${inv.amount / 100}` : `$${(inv.amount / 100).toFixed(2)}`}
                  </span>
                  <Badge variant="success">Paid</Badge>
                </div>
              </div>
            ))
          )}
          {limits.hasGstTdsInvoicing && (
            <p className="text-[11px] text-[var(--text-muted)] mt-2 flex items-center gap-1.5">
              <CheckCircle size={11} className="text-[var(--green)]" />
              GST + TDS invoice support included
            </p>
          )}
        </div>
      )}
    </div>
  );
}