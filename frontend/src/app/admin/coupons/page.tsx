"use client";
import React, { useState, useEffect, useCallback } from "react";
import { Plus, Tag, Search, ToggleLeft, ToggleRight, Trash2, Copy, BarChart3 } from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Toggle } from "@/components/ui/Toggle";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn, formatDate } from "@/lib/utils";
import { api } from "@/lib/api";

const COUPON_TYPES = [
  "percentage", "fixed", "free_month", "free_trial_extension",
  "referral_reward", "promotional", "seasonal", "subscription_discount", "one_time", "recurring",
];

const TYPE_BADGE: Record<string, any> = {
  percentage: "info", fixed: "info", free_month: "success",
  promotional: "warning", seasonal: "warning", one_time: "default",
};

interface CreateForm {
  code: string;
  type: string;
  discount_value: string;
  currency: "INR" | "USD";
  description: string;
  applicable_plans: string[];
  applicable_countries: string[];
  new_users_only: boolean;
  existing_users_only: boolean;
  first_purchase_only: boolean;
  renewal_only: boolean;
  minimum_amount: string;
  maximum_discount: string;
  total_usage_limit: string;
  per_user_limit: string;
  daily_limit: string;
  monthly_limit: string;
  allow_stacking: boolean;
  starts_at: string;
  expires_at: string;
  is_active: boolean;
  is_public: boolean;
}

const EMPTY_FORM: CreateForm = {
  code: "",
  type: "percentage",
  discount_value: "20",
  currency: "INR",
  description: "",
  applicable_plans: [],
  applicable_countries: [],
  new_users_only: false,
  existing_users_only: false,
  first_purchase_only: false,
  renewal_only: false,
  minimum_amount: "",
  maximum_discount: "",
  total_usage_limit: "",
  per_user_limit: "1",
  daily_limit: "",
  monthly_limit: "",
  allow_stacking: false,
  starts_at: "",
  expires_at: "",
  is_active: true,
  is_public: true,
};

export default function AdminCouponsPage() {
  const [coupons, setCoupons] = useState<any[]>([]);
  const [analytics, setAnalytics] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<"list" | "analytics" | "create" | "bulk">("list");
  const [form, setForm] = useState<CreateForm>(EMPTY_FORM);
  const [bulkCount, setBulkCount] = useState("10");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const [step, setStep] = useState(1);

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ limit: "50" });
    if (search) params.set("search", search);
    const [c, a] = await Promise.all([api.admin.coupons(params.toString()), api.admin.couponAnalytics()]);
    if (c.data?.data) setCoupons(c.data.data);
    if (a.data) setAnalytics(a.data);
    setLoading(false);
  }, [search]);

  useEffect(() => { load(); }, [load]);

  const handleToggle = async (id: string, is_active: boolean) => {
    await api.admin.updateCoupon(id, { is_active: !is_active });
    await load();
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this coupon? This cannot be undone.")) return;
    await api.admin.deleteCoupon(id);
    await load();
  };

  const handleCreate = async () => {
    setSaving(true);
    const body: any = {
      code: form.code.trim() || undefined,
      type: form.type,
      discount_value: form.discount_value ? Number(form.discount_value) : undefined,
      currency: form.currency,
      description: form.description || undefined,
      applicable_plans: form.applicable_plans,
      applicable_countries: form.applicable_countries,
      new_users_only: form.new_users_only,
      existing_users_only: form.existing_users_only,
      first_purchase_only: form.first_purchase_only,
      renewal_only: form.renewal_only,
      minimum_amount: form.minimum_amount ? Number(form.minimum_amount) : undefined,
      maximum_discount: form.maximum_discount ? Number(form.maximum_discount) : undefined,
      total_usage_limit: form.total_usage_limit ? Number(form.total_usage_limit) : undefined,
      per_user_limit: Number(form.per_user_limit) || 1,
      daily_limit: form.daily_limit ? Number(form.daily_limit) : undefined,
      monthly_limit: form.monthly_limit ? Number(form.monthly_limit) : undefined,
      allow_stacking: form.allow_stacking,
      starts_at: form.starts_at || undefined,
      expires_at: form.expires_at || undefined,
      is_active: form.is_active,
      is_public: form.is_public,
    };
    const { data, error } = await api.admin.createCoupon(body);
    setSaving(false);
    if (error) { setSaved(`Error: ${error}`); return; }
    setSaved(`Created: ${(data as any)?.code}`);
    setForm(EMPTY_FORM); setTab("list"); setStep(1); await load();
    setTimeout(() => setSaved(null), 4000);
  };

  const handleBulk = async () => {
    setSaving(true);
    const { data } = await api.admin.bulkCreateCoupons({ // POST /admin/coupons/bulk
      count: Number(bulkCount),
      template: {
        type: form.type,
        discount_value: Number(form.discount_value),
        expires_at: form.expires_at || undefined,
      },
    });
    setSaving(false);
    setSaved(`Generated ${Array.isArray(data) ? data.length : 0} coupons`);
    setTab("list"); await load();
    setTimeout(() => setSaved(null), 4000);
  };

  const PLAN_OPTIONS = ["link_pro", "dm_starter", "creator", "creator_pro", "agency"];

  return (
    <AdminLayout title="Coupons" subtitle="Create, manage, and analyse discount codes">
      {saved && (
        <div className="mb-4 p-3 bg-[var(--green-dim)] border border-[var(--green)]30 rounded-[var(--radius-sm)] text-[12px] font-medium text-[var(--green)]">
          {saved}
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-2 p-1 bg-[var(--surface-2)] border border-[var(--border)] rounded-[var(--radius-sm)] mb-4 w-fit overflow-x-auto">
        {[
          { id: "list", label: "All Coupons" },
          { id: "analytics", label: "Analytics" },
          { id: "create", label: "+ Create" },
          { id: "bulk", label: "Bulk Generate" },
        ].map((t) => (
          <button key={t.id} onClick={() => setTab(t.id as any)}
            className={cn("px-4 py-2 rounded-[8px] text-[12px] font-medium transition-all whitespace-nowrap",
              tab === t.id ? "bg-[var(--surface)] border border-[var(--border)] text-[var(--text-primary)]" : "text-[var(--text-muted)] hover:text-[var(--text-primary)]")}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === "list" && (
        <>
          <div className="flex gap-3 mb-4">
            <Input placeholder="Search coupon code..." value={search} onChange={(e) => setSearch(e.target.value)} icon={<Search size={14} />} className="flex-1" />
          </div>
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px]">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[var(--surface-2)]">
                      {["Code", "Type", "Value", "Used", "Expires", "Visibility", "Status", "Actions"].map((h) => (
                      <th key={h} className="text-left px-4 py-3 text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wide">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {loading ? [...Array(5)].map((_, i) => (
                    <tr key={i} className="border-b border-[var(--border-subtle)]">
                      {[...Array(7)].map((_, j) => <td key={j} className="px-4 py-3"><Skeleton className="h-4 rounded" /></td>)}
                    </tr>
                  )) : coupons.map((c) => (
                    <tr key={c.id} className="border-b border-[var(--border-subtle)] hover:bg-[var(--surface-2)] transition-colors">
                      <td className="px-4 py-3 font-mono text-[13px] font-bold text-[var(--accent)]">{c.code}</td>
                      <td className="px-4 py-3"><Badge variant={TYPE_BADGE[c.type] ?? "default"}>{c.type}</Badge></td>
                      <td className="px-4 py-3 text-[13px] text-[var(--text-primary)]">
                        {c.discount_value ? (c.type === "percentage" ? `${c.discount_value}%` : `₹${c.discount_value}`) : "—"}
                      </td>
                      <td className="px-4 py-3 text-[12px] text-[var(--text-secondary)]">
                        {c.redemption_count}{c.total_usage_limit ? `/${c.total_usage_limit}` : ""}
                      </td>
                      <td className="px-4 py-3 text-[12px] text-[var(--text-muted)]">
                        {c.expires_at ? formatDate(c.expires_at) : "Never"}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={c.is_public ? "info" : "default"}>
                          {c.is_public ? "Public" : "Private"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={c.is_active ? "success" : "default"} dot>{c.is_active ? "Active" : "Inactive"}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Toggle
                            checked={c.is_active}
                            onChange={() => handleToggle(c.id, c.is_active)}
                            size="sm"
                          />
                          <button onClick={() => { navigator.clipboard.writeText(c.code); }} className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors">
                            <Copy size={14} />
                          </button>
                          <button onClick={() => handleDelete(c.id)} className="text-[var(--text-muted)] hover:text-[var(--orange)] transition-colors">
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {tab === "analytics" && analytics && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { label: "Active Coupons", value: analytics.summary?.active ?? 0, color: "text-[var(--green)]" },
              { label: "Total Redemptions", value: analytics.summary?.total_redemptions ?? 0, color: "text-[var(--accent)]" },
              { label: "Total Revenue", value: `₹${(analytics.summary?.total_revenue ?? 0).toLocaleString()}`, color: "text-[var(--text-primary)]" },
              { label: "Discount Given", value: `₹${(analytics.summary?.total_discount_given ?? 0).toLocaleString()}`, color: "text-[var(--orange)]" },
            ].map((s) => (
              <div key={s.label} className="p-4 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)]">
                <p className="text-[11px] text-[var(--text-muted)] uppercase tracking-wide mb-1">{s.label}</p>
                <p className={cn("text-[24px] font-bold", s.color)}>{s.value}</p>
              </div>
            ))}
          </div>
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)] overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border)]">
              <p className="text-[13px] font-semibold text-[var(--text-primary)]">Top Performing Coupons</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[500px]">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[var(--surface-2)]">
                    {["Code", "Type", "Redemptions", "Revenue"].map((h) => (
                      <th key={h} className="text-left px-4 py-3 text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wide">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {analytics.coupons?.slice(0, 10).map((c: any) => (
                    <tr key={c.id} className="border-b border-[var(--border-subtle)]">
                      <td className="px-4 py-3 font-mono text-[12px] font-bold text-[var(--accent)]">{c.code}</td>
                      <td className="px-4 py-3"><Badge variant={TYPE_BADGE[c.type] ?? "default"}>{c.type}</Badge></td>
                      <td className="px-4 py-3 text-[13px] text-[var(--text-primary)]">{c.redemption_count}</td>
                      <td className="px-4 py-3 text-[13px] text-[var(--green)]">₹{Number(c.revenue_generated).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {(tab === "create" || tab === "bulk") && (
        <div className="max-w-lg bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)] p-5 space-y-4">
          <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">
            {tab === "create" ? "Create Coupon" : "Bulk Generate Coupons"}
          </h3>

          {/* Bulk count — only for bulk tab */}
          {tab === "bulk" && (
            <div>
              <label className="text-[12px] font-medium text-[var(--text-secondary)] mb-1.5 block">Number of coupons (max 500)</label>
              <input type="number" min="1" max="500" value={bulkCount} onChange={(e) => setBulkCount(e.target.value)}
                className="w-full px-3 py-2 bg-[var(--surface-2)] border border-[var(--border)] rounded-[var(--radius-sm)] text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]" />
            </div>
          )}

          {/* Step progress — only for create tab */}
          {tab === "create" && (
            <div className="flex items-center gap-1 mt-2">
              {[
                { n: 1, label: "Basics" },
                { n: 2, label: "Targeting" },
                { n: 3, label: "Limits" },
                { n: 4, label: "Settings" },
                { n: 5, label: "Dates" },
              ].map(({ n, label }, i) => (
                <React.Fragment key={n}>
                  <button
                    type="button"
                    onClick={() => setStep(n)}
                    className="flex flex-col items-center gap-1 group"
                  >
                    <span className={cn(
                      "w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold transition-all",
                      step === n
                        ? "bg-[var(--accent)] text-white"
                        : step > n
                        ? "bg-[var(--green)] text-white"
                        : "bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text-muted)] group-hover:border-[var(--accent)]"
                    )}>
                      {step > n ? "✓" : n}
                    </span>
                    <span className={cn(
                      "text-[10px] font-medium hidden sm:block",
                      step === n ? "text-[var(--accent)]" : "text-[var(--text-muted)]"
                    )}>{label}</span>
                  </button>
                  {i < 4 && (
                    <div className={cn(
                      "flex-1 h-px transition-colors mb-4",
                      step > n ? "bg-[var(--green)]" : "bg-[var(--border)]"
                    )} />
                  )}
                </React.Fragment>
              ))}
            </div>
          )}

          {/* ── STEP 1 — Basics ── */}
          {tab === "create" && step === 1 && (
            <div className="space-y-4">
              {/* Type */}
              <div>
                <label className="text-[12px] font-medium text-[var(--text-secondary)] mb-1.5 block">Type</label>
                <select value={form.type} onChange={(e) => setForm(f => ({ ...f, type: e.target.value }))}
                  className="w-full px-3 py-2 bg-[var(--surface-2)] border border-[var(--border)] rounded-[var(--radius-sm)] text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]">
                  {COUPON_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>

              {["percentage", "fixed"].includes(form.type) && (
                <Input
                  label={form.type === "percentage" ? "Discount %" : "Fixed amount (₹)"}
                  type="number"
                  value={form.discount_value}
                  onChange={(e) => setForm(f => ({ ...f, discount_value: e.target.value }))}
                />
              )}

              <Input label="Custom code (leave empty to auto-generate)" value={form.code}
                onChange={(e) => setForm(f => ({ ...f, code: e.target.value.toUpperCase() }))}
                placeholder="e.g. SUMMER50" />

              <Input label="Description (optional)" value={form.description}
                onChange={(e) => setForm(f => ({ ...f, description: e.target.value }))}
                placeholder="Summer sale discount" />

              {/* Currency */}
              <div>
                <label className="text-[12px] font-medium text-[var(--text-secondary)] mb-1.5 block">Currency</label>
                <div className="flex gap-2">
                  {(["INR", "USD"] as const).map((cur) => (
                    <button key={cur} type="button"
                      onClick={() => setForm(f => ({ ...f, currency: cur }))}
                      className={cn("px-4 py-1.5 text-[12px] font-medium rounded-[var(--radius-sm)] border transition-all",
                        form.currency === cur
                          ? "bg-[var(--accent-dim)] border-[var(--accent)] text-[var(--accent)]"
                          : "border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--text-muted)]")}>
                      {cur}
                    </button>
                  ))}
                </div>
              </div>

              {/* Applicable Plans */}
              <div>
                <label className="text-[12px] font-medium text-[var(--text-secondary)] mb-1.5 block">
                  Applicable Plans <span className="text-[var(--text-muted)] font-normal">(leave empty for all)</span>
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {PLAN_OPTIONS.map((p) => (
                    <button key={p} type="button"
                      onClick={() => setForm(f => ({
                        ...f, applicable_plans: f.applicable_plans.includes(p)
                          ? f.applicable_plans.filter(x => x !== p)
                          : [...f.applicable_plans, p],
                      }))}
                      className={cn("px-3 py-1 text-[11px] font-medium rounded-full border transition-all",
                        form.applicable_plans.includes(p)
                          ? "bg-[var(--accent-dim)] border-[var(--accent)] text-[var(--accent)]"
                          : "border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--text-muted)]")}>
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              {/* Applicable Countries */}
              <div>
                <label className="text-[12px] font-medium text-[var(--text-secondary)] mb-1.5 block">
                  Applicable Countries <span className="text-[var(--text-muted)] font-normal">(leave empty for all)</span>
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {["IN", "US", "GB", "AU", "CA", "SG"].map((country) => (
                    <button key={country} type="button"
                      onClick={() => setForm(f => ({
                        ...f, applicable_countries: f.applicable_countries.includes(country)
                          ? f.applicable_countries.filter(x => x !== country)
                          : [...f.applicable_countries, country],
                      }))}
                      className={cn("px-3 py-1 text-[11px] font-medium rounded-full border transition-all",
                        form.applicable_countries.includes(country)
                          ? "bg-[var(--accent-dim)] border-[var(--accent)] text-[var(--accent)]"
                          : "border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--text-muted)]")}>
                      {country}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ── STEP 2 — User Targeting ── */}
          {tab === "create" && step === 2 && (
            <div className="space-y-2">
              <p className="text-[11px] text-[var(--text-muted)]">All options are off by default — coupon applies to everyone.</p>
              {[
                { key: "new_users_only", label: "New users only", hint: "Only users who have never subscribed" },
                { key: "existing_users_only", label: "Existing users only", hint: "Only users who currently have an active subscription" },
                { key: "first_purchase_only", label: "First purchase only", hint: "Only on the user's first ever payment" },
                { key: "renewal_only", label: "Renewal only", hint: "Only applies on subscription renewals, not first purchase" },
              ].map(({ key, label, hint }) => (
                <div key={key} className="flex items-center justify-between p-3 bg-[var(--surface-2)] rounded-[var(--radius-sm)] border border-[var(--border)]">
                  <div>
                    <p className="text-[12px] font-medium text-[var(--text-secondary)]">{label}</p>
                    <p className="text-[11px] text-[var(--text-muted)]">{hint}</p>
                  </div>
                  <Toggle
                    checked={(form as any)[key]}
                    onChange={(val) => setForm(f => ({ ...f, [key]: val }))}
                    size="md"
                  />
                </div>
              ))}
            </div>
          )}

          {/* ── STEP 3 — Limits ── */}
          {tab === "create" && step === 3 && (
            <div className="space-y-3">
              <p className="text-[11px] text-[var(--text-muted)]">All limits are optional — leave empty for no restriction.</p>
              <div className="grid grid-cols-2 gap-3">
                <Input label="Minimum order amount" type="number" value={form.minimum_amount}
                  onChange={(e) => setForm(f => ({ ...f, minimum_amount: e.target.value }))}
                  placeholder="e.g. 500" hint="Leave empty for no minimum" />
                <Input label="Maximum discount cap" type="number" value={form.maximum_discount}
                  onChange={(e) => setForm(f => ({ ...f, maximum_discount: e.target.value }))}
                  placeholder="e.g. 1000" hint="Leave empty for no cap" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Input label="Per-user limit" type="number" value={form.per_user_limit}
                  onChange={(e) => setForm(f => ({ ...f, per_user_limit: e.target.value }))} />
                <Input label="Total usage limit" type="number" value={form.total_usage_limit}
                  onChange={(e) => setForm(f => ({ ...f, total_usage_limit: e.target.value }))}
                  placeholder="Leave empty for unlimited" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Input label="Daily limit" type="number" value={form.daily_limit}
                  onChange={(e) => setForm(f => ({ ...f, daily_limit: e.target.value }))}
                  placeholder="Max uses per day" />
                <Input label="Monthly limit" type="number" value={form.monthly_limit}
                  onChange={(e) => setForm(f => ({ ...f, monthly_limit: e.target.value }))}
                  placeholder="Max uses per month" />
              </div>
            </div>
          )}

          {/* ── STEP 4 — Settings ── */}
          {tab === "create" && step === 4 && (
            <div className="space-y-2">
              <p className="text-[11px] text-[var(--text-muted)]">Defaults are set to the most common configuration.</p>
              {[
                { key: "allow_stacking", label: "Allow stacking", hint: "Can be combined with other coupons" },
                { key: "is_active", label: "Active immediately", hint: "Uncheck to create as inactive/draft" },
                { key: "is_public", label: "Public", hint: "Show on payment page — uncheck to make private (manual entry only)" },
              ].map(({ key, label, hint }) => (
                <div key={key} className="flex items-center justify-between p-3 bg-[var(--surface-2)] rounded-[var(--radius-sm)] border border-[var(--border)]">
                  <div>
                    <p className="text-[12px] font-medium text-[var(--text-secondary)]">{label}</p>
                    <p className="text-[11px] text-[var(--text-muted)]">{hint}</p>
                  </div>
                  <Toggle
                    checked={(form as any)[key]}
                    onChange={(val) => setForm(f => ({ ...f, [key]: val }))}
                    size="md"
                  />
                </div>
              ))}
            </div>
          )}

          {/* ── STEP 5 — Dates ── */}
          {tab === "create" && step === 5 && (
            <div className="space-y-3">
              <p className="text-[11px] text-[var(--text-muted)]">Both dates are optional — leave empty to start now with no expiry.</p>
              <Input label="Start date" type="datetime-local" value={form.starts_at}
                onChange={(e) => setForm(f => ({ ...f, starts_at: e.target.value }))}
                hint="Leave empty to activate immediately" />
              <Input label="Expiry date" type="datetime-local" value={form.expires_at}
                onChange={(e) => setForm(f => ({ ...f, expires_at: e.target.value }))}
                hint="Leave empty for no expiry" />
            </div>
          )}

          {/* Bulk tab — type + discount + expiry only (no steps) */}
          {tab === "bulk" && (
            <div className="space-y-3">
              <div>
                <label className="text-[12px] font-medium text-[var(--text-secondary)] mb-1.5 block">Type</label>
                <select value={form.type} onChange={(e) => setForm(f => ({ ...f, type: e.target.value }))}
                  className="w-full px-3 py-2 bg-[var(--surface-2)] border border-[var(--border)] rounded-[var(--radius-sm)] text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]">
                  {COUPON_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              {["percentage", "fixed"].includes(form.type) && (
                <Input label={form.type === "percentage" ? "Discount %" : "Fixed amount (₹)"}
                  type="number" value={form.discount_value}
                  onChange={(e) => setForm(f => ({ ...f, discount_value: e.target.value }))} />
              )}
              <Input label="Expiry date (optional)" type="datetime-local" value={form.expires_at}
                onChange={(e) => setForm(f => ({ ...f, expires_at: e.target.value }))} />
            </div>
          )}

          {/* ── Navigation buttons ── */}
          <div className="flex items-center justify-between pt-2">
            <div className="flex gap-2">
              {/* Cancel always visible */}
              <Button variant="ghost" onClick={() => { setTab("list"); setForm(EMPTY_FORM); setStep(1); }}>
                Cancel
              </Button>

              {/* Back — step 2 to 5 only */}
              {tab === "create" && step > 1 && (
                <Button variant="secondary" onClick={() => setStep(s => s - 1)}>
                  Back
                </Button>
              )}
            </div>

            <div className="flex gap-2">
              {/* Next — steps 1 to 4 */}
              {tab === "create" && step < 5 && (
                <Button onClick={() => setStep(s => s + 1)}>
                  Next
                </Button>
              )}

              {/* Create — only on step 5 */}
              {(tab === "bulk" || (tab === "create" && step === 5)) && (
                <Button loading={saving} onClick={tab === "create" ? handleCreate : handleBulk}>
                  {tab === "create" ? "Create Coupon" : `Generate ${bulkCount} Coupons`}
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
