"use client";
import React, { useState, useEffect } from "react";
import {
  TrendingUp, TrendingDown, DollarSign, BarChart3,
  RefreshCw, ArrowUp, ArrowDown, CreditCard, Zap,
  Mail, MessageCircle, Loader2,
} from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api";

function FinanceCard({
  label, value, sub, prefix = "", suffix = "",
  trend, trendLabel, color = "default",
}: {
  label: string; value: number | string; sub?: string;
  prefix?: string; suffix?: string; trend?: number; trendLabel?: string;
  color?: "green" | "red" | "accent" | "default";
}) {
  const colors = {
    green: "text-[var(--green)]", red: "text-[var(--orange)]",
    accent: "text-[var(--accent)]", default: "text-[var(--text-primary)]",
  };
  return (
    <div className="p-4 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)]">
      <p className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wide mb-2">{label}</p>
      <p className={cn("text-[26px] font-bold leading-none mb-1", colors[color])}>
        {prefix}{typeof value === "number" ? value.toLocaleString("en-IN") : value}{suffix}
      </p>
      {sub && <p className="text-[11px] text-[var(--text-muted)]">{sub}</p>}
      {trend !== undefined && (
        <div className={cn("flex items-center gap-1 mt-1.5 text-[11px] font-medium",
          trend >= 0 ? "text-[var(--green)]" : "text-[var(--orange)]")}>
          {trend >= 0 ? <ArrowUp size={11} /> : <ArrowDown size={11} />}
          {Math.abs(trend)}% {trendLabel ?? "vs last month"}
        </div>
      )}
    </div>
  );
}

export default function AdminFinancePage() {
  const [finance, setFinance] = useState<any>(null);
  const [churn, setChurn] = useState<any>(null);
  const [costs, setCosts] = useState<any>(null);
  const [reports, setReports] = useState<{ daily?: any; monthly?: any }>({});
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"overview" | "costs" | "reports">("overview");

  useEffect(() => {
    Promise.all([
      api.admin.finance(),
      api.admin.churn(),
      api.admin.costs(),
      api.admin.reports("daily"),
      api.admin.reports("monthly"),
    ]).then(([fin, ch, cost, daily, monthly]) => {
      setFinance(fin.data);
      setChurn(ch.data);
      setCosts(cost.data);
      setReports({ daily: daily.data, monthly: monthly.data });
      setLoading(false);
    });
  }, []);

  const tabs = [
    { id: "overview", label: "Revenue" },
    { id: "costs", label: "Costs & Profit" },
    { id: "reports", label: "Founder Reports" },
  ];

  return (
    <AdminLayout title="Finance" subtitle="Revenue, costs, churn & profit analytics">
      {/* Tabs */}
      <div className="flex gap-2 p-1 bg-[var(--surface-2)] border border-[var(--border)] rounded-[var(--radius-sm)] mb-4 w-fit">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as any)}
            className={cn(
              "px-4 py-1.5 rounded-[8px] text-[12px] font-medium transition-all",
              tab === t.id
                ? "bg-[var(--surface)] border border-[var(--border)] text-[var(--text-primary)] shadow-sm"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[...Array(8)].map((_, i) => <Skeleton key={i} className="h-28 rounded-[var(--radius)]" />)}
        </div>
      ) : tab === "overview" ? (
        <div className="space-y-4">
          {/* MRR / ARR */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <FinanceCard label="MRR" value={finance?.mrr_inr ?? 0} prefix="₹" trend={finance?.mrr_growth_pct} color="green" />
            <FinanceCard label="ARR" value={finance?.arr_inr ?? 0} prefix="₹" sub="Annualised" color="accent" />
            <FinanceCard label="Churn Rate" value={`${churn?.churn_rate_pct ?? 0}%`} sub={`${churn?.cancelled_this_month ?? 0} cancellations this month`} color={churn?.churn_rate_pct > 5 ? "red" : "default"} />
            <FinanceCard label="Paid Subscribers" value={churn?.total_paid ?? 0} sub="Active subscriptions" color="green" />
          </div>

          {/* Gateway split */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-4 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)]">
              <div className="flex items-center gap-2 mb-3">
                <CreditCard size={14} className="text-[var(--accent)]" />
                <p className="text-[13px] font-semibold text-[var(--text-primary)]">Razorpay Revenue</p>
                <Badge variant="info" className="ml-auto">India 🇮🇳</Badge>
              </div>
              <p className="text-[28px] font-bold text-[var(--text-primary)]">₹{(finance?.razorpay_revenue ?? 0).toLocaleString("en-IN")}</p>
              <p className="text-[11px] text-[var(--text-muted)] mt-1">This month · INR</p>
            </div>
            <div className="p-4 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)]">
              <div className="flex items-center gap-2 mb-3">
                <CreditCard size={14} className="text-[var(--pink)]" />
                <p className="text-[13px] font-semibold text-[var(--text-primary)]">Stripe Revenue</p>
                <Badge variant="default" className="ml-auto">International 🌍</Badge>
              </div>
              <p className="text-[28px] font-bold text-[var(--text-primary)]">${(finance?.stripe_revenue ?? 0).toLocaleString()}</p>
              <p className="text-[11px] text-[var(--text-muted)] mt-1">This month · USD</p>
            </div>
          </div>

          {/* Revenue by plan */}
          <div className="p-4 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)]">
            <p className="text-[13px] font-semibold text-[var(--text-primary)] mb-3">Revenue by Plan</p>
            <div className="space-y-2">
              {Object.entries(finance?.revenue_by_plan ?? {}).sort(([, a], [, b]) => (b as number) - (a as number)).map(([plan, rev]) => {
                const total = Object.values(finance?.revenue_by_plan ?? {}).reduce((s: number, v) => s + (v as number), 0) as number;
                const pct = total > 0 ? Math.round(((rev as number) / total) * 100) : 0;
                return (
                  <div key={plan} className="flex items-center gap-3">
                    <span className="text-[12px] text-[var(--text-secondary)] w-24 capitalize">{plan}</span>
                    <div className="flex-1 h-2 bg-[var(--surface-2)] rounded-full overflow-hidden">
                      <div className="h-full bg-[var(--accent)] rounded-full transition-all" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="text-[12px] font-medium text-[var(--text-primary)] w-20 text-right">
                      ₹{(rev as number).toLocaleString("en-IN")}
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)] w-8 text-right">{pct}%</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Failed payments + refunds */}
          <div className="grid grid-cols-2 gap-3">
            <FinanceCard label="Failed Payments" value={finance?.failed_payments ?? 0} sub="This month" color={finance?.failed_payments > 5 ? "red" : "default"} />
            <FinanceCard label="Refunds" value={finance?.refunds_inr ?? 0} prefix="₹" sub="This month" />
          </div>
        </div>

      ) : tab === "costs" ? (
        <div className="space-y-4">
          {/* Profit summary */}
          <div className="p-5 bg-gradient-to-br from-[var(--accent-dim)] to-[var(--pink-dim)] border border-[var(--accent)]30 rounded-[var(--radius)]">
            <p className="text-[12px] font-semibold text-[var(--text-muted)] uppercase tracking-wide mb-1">Gross Profit</p>
            <p className="text-[36px] font-bold text-[var(--text-primary)]">${costs?.profit?.gross_usd ?? 0}</p>
            <p className="text-[13px] text-[var(--text-muted)]">{costs?.profit?.margin_pct ?? 0}% profit margin this month</p>
          </div>

          {/* Cost breakdown */}
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
            {[
              { label: "Claude AI", icon: Zap, value: `$${costs?.costs?.claude_ai_usd ?? 0}`, sub: `${costs?.ai_usage?.replies_sent ?? 0} replies · ~${costs?.ai_usage?.estimated_tokens ?? 0} tokens` },
              { label: "Email", icon: Mail, value: `$${costs?.costs?.email_usd ?? 0}`, sub: `${costs?.reminders?.emails_sent ?? 0} emails sent` },
              { label: "WhatsApp", icon: MessageCircle, value: `$${costs?.costs?.whatsapp_usd ?? 0}`, sub: `${costs?.reminders?.whatsapp_sent ?? 0} messages sent` },
              { label: "Razorpay Fees", icon: CreditCard, value: `₹${costs?.costs?.razorpay_fees_inr ?? 0}`, sub: "2% per transaction" },
              { label: "Stripe Fees", icon: CreditCard, value: `$${costs?.costs?.stripe_fees_usd ?? 0}`, sub: "2.9% + $0.30 per txn" },
              { label: "Total Costs", icon: BarChart3, value: `$${costs?.costs?.total_usd ?? 0}`, sub: "All services combined" },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="p-4 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)]">
                  <div className="flex items-center gap-2 mb-2">
                    <Icon size={13} className="text-[var(--text-muted)]" />
                    <span className="text-[11px] font-medium text-[var(--text-muted)]">{item.label}</span>
                  </div>
                  <p className="text-[22px] font-bold text-[var(--text-primary)]">{item.value}</p>
                  <p className="text-[10px] text-[var(--text-muted)] mt-0.5">{item.sub}</p>
                </div>
              );
            })}
          </div>
        </div>

      ) : (
        /* Founder Reports */
        <div className="space-y-4">
          {[
            { key: "daily", label: "Daily Report", data: reports.daily },
            { key: "monthly", label: "Monthly Report", data: reports.monthly },
          ].map(({ key, label, data: r }) => (
            <div key={key} className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)] p-5">
              <h3 className="text-[14px] font-semibold text-[var(--text-primary)] mb-4">{label}</h3>
              {!r ? <p className="text-[12px] text-[var(--text-muted)]">Loading...</p> : (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {[
                      { k: "New Signups", v: r.growth?.new_signups ?? 0 },
                      { k: "Paid Subscribers", v: r.growth?.total_paid_subscribers ?? 0 },
                      { k: "Cancellations", v: r.growth?.cancellations ?? 0 },
                      { k: "DMs Sent", v: r.product?.dms_sent ?? 0 },
                      { k: "Leads Captured", v: r.product?.leads_captured ?? 0 },
                      { k: "AI Replies", v: r.product?.ai_replies ?? 0 },
                    ].map((item) => (
                      <div key={item.k} className="p-3 bg-[var(--surface-2)] rounded-[var(--radius-sm)]">
                        <p className="text-[10px] text-[var(--text-muted)]">{item.k}</p>
                        <p className="text-[18px] font-bold text-[var(--text-primary)]">{item.v.toLocaleString()}</p>
                      </div>
                    ))}
                  </div>
                  {r.recommendations?.length > 0 && (
                    <div>
                      <p className="text-[12px] font-semibold text-[var(--text-secondary)] mb-2">Recommendations</p>
                      <div className="space-y-1.5">
                        {r.recommendations.map((rec: string, i: number) => (
                          <p key={i} className="text-[12px] text-[var(--text-secondary)] p-2.5 bg-[var(--surface-2)] rounded-[var(--radius-sm)]">{rec}</p>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </AdminLayout>
  );
}
