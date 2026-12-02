"use client";
import React, { useState, useEffect, useCallback } from "react";
import {
  Flame, TrendingUp, TrendingDown, Coins, Sparkles, Zap,
  ChevronRight, Plus, Minus, Loader2, CheckCircle, Copy,
  Brain, Megaphone, RefreshCw, AlertCircle, X, Download
} from "lucide-react";
import { DashboardLayout } from "@/components/dashboard/DashboardLayout";
import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Toggle } from "@/components/ui/Toggle";
import { apiFetch } from "@/lib/api";
import { useAuthStore } from "@/lib/auth-store";
import { useAppStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";

// ─── Types ────────────────────────────────────────────────────────────────────
type Tab = "leads" | "campaigns" | "settings";
type Tier = "hot" | "warm" | "cold";

interface DripIQDashboard {
  coins_remaining: number;
  coin_cost_per_lead: number;
  total_qualified: number;
  hot_count: number;
  warm_count: number;
  cold_count: number;
  recent_hot: any[];
}

interface CoinBalance {
  balance: number;
  coin_cost_per_campaign: number;
  price_per_coin_inr: number;
  price_per_coin_usd: number;
}

interface GeneratedCampaign {
  campaign_name: string;
  keywords: string[];
  autodm_message: string;
  follow_up_message: string;
  bio_page: { display_name: string; bio: string; cta: string };
  lead_form_fields: string[];
  faq_content: string;
  welcome_message: string;
}

const ALLOWED_PLANS = ["dm_starter", "creator", "creator_pro", "agency"];

// ─── Tier badge ───────────────────────────────────────────────────────────────
function TierBadge({ tier }: { tier: Tier }) {
  const map: Record<Tier, { label: string; color: string; icon: React.ReactNode }> = {
    hot: { label: "Hot", color: "bg-red-100 text-red-700 border-red-200", icon: <Flame size={11} /> },
    warm: { label: "Warm", color: "bg-amber-100 text-amber-700 border-amber-200", icon: <TrendingUp size={11} /> },
    cold: { label: "Cold", color: "bg-blue-100 text-blue-700 border-blue-200", icon: <TrendingDown size={11} /> },
  };
  const { label, color, icon } = map[tier];
  return (
    <span className={cn("inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border", color)}>
      {icon} {label}
    </span>
  );
}

// ─── Coin buyer modal ─────────────────────────────────────────────────────────
function BuyCoinsModal({
  product,
  pricePerCoinINR,
  pricePerCoinUSD,
  coinCurrency,
  coinCostNote,
  onClose,
  onSuccess,
}: {
  product: "drip_iq" | "campaign";
  pricePerCoinINR: number;
  pricePerCoinUSD: number;
  coinCurrency: "INR" | "USD";
  coinCostNote: string;
  onClose: () => void;
  onSuccess: (coins: number) => void;
}) {
  const [coins, setCoins] = useState(100);
  const minCoins = 100;
  const [buying, setBuying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // POST /drip-iq/coins/buy  or  POST /campaigns/coins/buy
  const endpoint = product === "drip_iq" ? "/drip-iq/coins/buy" : "/campaigns/coins/buy";
  // POST /drip-iq/coins/verify-razorpay  or  POST /campaigns/coins/verify-razorpay
  const verifyEndpoint = product === "drip_iq" ? "/drip-iq/coins/verify-razorpay" : "/campaigns/coins/verify-razorpay";

  const displayCost = coinCurrency === "INR"
    ? `₹${(coins * pricePerCoinINR).toFixed(0)}`
    : `$${(coins * pricePerCoinUSD).toFixed(2)}`;
  const displayRate = coinCurrency === "INR"
    ? `₹${pricePerCoinINR} per coin`
    : `$${pricePerCoinUSD} per coin`;

  const handleBuy = async () => {
    setBuying(true);
    setError(null);
    try {
      const { data, error: err } = await apiFetch<any>(endpoint, {
        method: "POST",
        body: { coins },
      });
      if (err || !data) throw new Error(err ?? "Failed to create order");

      if (data.provider === "stripe" && data.checkout_url) {
        window.location.href = data.checkout_url;
        return;
      }

      if (data.provider === "razorpay") {
        const Razorpay = (window as any).Razorpay;
        if (!Razorpay) throw new Error("Razorpay SDK not loaded");

        const rzp = new Razorpay({
          key: data.razorpay_key_id,
          order_id: data.order_id,
          amount: data.amount,
          currency: "INR",
          name: "DripLink",
          description: `${coins} ${product === "drip_iq" ? "DripIQ" : "Campaign"} Coins`,
          handler: async (response: any) => {
            const { data: vData, error: vErr } = await apiFetch<any>(verifyEndpoint, {
              method: "POST",
              body: {
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                purchase_id: data.purchase_id,
              },
            });
            if (!vErr && vData?.credited) {
              onSuccess(coins);
              onClose();
            }
          },
          prefill: {},
          theme: { color: "#7C3AED" },
        });
        rzp.open();
      }
    } catch (e: any) {
      setError(e.message ?? "Something went wrong");
    } finally {
      setBuying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-[var(--surface)] rounded-2xl border border-[var(--border)] w-full max-w-sm p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <Coins size={18} className="text-[var(--accent)]" />
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
              Buy {product === "drip_iq" ? "DripIQ" : "Campaign"} Coins
            </h2>
          </div>
          <button onClick={onClose} className="text-[var(--text-muted)] hover:text-[var(--text-primary)]">
            <X size={18} />
          </button>
        </div>

        <p className="text-[13px] text-[var(--text-secondary)] mb-5">{coinCostNote}</p>

        {/* Coin counter */}
        <div className="flex items-center justify-between bg-[var(--surface-2)] rounded-xl p-4 mb-4">
          <button
            onClick={() => setCoins(Math.max(minCoins, coins - 10))}
            className="w-9 h-9 rounded-full border border-[var(--border)] flex items-center justify-center hover:bg-[var(--surface)] transition-colors"
          >
            <Minus size={16} />
          </button>
          <div className="text-center">
            <input
              type="number"
              min={minCoins}
              max={100000}
              value={coins}
              onChange={(e) => {
                const val = parseInt(e.target.value);
                if (!isNaN(val)) setCoins(Math.min(100000, Math.max(minCoins, val)));
              }}
              className="w-24 text-[28px] font-bold text-center text-[var(--text-primary)] bg-transparent border-none outline-none focus:outline-none"
            />
            <p className="text-[12px] text-[var(--text-muted)]">coins</p>
          </div>
          <button
            onClick={() => setCoins(Math.min(100000, coins + 10))}
            className="w-9 h-9 rounded-full border border-[var(--border)] flex items-center justify-center hover:bg-[var(--surface)] transition-colors"
          >
            <Plus size={16} />
          </button>
        </div>

        {/* Quick amounts */}
        <div className="flex gap-2 mb-5">
          {[100, 200, 500, 1000].map((n) => (
            <button
              key={n}
              onClick={() => setCoins(n)}
              className={cn(
                "flex-1 py-1.5 rounded-lg text-[12px] font-medium border transition-colors",
                coins === n
                  ? "bg-[var(--accent)] text-white border-[var(--accent)]"
                  : "border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--accent)]"
              )}
            >
              {n}
            </button>
          ))}
        </div>

        {/* Price preview */}
        <div className="bg-[var(--accent-dim)] rounded-xl p-3 mb-5">
          <div className="flex justify-between text-[13px]">
            <span className="text-[var(--text-secondary)]">
              {coinCurrency === "INR" ? "Total (INR)" : "Total (USD)"}
            </span>
            <span className="font-semibold text-[var(--accent-hover)]">{displayCost}</span>
          </div>
          <div className="flex justify-between text-[13px] mt-1 text-[var(--text-muted)]">
            <span>{displayRate}</span>
            <span>{coins} coins</span>
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 text-red-600 text-[13px] mb-3">
            <AlertCircle size={14} /> {error}
          </div>
        )}

        <Button onClick={handleBuy} disabled={buying} className="w-full">
          {buying ? <Loader2 size={16} className="animate-spin mr-2" /> : <Coins size={16} className="mr-2" />}
          Buy {coins} Coins
        </Button>
      </div>
    </div>
  );
}


// ─── Coin Purchase History Modal ──────────────────────────────────────────────
function CoinPurchaseHistoryModal({
  product,
  onClose,
}: {
  product: "drip_iq" | "campaign";
  onClose: () => void;
}) {
  const [purchases, setPurchases] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);

  const endpoint = product === "drip_iq" ? "/drip-iq/coins/purchases" : "/campaigns/coins/purchases";

  const load = useCallback(async (p: number) => {
    setLoading(true);
    const { data } = await apiFetch<any>(`${endpoint}?page=${p}&limit=10`);
    if (data) {
      setPurchases((prev) => p === 1 ? data.items : [...prev, ...data.items]);
      setTotal(data.total);
    }
    setLoading(false);
  }, [endpoint]);

  useEffect(() => { load(1); }, [load]);

  const formatAmount = (amount: number, currency: string) => {
    if (currency === "INR") return `₹${(amount / 100).toFixed(0)}`;
    return `$${(amount / 100).toFixed(2)}`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-[var(--surface)] rounded-2xl border border-[var(--border)] w-full max-w-sm p-6 shadow-2xl max-h-[80vh] flex flex-col">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <Coins size={18} className="text-[var(--accent)]" />
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
              Purchase History
            </h2>
          </div>
          <button onClick={onClose} className="text-[var(--text-muted)] hover:text-[var(--text-primary)]">
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-2">
          {loading && purchases.length === 0 ? (
            <div className="flex items-center justify-center h-24">
              <Loader2 size={20} className="animate-spin text-[var(--accent)]" />
            </div>
          ) : purchases.length === 0 ? (
            <div className="text-center py-10 text-[var(--text-muted)]">
              <Coins size={28} className="mx-auto mb-2 opacity-30" />
              <p className="text-[13px]">No purchases yet</p>
            </div>
          ) : (
            purchases.map((p) => (
              <div key={p.id} className="flex items-center justify-between bg-[var(--surface-2)] rounded-xl px-4 py-3 border border-[var(--border)]">
                <div>
                  <p className="text-[13px] font-semibold text-[var(--text-primary)]">
                    {p.coins} coins
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {new Date(p.created_at).toLocaleDateString()} · {p.provider}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[13px] font-semibold text-[var(--text-primary)]">
                    {formatAmount(p.amount, p.currency)}
                  </p>
                  <span className={cn(
                    "text-[11px] font-medium",
                    p.status === "paid" ? "text-green-600" : "text-amber-500"
                  )}>
                    {p.status}
                  </span>
                </div>
              </div>
            ))
          )}

          {purchases.length < total && (
            <button
              onClick={() => { const next = page + 1; setPage(next); load(next); }}
              disabled={loading}
              className="w-full py-2.5 rounded-xl border border-[var(--border)] text-[13px] text-[var(--text-secondary)] hover:border-[var(--accent)] transition-colors"
            >
              {loading ? <Loader2 size={14} className="animate-spin mx-auto" /> : "Load more"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── DripIQ Lead Qualification Tab ───────────────────────────────────────────
function LeadQualificationTab({ refreshedCoins }: { refreshedCoins: number | null }) {
  const [dashboard, setDashboard] = useState<DripIQDashboard | null>(null);
  const [leads, setLeads] = useState<any[]>([]);
  const [tierFilter, setTierFilter] = useState<string>("all");
  const [loading, setLoading] = useState(true);
  const [showBuyModal, setShowBuyModal] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [selectedLead, setSelectedLead] = useState<any | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [coinCurrency, setCoinCurrency] = useState<"INR" | "USD">("INR");

  const fetchData = useCallback(async () => {
    setLoading(true);
    const [dashRes, leadsRes, coinsRes] = await Promise.all([
      apiFetch<DripIQDashboard>("/drip-iq/dashboard"),
      apiFetch<any>("/drip-iq/leads?page=1&limit=20"),
      apiFetch<any>("/drip-iq/coins"),
    ]);
    if (dashRes.data) setDashboard(dashRes.data);
    if (leadsRes.data?.items) {
      setLeads(leadsRes.data.items);
      setHasMore(leadsRes.data.total > leadsRes.data.items.length);
      setPage(1);
    }
    if (coinsRes.data?.currency) setCoinCurrency(coinsRes.data.currency);
    setLoading(false);
  }, []);

  const loadMore = useCallback(async () => {
    setLoadingMore(true);
    const nextPage = page + 1;
    const { data } = await apiFetch<any>(`/drip-iq/leads?page=${nextPage}&limit=20`);
    if (data?.items) {
      setLeads((prev) => [...prev, ...data.items]);
      setHasMore(leads.length + data.items.length < data.total);
      setPage(nextPage);
    }
    setLoadingMore(false);
  }, [page, leads.length]);

  useEffect(() => { fetchData(); }, [fetchData]);

  useEffect(() => {
    if (refreshedCoins !== null) {
      setDashboard((d) => d ? { ...d, coins_remaining: refreshedCoins } : d);
    }
  }, [refreshedCoins]);

  const filteredLeads = tierFilter === "all"
    ? leads
    : leads.filter((l) => l.tier === tierFilter);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-48">
        <Loader2 size={24} className="animate-spin text-[var(--accent)]" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Coin balance + buy */}
      <div className="flex items-center justify-between bg-[var(--surface-2)] rounded-xl p-4 border border-[var(--border)]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[var(--accent-dim)] flex items-center justify-center">
            <Coins size={18} className="text-[var(--accent)]" />
          </div>
          <div>
            <p className="text-[13px] text-[var(--text-muted)]">DripIQ Coins</p>
            <p className="text-[20px] font-bold text-[var(--text-primary)]">
              {dashboard?.coins_remaining ?? 0}
              <span className="text-[13px] font-normal text-[var(--text-muted)] ml-1">remaining</span>
            </p>
          </div>
        </div>
          <div className="text-right">
            <p className="text-[11px] text-[var(--text-muted)] mb-1.5">
              {dashboard?.coin_cost_per_lead ?? 15} coins per qualified lead
            </p>
            <div className="flex items-center gap-2 justify-end">
              <button
                onClick={() => setShowHistory(true)}
                className="text-[12px] text-[var(--text-muted)] hover:text-[var(--accent)] underline underline-offset-2"
              >
                History
              </button>
              <Button size="sm" onClick={() => setShowBuyModal(true)}>
                <Plus size={14} className="mr-1" /> Buy Coins
              </Button>
            </div>
          </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Total Qualified", value: dashboard?.total_qualified ?? 0, color: "text-[var(--text-primary)]" },
          { label: "Hot Leads 🔥", value: dashboard?.hot_count ?? 0, color: "text-red-600" },
          { label: "Warm Leads 🟡", value: dashboard?.warm_count ?? 0, color: "text-amber-600" },
        ].map((stat) => (
          <div key={stat.label} className="bg-[var(--surface-2)] rounded-xl p-4 border border-[var(--border)] text-center">
            <p className={cn("text-[22px] font-bold", stat.color)}>{stat.value}</p>
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{stat.label}</p>
          </div>
        ))}
      </div>

      {/* Filter tabs */}
      <div className="flex items-center gap-2">
        <div className="flex gap-2 flex-1">
        {[
          { id: "all", label: "All" },
          { id: "hot", label: "🔥 Hot" },
          { id: "warm", label: "🟡 Warm" },
          { id: "cold", label: "🔵 Cold" },
        ].map((f) => (
          <button
            key={f.id}
            onClick={() => setTierFilter(f.id)}
            className={cn(
              "px-3 py-1.5 rounded-lg text-[13px] font-medium transition-colors border",
              tierFilter === f.id
                ? "bg-[var(--accent)] text-white border-[var(--accent)]"
                : "border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--accent)]"
            )}
          >
            {f.label}
          </button>
        ))}
        </div>
          <button
            onClick={async () => {
              const params = tierFilter !== "all" ? `?tier=${tierFilter}` : "";
              const { data } = await apiFetch<string>(`/drip-iq/leads/export${params}`);
              if (!data) return;
              const blob = new Blob([data], { type: "text/csv" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = `drip-iq-leads${tierFilter !== "all" ? `-${tierFilter}` : ""}.csv`;
              a.click();
              URL.revokeObjectURL(url);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border)] text-[13px] font-medium text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors"
          >
            <Download size={13} />
            Export
          </button>
        </div>
      

      {/* Leads list */}
      {filteredLeads.length === 0 ? (
        <div className="bg-[var(--surface-2)] rounded-2xl border border-[var(--border)] p-6 text-center">
          <div className="w-14 h-14 rounded-2xl bg-[var(--accent-dim)] flex items-center justify-center mx-auto mb-4">
            <Brain size={26} className="text-[var(--accent)]" />
          </div>
          <p className="text-[15px] font-semibold text-[var(--text-primary)] mb-1">
            No qualified leads yet
          </p>
          <p className="text-[13px] text-[var(--text-secondary)] leading-5 mb-6">
            DripIQ automatically qualifies your Instagram DMs. Here's how to get started:
          </p>

          {/* Steps */}
          <div className="text-left space-y-4 mb-5 px-2">
            {[
              { step: "1", text: "Go to Settings tab and enable DripIQ" },
              { step: "2", text: "Add your qualification questions (e.g. budget, timeline)" },
              { step: "3", text: "Set up an AutoDM automation — DripIQ triggers when someone replies" },
              { step: "4", text: "Your first lead costs 15 coins — you already have them for free 🎉" },
            ].map(({ step, text }) => (
              <div key={step} className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-[var(--accent)] text-white text-[11px] font-bold flex items-center justify-center flex-shrink-0 mt-0.5">
                  {step}
                </span>

                <p className="text-[13px] text-[var(--text-secondary)] leading-5">
                  {text}
                </p>
              </div>
            ))}
          </div>

          <Button onClick={() => {
            const settingsTab = document.querySelector("[data-tab='settings']") as HTMLElement;
            settingsTab?.click();
          }}>
            Go to Settings
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredLeads.map((lead) => (
            <div
              key={lead.id}
              onClick={() => setSelectedLead(lead)}
              className="bg-[var(--surface-2)] rounded-xl p-4 border border-[var(--border)] flex items-center justify-between gap-4 cursor-pointer hover:border-[var(--accent)] transition-colors"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <p className="text-[14px] font-semibold text-[var(--text-primary)] truncate">
                    @{lead.follower_username}
                  </p>
                  <TierBadge tier={lead.tier} />
                </div>
                <div className="flex items-center gap-3 text-[12px] text-[var(--text-muted)]">
                  <span>Score: <strong className="text-[var(--text-primary)]">{lead.score}/100</strong></span>
                  {lead.answers && Object.keys(lead.answers).length > 0 && (
                    <span>{Object.keys(lead.answers).length} answers</span>
                  )}
                </div>
              </div>
              <ChevronRight size={16} className="text-[var(--text-muted)] flex-shrink-0" />
            </div>
          ))}
        </div>
      )}

      {hasMore && (
        <button
          onClick={loadMore}
          disabled={loadingMore}
          className="w-full py-3 rounded-xl border border-[var(--border)] text-[13px] font-medium text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors flex items-center justify-center gap-2"
        >
          {loadingMore
            ? <><Loader2 size={14} className="animate-spin" /> Loading...</>
            : "Load more leads"
          }
        </button>
      )}

      {selectedLead && (
        <LeadDetailModal
          lead={selectedLead}
          onClose={() => setSelectedLead(null)}
          onStatusChange={(id, status) => {
            setLeads((prev) => prev.map((l) => l.id === id ? { ...l, status } : l));
          }}
        />
      )}

      {showBuyModal && (
        <BuyCoinsModal
          product="drip_iq"
          pricePerCoinINR={2}
          pricePerCoinUSD={0.10}
          coinCurrency={coinCurrency}
          coinCostNote="15 coins are deducted per completed qualification conversation."
          onClose={() => setShowBuyModal(false)}
          onSuccess={(added) => {
            setDashboard((d) => d ? { ...d, coins_remaining: d.coins_remaining + added } : d);
          }}
        />
      )}

      {showHistory && (
        <CoinPurchaseHistoryModal
          product="drip_iq"
          onClose={() => setShowHistory(false)}
        />
      )}
    </div>
  );
}

// ─── AI Campaign Generator Tab ────────────────────────────────────────────────
function CampaignGeneratorTab({ refreshedCoins }: { refreshedCoins: number | null }) {
  const [coinBalance, setCoinBalance] = useState(0);
  const [coinCostPerCampaign, setCoinCostPerCampaign] = useState(10);
  const [coinCurrency, setCoinCurrency] = useState<"INR" | "USD">("INR");
  const [description, setDescription] = useState("");
  const [generating, setGenerating] = useState(false);
  const [applying, setApplying] = useState(false);
  const [campaign, setCampaign] = useState<GeneratedCampaign | null>(null);
  const [campaignId, setCampaignId] = useState<string | null>(null);
  const [applyResult, setApplyResult] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pastCampaigns, setPastCampaigns] = useState<any[]>([]);
  const [showBuyModal, setShowBuyModal] = useState(false);
  const [editedCampaign, setEditedCampaign] = useState<GeneratedCampaign | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [followUpEnabled, setFollowUpEnabled] = useState(false);


  useEffect(() => {
    if (refreshedCoins !== null) setCoinBalance(refreshedCoins);
  }, [refreshedCoins]);

  useEffect(() => {
    // GET /campaigns/coins
    apiFetch<any>("/campaigns/coins").then(({ data }) => {
      if (data) {
        setCoinBalance(data.balance);
        setCoinCostPerCampaign(data.coin_cost_per_campaign);
        if (data.currency) setCoinCurrency(data.currency);
      }
    });
    // GET /campaigns
    apiFetch<any>("/campaigns").then(({ data }) => {
      if (data?.items) setPastCampaigns(data.items);
    });
  }, []);

  const handleGenerate = async () => {
    if (!description.trim()) return;
    setGenerating(true);
    setError(null);
    setCampaign(null);
    setApplyResult(null);

    // POST /campaigns/generate  body: { description }
    const { data, error: err } = await apiFetch<any>("/campaigns/generate", {
      method: "POST",
      body: { description },
    });

    setGenerating(false);
    if (err || !data) {
      setError(err ?? "Generation failed");
      return;
    }
    setCampaignId(data.id);
    setCampaign(data.campaign);
    setEditedCampaign(data.campaign);
  };

  const handleApply = async () => {
    if (!campaignId || !editedCampaign) return;
    if (coinBalance < coinCostPerCampaign) {
      setShowBuyModal(true);
      return;
    }
    setApplying(true);
    setError(null);

    // POST /campaigns/{id}/apply  body: {}
    const { data, error: err } = await apiFetch<any>(`/campaigns/${campaignId}/apply`, {
      method: "POST",
      body: { send_follow_up: followUpEnabled },
    });

    setApplying(false);
    if (err || !data) {
      setError(err ?? "Apply failed");
      return;
    }
    setApplyResult(data);
    setCoinBalance((b) => Math.max(0, b - coinCostPerCampaign));
  };

  const copyText = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(null), 2000);
  };

  return (
    <div className="space-y-5">
      {/* Coin balance */}
      <div className="flex items-center justify-between bg-[var(--surface-2)] rounded-xl p-4 border border-[var(--border)]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[var(--accent-dim)] flex items-center justify-center">
            <Coins size={18} className="text-[var(--accent)]" />
          </div>
          <div>
            <p className="text-[13px] text-[var(--text-muted)]">Campaign Coins</p>
            <p className="text-[20px] font-bold text-[var(--text-primary)]">
              {coinBalance}
              <span className="text-[13px] font-normal text-[var(--text-muted)] ml-1">remaining</span>
            </p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-[11px] text-[var(--text-muted)] mb-1.5">
            {coinCostPerCampaign} coins per campaign applied
          </p>
          <Button size="sm" onClick={() => setShowBuyModal(true)}>
            <Plus size={14} className="mr-1" /> Buy Coins
          </Button>
        </div>
      </div>

      {/* Generator input */}
      <div className="bg-[var(--surface-2)] rounded-xl p-5 border border-[var(--border)]">
        <h3 className="text-[14px] font-semibold text-[var(--text-primary)] mb-1">
          Describe your product or promotion
        </h3>
        <p className="text-[12px] text-[var(--text-muted)] mb-3">
          Be specific — include price, target audience, and timing if relevant.
        </p>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={`Example: "I'm launching a 6-week online Punjabi cooking class for working women, ₹2,999 lifetime access, starting this Sunday. I post Reels about Indian recipes."`}
          rows={4}
          className="w-full bg-[var(--surface)] border border-[var(--border)] rounded-xl px-4 py-3 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] resize-none"
        />
        <div className="flex items-center justify-between mt-3">
          <p className="text-[12px] text-[var(--text-muted)]">
            Preview is free. Coins are only deducted when you apply the campaign.
          </p>
          <Button onClick={handleGenerate} disabled={generating || !description.trim()}>
            {generating
              ? <><Loader2 size={14} className="animate-spin mr-2" />Generating...</>
              : <><Sparkles size={14} className="mr-2" />Generate Campaign</>
            }
          </Button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl p-3 text-red-700 text-[13px]">
          <AlertCircle size={15} /> {error}
        </div>
      )}

      {/* Apply success */}
      {applyResult && (
        <div className="bg-green-50 border border-green-200 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <CheckCircle size={16} className="text-green-600" />
            <p className="text-[14px] font-semibold text-green-800">Campaign Applied!</p>
          </div>
          <p className="text-[13px] text-green-700">
            {applyResult.automations_created} automations created
            {applyResult.bio_updated && " · Bio page updated"}
            {applyResult.faq_updated && " · AI Concierge updated"}
          </p>
          {applyResult.skipped?.length > 0 && (
            <ul className="mt-2 space-y-0.5">
              {applyResult.skipped.map((s: string, i: number) => (
                <li key={i} className="text-[12px] text-green-600">• {s}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Generated campaign preview */}
      {editedCampaign && !applyResult && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
              {editedCampaign.campaign_name}
            </h3>
            <Badge variant="success">Preview — free to edit</Badge>
          </div>

          {/* Keywords */}
          <CampaignSection title="Keywords" icon={<Zap size={14} />}>
            <div className="flex flex-wrap gap-2">
              {editedCampaign.keywords.map((kw) => (
                <span key={kw} className="px-3 py-1 bg-[var(--accent-dim)] text-[var(--accent-hover)] rounded-full text-[13px] font-medium">
                  {kw}
                </span>
              ))}
            </div>
          </CampaignSection>

          {/* AutoDM */}
          <CampaignSection title="AutoDM Message" icon={<ChevronRight size={14} />}>
            <EditableField
              value={editedCampaign.autodm_message}
              onChange={(v) => setEditedCampaign({ ...editedCampaign, autodm_message: v })}
              onCopy={() => copyText(editedCampaign.autodm_message, "autodm")}
              copied={copied === "autodm"}
              maxLength={160}
            />
          </CampaignSection>

          
          {/* Follow-up */}
          <CampaignSection title="Follow-up Message (24h)" icon={<RefreshCw size={14} />}>
            <div className="flex items-center justify-between mb-3">
              <p className="text-[12px] text-[var(--text-muted)]">
                Auto-send this 24h after the initial DM if no reply
              </p>
              <Toggle
                checked={followUpEnabled}
                onChange={setFollowUpEnabled}
              />
            </div>
            {followUpEnabled && (
              <EditableField
                value={editedCampaign.follow_up_message}
                onChange={(v) => setEditedCampaign({ ...editedCampaign, follow_up_message: v })}
                onCopy={() => copyText(editedCampaign.follow_up_message, "followup")}
                copied={copied === "followup"}
                maxLength={160}
              />
            )}
          </CampaignSection>

          {/* Bio page */}
          <CampaignSection title="Bio Page" icon={<Sparkles size={14} />}>
            <div className="space-y-2">
              {[
                { label: "Title", key: "display_name" as const, max: 60 },
                { label: "Bio", key: "bio" as const, max: 150 },
                { label: "CTA Button", key: "cta" as const, max: 30 },
              ].map(({ label, key, max }) => (
                <div key={key}>
                  <p className="text-[11px] text-[var(--text-muted)] mb-1">{label}</p>
                  <input
                    type="text"
                    value={editedCampaign.bio_page[key]}
                    onChange={(e) => setEditedCampaign({
                      ...editedCampaign,
                      bio_page: { ...editedCampaign.bio_page, [key]: e.target.value }
                    })}
                    maxLength={max}
                    className="w-full bg-[var(--surface)] border border-[var(--border)] rounded-lg px-3 py-2 text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>
              ))}
            </div>
          </CampaignSection>

          {/* Lead form fields */}
          <CampaignSection title="Lead Form Fields" icon={<Brain size={14} />}>
            <div className="flex flex-wrap gap-2">
              {editedCampaign.lead_form_fields.map((f) => (
                <span key={f} className="px-3 py-1 bg-[var(--surface)] border border-[var(--border)] rounded-full text-[13px] text-[var(--text-secondary)]">
                  {f}
                </span>
              ))}
            </div>
          </CampaignSection>

          {/* Apply button */}
          <div className="bg-[var(--surface-2)] rounded-xl p-4 border border-[var(--border)] flex items-center justify-between">
            <div>
              <p className="text-[13px] font-medium text-[var(--text-primary)]">Ready to launch?</p>
              <p className="text-[12px] text-[var(--text-muted)]">
                This will use {coinCostPerCampaign} campaign coins · {coinBalance} remaining
              </p>
            </div>
            <Button onClick={handleApply} disabled={applying}>
              {applying
                ? <><Loader2 size={14} className="animate-spin mr-2" />Applying...</>
                : <><Zap size={14} className="mr-2" />Apply Campaign</>
              }
            </Button>
          </div>
        </div>
      )}

      {/* Past campaigns */}
      {pastCampaigns.length > 0 && !editedCampaign && (
        <div>
          <h3 className="text-[13px] font-semibold text-[var(--text-muted)] mb-3 uppercase tracking-wide">
            Past Campaigns
          </h3>
          <div className="space-y-2">
            {pastCampaigns.map((c) => (
              <div key={c.id} className="flex items-center justify-between bg-[var(--surface-2)] rounded-xl px-4 py-3 border border-[var(--border)]">
                <div>
                  <p className="text-[13px] font-medium text-[var(--text-primary)]">{c.campaign_name ?? "Campaign"}</p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {new Date(c.created_at).toLocaleDateString()} · {c.status}
                  </p>
                </div>
                <Badge variant={c.status === "applied" ? "success" : "default"}>{c.status}</Badge>
              </div>
            ))}
          </div>
        </div>
      )}

      {showBuyModal && (
        <BuyCoinsModal
          product="campaign"
          pricePerCoinINR={2}
          pricePerCoinUSD={0.10}
          coinCurrency={coinCurrency}
          coinCostNote="10 coins are deducted when you apply a generated campaign."
          onClose={() => setShowBuyModal(false)}
          onSuccess={(added) => setCoinBalance((b) => b + added)}
        />
      )}
    </div>
  );
}

// ─── Helper: section wrapper ──────────────────────────────────────────────────
function CampaignSection({
  title,
  icon,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-[var(--surface-2)] rounded-xl p-4 border border-[var(--border)]">
      <div className="flex items-center gap-2 mb-3">
        <span className="text-[var(--accent)]">{icon}</span>
        <p className="text-[13px] font-semibold text-[var(--text-primary)]">{title}</p>
      </div>
      {children}
    </div>
  );
}

// ─── Helper: editable field with copy ────────────────────────────────────────
function EditableField({
  value,
  onChange,
  onCopy,
  copied,
  maxLength,
}: {
  value: string;
  onChange: (v: string) => void;
  onCopy: () => void;
  copied: boolean;
  maxLength?: number;
}) {
  return (
    <div className="relative">
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={maxLength}
        rows={3}
        className="w-full bg-[var(--surface)] border border-[var(--border)] rounded-xl px-3 py-2.5 text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] resize-none pr-10"
      />
      <button
        onClick={onCopy}
        className="absolute top-2 right-2 p-1.5 rounded-lg hover:bg-[var(--surface-2)] transition-colors"
      >
        {copied
          ? <CheckCircle size={14} className="text-green-500" />
          : <Copy size={14} className="text-[var(--text-muted)]" />
        }
      </button>
      {maxLength && (
        <p className="text-[11px] text-[var(--text-muted)] mt-1 text-right">
          {value.length}/{maxLength}
        </p>
      )}
    </div>
  );
}

function TypingIndicator() {
  return (
    <div className="flex items-center gap-1.5 px-3 py-2.5 bg-[var(--accent-dim)] rounded-xl w-fit border border-[var(--accent-glow)]">
      {[0, 1, 2].map((i) => (
        <motion.div
          key={i}
          style={{
            width: 7,
            height: 7,
            borderRadius: "50%",
            background: "var(--accent)",
          }}
          animate={{
            opacity: [0.3, 1, 0.3],
            y: [0, -4, 0],
          }}
          transition={{
            repeat: Infinity,
            duration: 0.8,
            delay: i * 0.18,
            ease: "easeInOut",
          }}
        />
      ))}
    </div>
  );
}


// ─── Lead Detail Modal ────────────────────────────────────────────────────────
function LeadDetailModal({ lead, onClose, onStatusChange }: { lead: any; onClose: () => void; onStatusChange: (id: string, status: string) => void }) {
  const [updating, setUpdating] = useState<string | null>(null);

  const handleStatus = async (status: string) => {
    setUpdating(status);
    const { error } = await apiFetch(`/drip-iq/leads/${lead.id}`, {
      method: "PATCH",
      body: { status },
    });
    setUpdating(null);
    if (!error) {
      onStatusChange(lead.id, status);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-[var(--surface)] rounded-2xl border border-[var(--border)] w-full max-w-md p-6 shadow-2xl max-h-[80vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <Brain size={18} className="text-[var(--accent)]" />
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
              @{lead.follower_username}
            </h2>
            <TierBadge tier={lead.tier} />
          </div>
          <button onClick={onClose} className="text-[var(--text-muted)] hover:text-[var(--text-primary)]">
            <X size={18} />
          </button>
        </div>

        {/* Score */}
        <div className="bg-[var(--surface-2)] rounded-xl p-4 border border-[var(--border)] mb-4 text-center">
          <p className="text-[36px] font-bold text-[var(--text-primary)]">{lead.score}<span className="text-[16px] text-[var(--text-muted)]">/100</span></p>
          <p className="text-[12px] text-[var(--text-muted)] mt-1">Lead Score</p>
        </div>

        {/* Q&A Answers */}
        {lead.answers && Object.keys(lead.answers).length > 0 && (
          <div className="mb-4">
            <p className="text-[12px] font-semibold text-[var(--text-muted)] uppercase tracking-wide mb-3">Answers</p>
            <div className="space-y-3">
              {Object.entries(lead.answers).map(([question, answer], i) => (
                <div key={i} className="bg-[var(--surface-2)] rounded-xl p-3 border border-[var(--border)]">
                  <p className="text-[12px] text-[var(--text-muted)] mb-1">{question}</p>
                  <p className="text-[13px] font-medium text-[var(--text-primary)]">{answer as string}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Full conversation */}
        {lead.conversation && lead.conversation.length > 0 && (
          <div>
            <p className="text-[12px] font-semibold text-[var(--text-muted)] uppercase tracking-wide mb-3">Full Conversation</p>
            <div className="space-y-2">
              {lead.conversation.map((msg: any, i: number) => (
                <div
                  key={i}
                  className={cn(
                    "rounded-xl px-3 py-2 text-[13px] max-w-[85%]",
                    msg.role === "assistant"
                      ? "bg-[var(--accent-dim)] text-[var(--accent-hover)] self-start"
                      : "bg-[var(--surface-2)] text-[var(--text-primary)] ml-auto border border-[var(--border)]"
                  )}
                >
                  {msg.content}
                </div>
              ))}
              {/* Show typing indicator if last message is from user — AI is still responding */}
              {lead.conversation[lead.conversation.length - 1]?.role === "user" && (
                <TypingIndicator />
              )}
            </div>
          </div>
        )}
        {/* Status actions */}
        <div className="flex gap-2 mt-5">
          {[
            { status: "contacted", label: "Mark Contacted", color: "border-blue-300 text-blue-600 hover:bg-blue-50" },
            { status: "converted", label: "Converted ✓", color: "border-green-300 text-green-600 hover:bg-green-50" },
            { status: "archived", label: "Archive", color: "border-[var(--border)] text-[var(--text-muted)] hover:bg-[var(--surface-2)]" },
          ].map(({ status, label, color }) => (
            <button
              key={status}
              onClick={() => handleStatus(status)}
              disabled={!!updating || lead.status === status}
              className={cn(
                "flex-1 py-2 rounded-xl border text-[12px] font-medium transition-colors disabled:opacity-40",
                color
              )}
            >
              {updating === status ? <Loader2 size={13} className="animate-spin mx-auto" /> : label}
            </button>
          ))}
        </div>

        <p className="text-[11px] text-[var(--text-muted)] mt-4">
          {new Date(lead.created_at).toLocaleDateString()}
        </p>
      </div>
    </div>
  );
}

// ─── DripIQ Settings Tab ──────────────────────────────────────────────────────
function DripIQSettingsTab() {
  const [settings, setSettings] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // local editable state
  const [isEnabled, setIsEnabled] = useState(false);
  const [tone, setTone] = useState<"friendly" | "formal" | "regional">("friendly");
  const [openingMsg, setOpeningMsg] = useState("");
  const [closingMsg, setClosingMsg] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [context, setContext] = useState("");
  const [questions, setQuestions] = useState<string[]>([""]);

  useEffect(() => {
    apiFetch<any>("/drip-iq/settings").then(({ data, error: err }) => {
      if (err || !data) { setError(err ?? "Failed to load settings"); setLoading(false); return; }
      setSettings(data);
      setIsEnabled(data.is_enabled ?? false);
      setTone(data.tone ?? "friendly");
      setOpeningMsg(data.opening_message ?? "");
      setClosingMsg(data.closing_message ?? "");
      setWhatsapp(data.whatsapp_number ?? "");
      setQuestions(data.questions?.length ? data.questions : [""]);
      setContext(data.context ?? "");
      setLoading(false);
    });
  }, []);

  const addQuestion = () => {
    if (questions.length < 8) setQuestions([...questions, ""]);
  };

  const removeQuestion = (i: number) => {
    setQuestions(questions.filter((_, idx) => idx !== i));
  };

  const updateQuestion = (i: number, val: string) => {
    const updated = [...questions];
    updated[i] = val;
    setQuestions(updated);
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    const { error: err } = await apiFetch("/drip-iq/settings", {
      method: "PUT",
      body: {
        is_enabled: isEnabled,
        tone,
        opening_message: openingMsg,
        closing_message: closingMsg,
        whatsapp_number: whatsapp || undefined,
        questions: questions.filter((q) => q.trim().length > 0),
        context: context.trim() || undefined,
      },
    });
    setSaving(false);
    if (err) { setError(err); return; }
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  if (loading) return (
    <div className="flex items-center justify-center h-48">
      <Loader2 size={24} className="animate-spin text-[var(--accent)]" />
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Enable toggle */}
      <div className="flex items-center justify-between bg-[var(--surface-2)] rounded-xl p-4 border border-[var(--border)]">
        <div>
          <p className="text-[14px] font-semibold text-[var(--text-primary)]">Enable DripIQ</p>
          <p className="text-[12px] text-[var(--text-muted)] mt-0.5">
            When enabled, inbound DMs from your automations will trigger AI qualification
          </p>
        </div>
          <Toggle checked={isEnabled} onChange={setIsEnabled} />
      </div>

      {/* Context / Niche */}
      <div className="bg-[var(--surface-2)] rounded-xl p-4 border border-[var(--border)]">
        <p className="text-[13px] font-semibold text-[var(--text-primary)] mb-1">Your Business Context</p>
          <p className="text-[11px] text-[var(--text-muted)] mb-2">
            Describe what you sell and who your target audience is. DripIQ uses this to filter out unrelated messages and save your coins — and it also unlocks qualification for direct DMs.
          </p>
          <textarea
            value={context}
            onChange={(e) => setContext(e.target.value)}
            maxLength={500}
            rows={3}
            placeholder={`Example: "I sell online Punjabi cooking classes for working women aged 25-40. My courses are priced at ₹2,999 and cover traditional recipes."`}
            className="w-full bg-[var(--surface)] border border-[var(--border)] rounded-xl px-3 py-2.5 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] resize-none"
          />
        <p className="text-[11px] text-[var(--text-muted)] text-right mt-1">{context.length}/500</p>
      </div>

      {/* Tone */}
      <div className="bg-[var(--surface-2)] rounded-xl p-4 border border-[var(--border)]">
        <p className="text-[13px] font-semibold text-[var(--text-primary)] mb-3">Conversation Tone</p>
        <div className="flex gap-2">
          {(["friendly", "formal", "regional"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTone(t)}
              className={cn(
                "flex-1 py-2 rounded-lg text-[13px] font-medium border capitalize transition-colors",
                tone === t
                  ? "bg-[var(--accent)] text-white border-[var(--accent)]"
                  : "border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--accent)]"
              )}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Opening message */}
      <div className="bg-[var(--surface-2)] rounded-xl p-4 border border-[var(--border)]">
        <p className="text-[13px] font-semibold text-[var(--text-primary)] mb-1">Opening Message</p>
        <p className="text-[11px] text-[var(--text-muted)] mb-2">Sent before the first question</p>
        <textarea
          value={openingMsg}
          onChange={(e) => setOpeningMsg(e.target.value)}
          maxLength={500}
          rows={2}
          className="w-full bg-[var(--surface)] border border-[var(--border)] rounded-xl px-3 py-2.5 text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] resize-none"
        />
        <p className="text-[11px] text-[var(--text-muted)] text-right mt-1">{openingMsg.length}/500</p>
      </div>

      {/* Questions */}
      <div className="bg-[var(--surface-2)] rounded-xl p-4 border border-[var(--border)]">
        <div className="flex items-center justify-between mb-3">
          <div>
            <p className="text-[13px] font-semibold text-[var(--text-primary)]">Qualification Questions</p>
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">Up to 8 questions, asked one by one</p>
          </div>
          {questions.length < 8 && (
            <button
              onClick={addQuestion}
              className="flex items-center gap-1 text-[12px] text-[var(--accent)] hover:underline"
            >
              <Plus size={13} /> Add
            </button>
          )}
        </div>
        <div className="space-y-2">
          {questions.map((q, i) => (
            <div key={i} className="flex gap-2 items-center">
              <span className="text-[11px] text-[var(--text-muted)] w-4 text-right">{i + 1}.</span>
              <input
                type="text"
                value={q}
                onChange={(e) => updateQuestion(i, e.target.value)}
                maxLength={200}
                placeholder={`Question ${i + 1}`}
                className="flex-1 bg-[var(--surface)] border border-[var(--border)] rounded-lg px-3 py-2 text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
              />
              {questions.length > 1 && (
                <button onClick={() => removeQuestion(i)} className="text-[var(--text-muted)] hover:text-red-500">
                  <X size={15} />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Closing message */}
      <div className="bg-[var(--surface-2)] rounded-xl p-4 border border-[var(--border)]">
        <p className="text-[13px] font-semibold text-[var(--text-primary)] mb-1">Closing Message</p>
        <p className="text-[11px] text-[var(--text-muted)] mb-2">Sent after the last question is answered</p>
        <textarea
          value={closingMsg}
          onChange={(e) => setClosingMsg(e.target.value)}
          maxLength={500}
          rows={2}
          className="w-full bg-[var(--surface)] border border-[var(--border)] rounded-xl px-3 py-2.5 text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] resize-none"
        />
        <p className="text-[11px] text-[var(--text-muted)] text-right mt-1">{closingMsg.length}/500</p>
      </div>

      {/* WhatsApp number */}
      <div className="bg-[var(--surface-2)] rounded-xl p-4 border border-[var(--border)]">
        <p className="text-[13px] font-semibold text-[var(--text-primary)] mb-1">WhatsApp Number (optional)</p>
        <p className="text-[11px] text-[var(--text-muted)] mb-2">Hot leads will be sent here via WhatsApp alert</p>
        <input
          type="text"
          value={whatsapp}
          onChange={(e) => setWhatsapp(e.target.value)}
          maxLength={20}
          placeholder="+919876543210"
          className="w-full bg-[var(--surface)] border border-[var(--border)] rounded-lg px-3 py-2 text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
        />
      </div>

      {error && (
        <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl p-3 text-red-700 text-[13px]">
          <AlertCircle size={15} /> {error}
        </div>
      )}

      <Button onClick={handleSave} disabled={saving} className="w-full">
        {saving
          ? <><Loader2 size={14} className="animate-spin mr-2" />Saving...</>
          : saved
          ? <><CheckCircle size={14} className="mr-2 text-green-500" />Saved!</>
          : "Save Settings"
        }
      </Button>
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────
export default function DripIQPage() {
  const [activeTab, setActiveTab] = useState<Tab>("leads");
  const [dripIQCoins, setDripIQCoins] = useState<number | null>(null);
  const [campaignCoins, setCampaignCoins] = useState<number | null>(null);
  const { profile } = useAuthStore();
  const { plan } = useAppStore();

  // Mark DripIQ as visited for the onboarding checklist
  useEffect(() => {
    localStorage.setItem("driplink_dripiq_visited", "1");
  }, []);

  // Handle Stripe redirect back after coin purchase
    useEffect(() => {
      const params = new URLSearchParams(window.location.search);
      const payment = params.get("payment");
      const tab = params.get("tab") as Tab | null;
      if (payment === "success") {
        if (tab) setActiveTab(tab);
        // Clean the URL
        window.history.replaceState({}, "", window.location.pathname);

        // Re-fetch fresh coin balances from API after Stripe redirect
        apiFetch<any>("/drip-iq/coins").then(({ data }) => {
          if (data) setDripIQCoins(data.balance);
        });
        apiFetch<any>("/campaigns/coins").then(({ data }) => {
          if (data) setCampaignCoins(data.balance);
        });
      }
    }, []);

  const canAccess = ALLOWED_PLANS.includes(profile?.plan ?? plan ?? "free");

  // ── Upgrade gate ────────────────────────────────────────────────────────────
  if (!canAccess) {
    return (
      <DashboardLayout title="DripIQ">
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="text-center max-w-sm">
            <div className="w-16 h-16 rounded-2xl bg-[var(--accent-dim)] flex items-center justify-center mx-auto mb-4">
              <Brain size={28} className="text-[var(--accent)]" />
            </div>
            <h2 className="text-[18px] font-bold text-[var(--text-primary)] mb-2">DripIQ</h2>
            <p className="text-[14px] text-[var(--text-secondary)] mb-5">
              AI Lead Qualification and Campaign Generator are available on DM Starter plan and above.
            </p>
            <p className="text-[12px] text-[var(--text-muted)] mb-5">
              🔒 Your coins are safe - they never expire and will be available as soon as you resubscribe.
            </p>
            <Button onClick={() => window.location.href = "/dashboard/settings?tab=billing"}>
              Upgrade Plan
            </Button>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  // ── Main layout ─────────────────────────────────────────────────────────────
  return (
    <DashboardLayout
      title="DripIQ"
      subtitle="AI-powered lead qualification and campaign generation"
    >
      <div className="max-w-2xl mx-auto pb-10">
        <div className="flex gap-1 bg-[var(--surface-2)] rounded-xl p-1 border border-[var(--border)] mb-6">
          <button
            onClick={() => setActiveTab("leads")}
            className={cn(
              "flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-[14px] font-medium transition-all",
              activeTab === "leads"
                ? "bg-[var(--surface)] text-[var(--text-primary)] shadow-sm border border-[var(--border)]"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            )}
          >
            <Brain size={15} />
            Lead Qualification
          </button>
          <button
            onClick={() => setActiveTab("campaigns")}
            className={cn(
              "flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-[14px] font-medium transition-all",
              activeTab === "campaigns"
                ? "bg-[var(--surface)] text-[var(--text-primary)] shadow-sm border border-[var(--border)]"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            )}
          >
            <Megaphone size={15} />
            Campaign Generator
          </button>
          <button
            data-tab="settings"
            onClick={() => setActiveTab("settings")}
            className={cn(
              "flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-[14px] font-medium transition-all",
              activeTab === "settings"
                ? "bg-[var(--surface)] text-[var(--text-primary)] shadow-sm border border-[var(--border)]"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            )}
          >
            <Zap size={15} />
            Settings
          </button>
        </div>

        {/* Tab content */}
        {activeTab === "leads" && <LeadQualificationTab refreshedCoins={dripIQCoins} />}
        {activeTab === "campaigns" && <CampaignGeneratorTab refreshedCoins={campaignCoins} />}
        {activeTab === "settings" && <DripIQSettingsTab />}
      </div>
    </DashboardLayout>
  );
}