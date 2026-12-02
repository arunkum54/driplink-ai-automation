"use client";
import React, { useState, useEffect, useCallback } from "react";
import {
  Gift, Copy, Check, Share2, TrendingUp, Users, Clock, MessageCircle, ExternalLink,
  ChevronRight, Sparkles, AlertCircle, Coins

} from "lucide-react";
import {
  FaInstagram,
  FaLinkedin,
  FaLinkedinIn,
  FaWhatsapp,
  FaTwitter,
} from "react-icons/fa";
import { DashboardLayout } from "@/components/dashboard/DashboardLayout";
import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { StatCard } from "@/components/dashboard/StatCard";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn, formatRelative } from "@/lib/utils";
import { api } from "@/lib/api";

interface ReferralData {
  referral_code: string;
  referral_url: string;
  stats: {
    total_referrals: number;
    successful_referrals: number;
    pending_referrals: number;
    free_months_earned: number;
    free_months_applied: number;
  };
  referrals: Array<{
    id: string;
    status: "pending" | "rewarded" | "fraud" | "expired";
    free_months_earned: number;
    created_at: string;
    converted_at: string | null;
  }>;
  share_links: {
    whatsapp: string;
    twitter: string;
    linkedin: string;
    instagram: string;
  };
}


interface WalletBatch {
  id: string;
  coins: number;
  coins_remaining: number;
  currency: string;
  status: string;
  earned_at: string;
  expires_at: string;
  days_left: number | null;
  is_expiring_soon: boolean;
}

interface WalletInfo {
  total_coins: number;
  inr_coins: number;
  usd_coins: number;
  inr_value: string;
  usd_value: string;
  expiring_soon: any[];
  history: WalletBatch[];
}


const STATUS_CONFIG = {
  pending: { label: "Pending", variant: "warning" as const },
  rewarded: { label: "Rewarded", variant: "success" as const },
  fraud: { label: "Flagged", variant: "danger" as const },
  expired: { label: "Expired", variant: "default" as const },
};

export default function ReferralsPage() {
  const [data, setData] = useState<ReferralData | null>(null);
  const [wallet, setWallet] = useState<WalletInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      api.myReferrals(),
      api.referralWallet(),
    ]).then(([{ data: d, error: e }, { data: w }]) => {
      if (e) setError(e);
      else setData(d as ReferralData);
      if (w) setWallet(w);
      setLoading(false);
    });
  }, []);

  const handleCopy = useCallback(async () => {
    if (!data?.referral_url) return;
    await navigator.clipboard.writeText(data.referral_url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [data?.referral_url]);

  if (loading) {
    return (
      <DashboardLayout title="Referrals" subtitle="Earn coins by referring creators — use them to pay for your plan">
        <div className="space-y-4">
          <Skeleton className="h-48 rounded-[var(--radius)]" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-[var(--radius)]" />)}
          </div>
          <Skeleton className="h-64 rounded-[var(--radius)]" />
        </div>
      </DashboardLayout>
    );
  }

  if (error) {
    return (
      <DashboardLayout title="Referrals" subtitle="Earn coins by referring creators — use them to pay for your plan">
        <Card className="flex flex-col items-center justify-center py-12 text-center">
          <AlertCircle size={32} className="text-[var(--orange)] mb-3" />
          <p className="text-[14px] font-medium text-[var(--text-primary)]">Could not load referral data</p>
          <p className="text-[13px] text-[var(--text-muted)] mt-1">{error}</p>
          <Button className="mt-4" onClick={() => window.location.reload()} size="sm" variant="secondary">
            Retry
          </Button>
        </Card>
      </DashboardLayout>
    );
  }

  const { referral_code, referral_url, stats, referrals, share_links } = data!;

  return (
    <DashboardLayout title="Referrals" subtitle="Earn coins by referring creators — use them to pay for your plan">

      {/* Hero card — referral link */}
      <div className="mb-4 p-5 rounded-[var(--radius)] bg-gradient-to-br from-[var(--accent-dim)] via-[var(--surface)] to-[var(--pink-dim)] border border-[var(--accent)]30 relative overflow-hidden">
        <div className="absolute inset-0 opacity-5 pointer-events-none"
          style={{ backgroundImage: "radial-gradient(circle at 80% 20%, var(--accent) 0%, transparent 50%)" }} />
        <div className="relative">
          <div className="flex items-center gap-2 mb-1">
            <Gift size={16} className="text-[var(--accent)]" />
            <span className="text-[12px] font-semibold text-[var(--accent-hover)] uppercase tracking-wide">
              Your Referral Link
            </span>
          </div>
          <p className="text-[13px] text-[var(--text-muted)] mb-3">
            Share this link. When someone buys a plan, you get <strong className="text-[var(--text-primary)]">coins worth 50% of their plan price</strong> — spend them on your next plan.
          </p>

          {/* Link box */}
          <div className="flex items-center gap-2 p-3 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius-sm)]">
            <span className="flex-1 text-[13px] text-[var(--text-secondary)] font-mono truncate">
              {referral_url}
            </span>
            <button
              onClick={handleCopy}
              className="flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-[var(--accent)] text-white text-[12px] font-medium hover:bg-[var(--accent-hover)] transition-colors"
            >
              {copied ? <Check size={12} /> : <Copy size={12} />}
              {copied ? "Copied!" : "Copy"}
            </button>
          </div>

          {/* Code badge */}
          <div className="flex items-center gap-2 mt-3">
            <span className="text-[12px] text-[var(--text-muted)]">Your code:</span>
            <span className="font-mono text-[14px] font-bold text-[var(--accent)] tracking-widest">
              {referral_code}
            </span>
          </div>
        </div>
      </div>

      {/* Stats grid — 2 cols on mobile, 4 on desktop */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <StatCard label="Total Referrals" value={stats.total_referrals} change={0} color="accent" icon={<Users size={18} />} />
        <StatCard label="Successful" value={stats.successful_referrals} change={0} color="green"    icon={<Check size={18} />} />
        <StatCard label="Pending" value={stats.pending_referrals} change={0} color="yellow"     icon={<Clock size={18} />} />
        <StatCard label="Coins Earned" value={wallet?.total_coins ?? 0} change={0} suffix=" coins" color="pink" icon={<Coins size={18} />} />
      </div>

{/* Referral Wallet */}
{wallet && (
  <div className="mb-4 space-y-3">

    {/* Balance card */}
    <div className="p-4 bg-[var(--surface-2)] border border-[var(--border)] rounded-[var(--radius)]">
      <div className="flex items-center gap-2 mb-3">
        <Coins size={16} className="text-[var(--accent)]" />
        <p className="text-[13px] font-semibold text-[var(--text-primary)]">Referral Wallet</p>
      </div>
      <div className="flex gap-4">
        {wallet.inr_coins > 0 && (
          <div>
            <p className="text-[22px] font-bold text-[var(--text-primary)]">₹{wallet.inr_value}</p>
            <p className="text-[11px] text-[var(--text-muted)]">{wallet.inr_coins} coins · India</p>
          </div>
        )}
        {wallet.usd_coins > 0 && (
          <div>
            <p className="text-[22px] font-bold text-[var(--text-primary)]">${wallet.usd_value}</p>
            <p className="text-[11px] text-[var(--text-muted)]">{wallet.usd_coins} coins · International</p>
          </div>
        )}
        {wallet.total_coins === 0 && (
          <p className="text-[13px] text-[var(--text-muted)]">No coins yet. Refer someone to earn!</p>
        )}
      </div>
      {wallet.total_coins > 0 && (
        <p className="text-[11px] text-[var(--text-muted)] mt-2">
          Use at checkout when buying a plan · 2 coins = ₹1 / $1
        </p>
      )}
    </div>

    {/* Expiring soon warning */}
    {wallet.expiring_soon.length > 0 && (
      <div className="p-3 bg-amber-50 border border-amber-200 rounded-[var(--radius)] flex items-start gap-2">
        <AlertCircle size={15} className="text-amber-600 flex-shrink-0 mt-0.5" />
        <div>
          <p className="text-[13px] font-semibold text-amber-800">Coins expiring soon</p>
          {wallet.expiring_soon.map((b) => (
            <p key={b.id} className="text-[12px] text-amber-700">
              {b.coins_remaining} {b.currency} coins expire in {b.days_left} day{b.days_left !== 1 ? "s" : ""}
            </p>
          ))}
        </div>
      </div>
    )}

    {/* Wallet history */}
    {wallet.history.length > 0 && (
      <div className="bg-[var(--surface-2)] border border-[var(--border)] rounded-[var(--radius)] overflow-hidden">
        <p className="text-[12px] font-semibold text-[var(--text-muted)] uppercase tracking-wide px-4 pt-4 pb-2">
          Coin History
        </p>
        <div className="divide-y divide-[var(--border)]">
          {wallet.history.map((b) => (
            <div key={b.id} className="flex items-center justify-between px-4 py-3">
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-[13px] font-medium text-[var(--text-primary)]">
                    {b.coins} {b.currency} coins earned
                  </p>
                  {b.is_expiring_soon && (
                    <span className="text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full font-medium">
                      Expiring soon
                    </span>
                  )}
                  {b.status === "expired" && (
                    <span className="text-[10px] bg-red-100 text-red-600 px-1.5 py-0.5 rounded-full font-medium">
                      Expired
                    </span>
                  )}
                  {b.status === "exhausted" && (
                    <span className="text-[10px] bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded-full font-medium">
                      Used
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Earned {new Date(b.earned_at).toLocaleDateString()}
                  {b.status === "expired"
                    ? ` · Expired ${new Date(b.expires_at).toLocaleDateString()}`
                    : b.days_left !== null
                    ? ` · ${b.days_left}d left`
                    : ""}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[13px] font-semibold text-[var(--text-primary)]">
                  {b.coins_remaining}/{b.coins} left
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {b.currency === "INR" ? `₹${(b.coins_remaining / 2).toFixed(0)}` : `$${(b.coins_remaining / 2).toFixed(2)}`} value
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    )}
  </div>
)}

      {/* Share via */}
      <Card className="mb-4">
        <CardHeader>
          <CardTitle>Share via</CardTitle>
        </CardHeader>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            {
              label: "WhatsApp",
              href: share_links.whatsapp,
              icon: <FaWhatsapp size={18} />,
              color: "hover:bg-[#25D36622] hover:border-[#25D366] hover:text-[#25D366]",
            },
            {
              label: "X / Twitter",
              href: share_links.twitter,
              icon: <FaTwitter size={18} />,
              color: "hover:bg-[#1DA1F222] hover:border-[#1DA1F2] hover:text-[#1DA1F2]",
            },
            {
              label: "LinkedIn",
              href: share_links.linkedin,
              icon: <FaLinkedin size={18} />,
              color: "hover:bg-[#0077B622] hover:border-[#0077B6] hover:text-[#0077B6]",
            },
            {
              label: "Copy for IG",
              href: "#",
              icon: <FaInstagram size={18} />,
              color: "hover:bg-[var(--pink-dim)] hover:border-[var(--pink)] hover:text-[var(--pink)]",
              onClick: handleCopy,
            },
          ].map((item) => (
            <a
              key={item.label}
              href={item.onClick ? "#" : item.href}
              target={item.onClick ? undefined : "_blank"}
              rel="noreferrer"
              onClick={item.onClick ? (e) => { e.preventDefault(); item.onClick?.(); } : undefined}
              className={cn(
                "flex flex-col items-center gap-2 p-3 rounded-[var(--radius-sm)] border border-[var(--border)] text-[var(--text-secondary)] transition-all duration-200 cursor-pointer",
                item.color
              )}
            >
              {item.icon}
              <span className="text-[11px] font-medium">{item.label}</span>
            </a>
          ))}
        </div>
      </Card>

      {/* How it works */}
      <Card className="mb-4">
        <CardHeader>
          <CardTitle>How it works</CardTitle>
        </CardHeader>
        <div className="space-y-0">
          {[
            { step: "1", title: "Share your link", desc: "Send your referral link to fellow creators" },
            { step: "2", title: "They sign up & subscribe", desc: "Your referral pays for any DripLink plan" },
            { step: "3", title: "You earn coins", desc: "Worth 50% of their plan price — use at checkout to pay for your plan" },
            { step: "4", title: "No limit", desc: "Refer 12 creators → 1 full free year" },
          ].map((item, i, arr) => (
            <div key={item.step} className={cn("flex items-start gap-4 py-3", i < arr.length - 1 && "border-b border-[var(--border-subtle)]")}>
              <div className="w-7 h-7 rounded-full bg-[var(--accent-dim)] flex items-center justify-center text-[12px] font-bold text-[var(--accent)] flex-shrink-0 mt-0.5">
                {item.step}
              </div>
              <div>
                <p className="text-[13px] font-semibold text-[var(--text-primary)]">{item.title}</p>
                <p className="text-[12px] text-[var(--text-muted)]">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Referral history */}
      <Card>
        <CardHeader>
          <CardTitle>Referral History</CardTitle>
          <Badge variant="default">{referrals.length} total</Badge>
        </CardHeader>

        {referrals.length === 0 ? (
          <div className="text-center py-8">
            <Users size={32} className="mx-auto text-[var(--text-muted)] mb-3" />
            <p className="text-[14px] font-medium text-[var(--text-primary)]">No referrals yet</p>
            <p className="text-[12px] text-[var(--text-muted)] mt-1">Share your link above to get started</p>
          </div>
        ) : (
          <div className="space-y-0 -mx-5">
            {referrals.map((r, i) => {
              const cfg = STATUS_CONFIG[r.status] ?? STATUS_CONFIG.pending;
              return (
                <div
                  key={r.id}
                  className={cn(
                    "flex items-center gap-3 px-5 py-3",
                    i < referrals.length - 1 && "border-b border-[var(--border-subtle)]"
                  )}
                >
                  <div className="w-8 h-8 rounded-full bg-[var(--surface-2)] flex items-center justify-center flex-shrink-0">
                    <Users size={14} className="text-[var(--text-muted)]" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-medium text-[var(--text-primary)]">
                      Referral #{r.id.slice(0, 8)}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {formatRelative(r.created_at)}
                      {r.converted_at && ` · Converted ${formatRelative(r.converted_at)}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {r.status === "rewarded" && (
                      <span className="text-[11px] font-semibold text-[var(--green)]">
                        +coins
                      </span>
                    )}
                    <Badge variant={cfg.variant}>{cfg.label}</Badge>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </DashboardLayout>
  );
}
