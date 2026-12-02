"use client";
import React, { useState, useEffect, useCallback } from "react";
import {
  Brain, Coins, TrendingUp, TrendingDown, Users, Flame,
  Thermometer, Snowflake, ArrowUp, ArrowDown, RefreshCw,
  Gift, ChevronRight, X, Loader2, BarChart3, Megaphone,
  CheckCircle,
} from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api";


// ── Stat card (matches finance page pattern) ──────────────────────────────────

function StatCard({
  label, value, sub, prefix = "", suffix = "",
  trend, color = "default", icon,
}: {
  label: string; value: number | string; sub?: string;
  prefix?: string; suffix?: string; trend?: number;
  color?: "green" | "red" | "accent" | "default"; icon?: React.ReactNode;
}) {
  const colors = {
    green: "text-[var(--green)]", red: "text-[var(--orange)]",
    accent: "text-[var(--accent)]", default: "text-[var(--text-primary)]",
  };
  return (
    <div className="p-4 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)]">
      <div className="flex items-center gap-2 mb-2">
        {icon && <span className="text-[var(--text-muted)]">{icon}</span>}
        <p className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wide">{label}</p>
      </div>
      <p className={cn("text-[26px] font-bold leading-none mb-1", colors[color])}>
        {prefix}{typeof value === "number" ? value.toLocaleString("en-IN") : value}{suffix}
      </p>
      {sub && <p className="text-[11px] text-[var(--text-muted)]">{sub}</p>}
      {trend !== undefined && (
        <div className={cn("flex items-center gap-1 mt-1.5 text-[11px] font-medium",
          trend >= 0 ? "text-[var(--green)]" : "text-[var(--orange)]")}>
          {trend >= 0 ? <ArrowUp size={11} /> : <ArrowDown size={11} />}
          {Math.abs(trend)}% vs last month
        </div>
      )}
    </div>
  );
}

// ── Grant coins modal ─────────────────────────────────────────────────────────

function GrantCoinsModal({
  userId, displayName, currentDripIQ, currentCampaign, onClose, onGranted,
}: {
  userId: string; displayName: string;
  currentDripIQ: number; currentCampaign: number;
  onClose: () => void; onGranted: () => void;
}) {
  const [dripIQCoins, setDripIQCoins] = useState("");
  const [campaignCoins, setCampaignCoins] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const handleGrant = async () => {
    const diq = parseInt(dripIQCoins || "0");
    const cam = parseInt(campaignCoins || "0");
    if (!diq && !cam) return;

    setLoading(true);
    const body: any = {};
    if (diq > 0) body.grant_drip_iq_coins = diq;
    if (cam > 0) body.grant_campaign_coins = cam;

    const { error } = await api.admin.dripiqGrantCoins(userId, body);
    setLoading(false);
    if (!error) { setDone(true); setTimeout(() => { onGranted(); onClose(); }, 1200); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-[var(--surface)] rounded-[var(--radius)] border border-[var(--border)] w-full max-w-sm p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <Gift size={16} className="text-[var(--accent)]" />
            <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">Grant Coins</h2>
          </div>
          <button onClick={onClose} className="text-[var(--text-muted)] hover:text-[var(--text-primary)]">
            <X size={16} />
          </button>
        </div>

        <p className="text-[12px] text-[var(--text-muted)] mb-4">
          Granting coins to <strong className="text-[var(--text-primary)]">{displayName}</strong>
        </p>

        <div className="space-y-3 mb-5">
          <div>
            <label className="text-[12px] font-medium text-[var(--text-secondary)] block mb-1.5">
              DripIQ Coins <span className="text-[var(--text-muted)]">(current: {currentDripIQ})</span>
            </label>
            <Input
              type="number"
              placeholder="e.g. 50"
              value={dripIQCoins}
              onChange={(e) => setDripIQCoins(e.target.value)}
            />
          </div>
          <div>
            <label className="text-[12px] font-medium text-[var(--text-secondary)] block mb-1.5">
              Campaign Coins <span className="text-[var(--text-muted)]">(current: {currentCampaign})</span>
            </label>
            <Input
              type="number"
              placeholder="e.g. 30"
              value={campaignCoins}
              onChange={(e) => setCampaignCoins(e.target.value)}
            />
          </div>
        </div>

        {done ? (
          <div className="flex items-center justify-center gap-2 py-2 text-[var(--green)]">
            <CheckCircle size={16} />
            <span className="text-[13px] font-medium">Coins granted!</span>
          </div>
        ) : (
          <Button fullWidth loading={loading} onClick={handleGrant}
            disabled={!dripIQCoins && !campaignCoins}>
            <Gift size={14} />
            Grant Coins
          </Button>
        )}
      </div>
    </div>
  );
}

// ── User DripIQ detail panel ──────────────────────────────────────────────────

function UserDripIQPanel({
  userId, displayName, onClose,
}: {
  userId: string; displayName: string; onClose: () => void;
}) {
  const [detail, setDetail] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showGrant, setShowGrant] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await api.admin.dripiqUserDetail(userId);
    if (data) setDetail(data);
    setLoading(false);
  }, [userId]);

  useEffect(() => { load(); }, [load]);

  return (
    <>
      <div className="fixed inset-0 z-40 flex items-start justify-end bg-black/40 p-4">
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)] w-full max-w-md h-full max-h-[calc(100vh-2rem)] flex flex-col shadow-2xl overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border)]">
            <div className="flex items-center gap-2">
              <Brain size={16} className="text-[var(--accent)]" />
              <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">{displayName}</h2>
              <Badge variant="info">DripIQ</Badge>
            </div>
            <button onClick={onClose} className="text-[var(--text-muted)] hover:text-[var(--text-primary)]">
              <X size={16} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {loading ? (
              <div className="space-y-3">
                {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-16 rounded-[var(--radius-sm)]" />)}
              </div>
            ) : !detail ? (
              <p className="text-[13px] text-[var(--text-muted)] text-center py-8">Failed to load</p>
            ) : (
              <>
                {/* Coin balances */}
                <div>
                  <p className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wide mb-2">Coin Balances</p>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="p-3 bg-[var(--surface-2)] rounded-[var(--radius-sm)] border border-[var(--border)]">
                      <div className="flex items-center gap-1.5 mb-1">
                        <Brain size={12} className="text-[var(--accent)]" />
                        <span className="text-[11px] text-[var(--text-muted)]">DripIQ</span>
                      </div>
                      <p className="text-[22px] font-bold text-[var(--accent)]">{detail.coins_balance ?? 0}</p>
                    </div>
                    <div className="p-3 bg-[var(--surface-2)] rounded-[var(--radius-sm)] border border-[var(--border)]">
                      <div className="flex items-center gap-1.5 mb-1">
                        <Megaphone size={12} className="text-[var(--pink)]" />
                        <span className="text-[11px] text-[var(--text-muted)]">Campaign</span>
                      </div>
                      <p className="text-[22px] font-bold text-[var(--pink)]">{detail.campaign_coins_balance ?? 0}</p>
                    </div>
                  </div>
                  <Button
                    variant="secondary" size="sm" fullWidth
                    className="mt-2"
                    icon={<Gift size={13} />}
                    onClick={() => setShowGrant(true)}
                  >
                    Grant Coins
                  </Button>
                </div>

                {/* Lead stats */}
                <div>
                  <p className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wide mb-2">Lead Stats</p>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { label: "Total Qualified", value: detail.lead_stats?.total ?? 0, color: "text-[var(--text-primary)]" },
                      { label: "Abandoned", value: detail.lead_stats?.abandoned ?? 0, color: "text-[var(--orange)]" },
                      { label: "🔥 Hot", value: detail.lead_stats?.hot ?? 0, color: "text-[var(--orange)]" },
                      { label: "🟡 Warm", value: detail.lead_stats?.warm ?? 0, color: "text-[var(--yellow)]" },
                    ].map(({ label, value, color }) => (
                      <div key={label} className="p-3 bg-[var(--surface-2)] rounded-[var(--radius-sm)] border border-[var(--border)]">
                        <p className="text-[11px] text-[var(--text-muted)] mb-1">{label}</p>
                        <p className={cn("text-[20px] font-bold", color)}>{value}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Coin purchase history */}
                <div>
                  <p className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wide mb-2">Purchase History</p>
                  {detail.coin_purchases?.length === 0 ? (
                    <p className="text-[12px] text-[var(--text-muted)] py-3 text-center">No purchases yet</p>
                  ) : (
                    <div className="space-y-2">
                      {detail.coin_purchases?.map((p: any, i: number) => (
                        <div key={i} className="flex items-center justify-between p-3 bg-[var(--surface-2)] rounded-[var(--radius-sm)] border border-[var(--border)]">
                          <div>
                            <p className="text-[13px] font-medium text-[var(--text-primary)]">
                              {p.coins} coins · <span className="capitalize text-[var(--text-muted)]">{p.product.replace("_", " ")}</span>
                            </p>
                            <p className="text-[11px] text-[var(--text-muted)]">
                              {new Date(p.created_at).toLocaleDateString()} · {p.provider}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-[13px] font-semibold text-[var(--text-primary)]">
                              {p.currency === "INR" ? `₹${(p.amount / 100).toFixed(0)}` : `$${(p.amount / 100).toFixed(2)}`}
                            </p>
                            <Badge variant="success" className="text-[10px]">{p.status}</Badge>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {showGrant && detail && (
        <GrantCoinsModal
          userId={userId}
          displayName={displayName}
          currentDripIQ={detail.coins_balance ?? 0}
          currentCampaign={detail.campaign_coins_balance ?? 0}
          onClose={() => setShowGrant(false)}
          onGranted={load}
        />
      )}
    </>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function AdminDripIQPage() {
  const [stats, setStats] = useState<any>(null);
  const [finance, setFinance] = useState<any>(null);
  const [aiCosts, setAiCosts] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"overview" | "finance">("overview");
  const [selectedUser, setSelectedUser] = useState<{ id: string; name: string } | null>(null);

  // User lookup for grant coins
  const [userSearch, setUserSearch] = useState("");
  const [userSearchResult, setUserSearchResult] = useState<any>(null);
  const [userSearchLoading, setUserSearchLoading] = useState(false);
  const [dripIQFilter, setDripIQFilter] = useState("all");

  const load = useCallback(async () => {
    setLoading(true);
    const [statsRes, financeRes, aiCostsRes] = await Promise.all([
    api.admin.dripiqStats(),
    api.admin.dripiqFinance(),
    api.admin.dripiqAICosts(),
    ]);
    if (statsRes.data) setStats(statsRes.data);
    if (financeRes.data) setFinance(financeRes.data);
    if (aiCostsRes.data) setAiCosts(aiCostsRes.data);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleUserLookup = async () => {
    setUserSearchLoading(true);
    const { data } = await api.admin.dripiqUsers(dripIQFilter || "all", userSearch.trim() || undefined);
    setUserSearchResult(data ?? []);
    setUserSearchLoading(false);
  };

  const tabs = [
    { id: "overview", label: "Usage Stats" },
    { id: "finance", label: "Coin Revenue" },
  ];

  const coinGrowthPct = finance?.coin_prev_revenue_inr > 0
    ? Math.round(((finance.coin_revenue_inr - finance.coin_prev_revenue_inr) / finance.coin_prev_revenue_inr) * 100)
    : 0;

  return (
    <AdminLayout title="DripIQ" subtitle="Lead qualification & campaign generator analytics">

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
        <Button variant="ghost" size="sm" icon={<RefreshCw size={13} />} onClick={load}>
          Refresh
        </Button>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[...Array(8)].map((_, i) => <Skeleton key={i} className="h-28 rounded-[var(--radius)]" />)}
        </div>
      ) : tab === "overview" ? (
        <div className="space-y-4">

          {/* Session stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard
              label="Total Sessions"
              value={stats?.sessions?.total ?? 0}
              icon={<Brain size={13} />}
            />
            <StatCard
              label="Completed"
              value={stats?.sessions?.completed ?? 0}
              sub={`${stats?.sessions?.completion_rate_pct ?? 0}% completion rate`}
              color="green"
              icon={<CheckCircle size={13} />}
            />
            <StatCard
              label="Abandoned"
              value={stats?.sessions?.abandoned ?? 0}
              color={stats?.sessions?.abandoned > 50 ? "red" : "default"}
              icon={<X size={13} />}
            />
            <StatCard
              label="Active Users (30d)"
              value={stats?.active_users_last_30d ?? 0}
              sub="Unique creators"
              color="accent"
              icon={<Users size={13} />}
            />
          </div>

          {/* Lead tier breakdown */}
          <div className="p-4 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)]">
            <p className="text-[13px] font-semibold text-[var(--text-primary)] mb-3">Lead Tier Breakdown</p>
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: "🔥 Hot", value: stats?.leads?.hot ?? 0, color: "text-[var(--orange)]", bg: "bg-[var(--orange-dim)]" },
                { label: "🟡 Warm", value: stats?.leads?.warm ?? 0, color: "text-[var(--yellow)]", bg: "bg-[var(--yellow-dim)]" },
                { label: "🔵 Cold", value: stats?.leads?.cold ?? 0, color: "text-[var(--accent)]", bg: "bg-[var(--accent-dim)]" },
              ].map(({ label, value, color, bg }) => (
                <div key={label} className={cn("p-4 rounded-[var(--radius-sm)] text-center", bg)}>
                  <p className="text-[12px] font-medium text-[var(--text-secondary)] mb-1">{label}</p>
                  <p className={cn("text-[28px] font-bold", color)}>{value.toLocaleString()}</p>
                </div>
              ))}
            </div>

            {/* Completion rate bar */}
            <div className="mt-4">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] text-[var(--text-muted)]">Session completion rate</span>
                <span className="text-[11px] font-semibold text-[var(--text-primary)]">
                  {stats?.sessions?.completion_rate_pct ?? 0}%
                </span>
              </div>
              <div className="h-2 bg-[var(--surface-2)] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[var(--accent)] rounded-full transition-all"
                  style={{ width: `${stats?.sessions?.completion_rate_pct ?? 0}%` }}
                />
              </div>
            </div>
          </div>

          {/* Coins purchased platform-wide */}
          <div className="p-4 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)]">
            <p className="text-[13px] font-semibold text-[var(--text-primary)] mb-1">Total DripIQ Coins Purchased</p>
            <p className="text-[32px] font-bold text-[var(--accent)]">
              {(stats?.coins?.total_purchased ?? 0).toLocaleString()}
            </p>
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">Across all users, all time</p>
          </div>

          {/* User lookup for coin grant */}
          <div className="p-4 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)]">
            <p className="text-[13px] font-semibold text-[var(--text-primary)] mb-1">Grant Coins to User</p>
            <p className="text-[11px] text-[var(--text-muted)] mb-3">
              Search a user by name or email, then open their DripIQ panel to grant coins.
            </p>
            <div className="flex gap-2">
              <div className="flex-1">
                <Input
                  placeholder="Search name or email..."
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleUserLookup()}
                />
              </div>

              <select
                value={dripIQFilter}
                onChange={(e) => setDripIQFilter(e.target.value)}
                className="px-3 py-2 bg-[var(--surface-2)] border border-[var(--border)] rounded-[var(--radius-sm)] text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
              >
                <option value="all">All users</option>
                <option value="has_coins">Has DripIQ coins</option>
                <option value="low_coins">Low coins (&lt;15)</option>
              </select>
              
              <Button
                variant="secondary" size="sm"
                loading={userSearchLoading}
                onClick={handleUserLookup}
              >
                Search
              </Button>
            </div>

            {userSearchResult && (
              <div className="mt-3 space-y-2">
                {userSearchResult.length === 0 ? (
                  <p className="text-[12px] text-[var(--text-muted)] text-center py-3">No users found</p>
                ) : userSearchResult.map((u: any) => (
                  <div
                    key={u.id}
                    className="flex items-center justify-between p-3 bg-[var(--surface-2)] border border-[var(--border)] rounded-[var(--radius-sm)] hover:border-[var(--accent)] transition-colors cursor-pointer"
                    onClick={() => setSelectedUser({ id: u.id, name: u.display_name })}
                  >
                    <div>
                      <p className="text-[13px] font-medium text-[var(--text-primary)]">{u.display_name}</p>
                      <p className="text-[11px] text-[var(--text-muted)]">{u.email} · {u.plan}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={u.subscription_status === "active" ? "success" : "warning"} dot>
                        {u.subscription_status}
                      </Badge>
                      <ChevronRight size={14} className="text-[var(--text-muted)]" />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

      ) : (
        /* Finance tab */
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
            <StatCard
              label="Coin Revenue (This Month)"
              value={finance?.coin_revenue_inr ?? 0}
              prefix="₹"
              trend={coinGrowthPct}
              color="green"
              icon={<Coins size={13} />}
            />
            <StatCard
              label="Coin Revenue (Last Month)"
              value={finance?.coin_prev_revenue_inr ?? 0}
              prefix="₹"
              icon={<TrendingUp size={13} />}
            />
            <StatCard
              label="MoM Growth"
              value={`${coinGrowthPct > 0 ? "+" : ""}${coinGrowthPct}%`}
              color={coinGrowthPct >= 0 ? "green" : "red"}
              icon={coinGrowthPct >= 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
            />
          </div>

          {/* Revenue by product */}
          <div className="p-4 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)]">
            <p className="text-[13px] font-semibold text-[var(--text-primary)] mb-3">Revenue by Product</p>
            <div className="space-y-3">
              {[
                { key: "drip_iq", label: "DripIQ Lead Coins", icon: Brain, color: "var(--accent)" },
                { key: "campaign", label: "Campaign Coins", icon: Megaphone, color: "var(--pink)" },
              ].map(({ key, label, icon: Icon, color }) => {
                const rev = finance?.coin_revenue_by_product?.[key] ?? 0;
                const total = Object.values(finance?.coin_revenue_by_product ?? {}).reduce((s: number, v) => s + (v as number), 0) as number;
                const pct = total > 0 ? Math.round((rev / total) * 100) : 0;
                return (
                  <div key={key} className="flex items-center gap-3">
                    <Icon size={14} style={{ color }} className="flex-shrink-0" />
                    <span className="text-[12px] text-[var(--text-secondary)] w-36">{label}</span>
                    <div className="flex-1 h-2 bg-[var(--surface-2)] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${pct}%`, backgroundColor: color }}
                      />
                    </div>
                    <span className="text-[12px] font-medium text-[var(--text-primary)] w-20 text-right">
                      ₹{rev.toLocaleString("en-IN")}
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)] w-8 text-right">{pct}%</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* DripIQ AI costs */}
          <div className="p-4 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)]">
            <p className="text-[13px] font-semibold text-[var(--text-primary)] mb-3">AI Cost Breakdown (This Month)</p>
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: "DripIQ Sessions", value: `$${aiCosts?.costs?.drip_iq_usd ?? 0}`, sub: `${aiCosts?.completed_sessions ?? 0} sessions` },
                { label: "Campaign Gen", value: `$${aiCosts?.costs?.campaign_usd ?? 0}`, sub: `${aiCosts?.campaign_generations ?? 0} generations` },
                { label: "Total AI Cost", value: `$${aiCosts?.costs?.total_usd ?? 0}`, sub: "DripIQ only" },
              ].map(({ label, value, sub }) => (
                <div key={label} className="p-3 bg-[var(--surface-2)] rounded-[var(--radius-sm)] border border-[var(--border)]">
                  <p className="text-[11px] text-[var(--text-muted)] mb-1">{label}</p>
                  <p className="text-[18px] font-bold text-[var(--text-primary)]">{value}</p>
                  <p className="text-[10px] text-[var(--text-muted)]">{sub}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Note about total */}
          <div className="p-3 bg-[var(--surface-2)] border border-[var(--border)] rounded-[var(--radius-sm)]">
            <p className="text-[12px] text-[var(--text-muted)]">
              💡 Coin revenue is separate from subscription revenue. To see total platform revenue including coins,
              visit the <strong className="text-[var(--text-primary)]">Finance</strong> page.
            </p>
          </div>
        </div>
      )}

      {/* User DripIQ side panel */}
      {selectedUser && (
        <UserDripIQPanel
          userId={selectedUser.id}
          displayName={selectedUser.name}
          onClose={() => setSelectedUser(null)}
        />
      )}
    </AdminLayout>
  );
}