"use client";
import React from "react";
import {
  MessageCircle, Users, MousePointerClick, Zap, Bot, TrendingUp,
  ArrowRight, Clock, CheckCircle2, AlertCircle, Sparkles,CheckCircle, X
} from "lucide-react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from "recharts";
import { DashboardLayout } from "@/components/dashboard/DashboardLayout";
import { StatCard } from "@/components/dashboard/StatCard";
import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Avatar } from "@/components/ui/Avatar";
import { UpgradeGate } from "@/components/ui/UpgradeGate";
import { UsageMeter } from "@/components/ui/UsageMeter";
import {LoadingSpinner} from "@/components/ui/LoadingSpinner";
import { mockStats, mockDmAnalytics, mockAutomations, mockAIConversations, mockPlans } from "@/lib/mock-data";
import { formatNumber } from "@/lib/utils";
import { useAppStore } from "@/lib/store";
import { useAuthStore } from "@/lib/auth-store";
import { useFeature } from "@/components/ui/UpgradeGate";
import { PLAN_LIMITS } from "@/lib/plans";
import Link from "next/link";
import { useEffect, useState } from "react"; 
import { api } from "@/lib/api"; 
import { useSearchParams } from "next/navigation";
import { OnboardingChecklist } from "@/components/dashboard/OnboardingChecklist";


interface TooltipPayloadItem {
  name: string;
  value: number;
  color: string;
}

const CustomTooltip = ({ active, payload, label }: { active?: boolean; payload?: TooltipPayloadItem[]; label?: string }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-[var(--surface-3)] border border-[var(--border)] rounded-[var(--radius-sm)] p-3 text-[12px]">
      <p className="text-[var(--text-muted)] mb-2 font-medium">{label}</p>
      {payload.map((entry, i) => (
        <div key={i} className="flex items-center gap-2 mb-1">
          <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: entry.color }} />
          <span className="text-[var(--text-secondary)]">{entry.name}:</span>
          <span className="text-[var(--text-primary)] font-semibold">{formatNumber(entry.value)}</span>
        </div>
      ))}
    </div>
  );
};

export default function DashboardPage() {
  const { plan, isPreviewingPlan } = useAppStore();
  const { profile, loading, igAccounts } = useAuthStore();
  const currentPlan = mockPlans.find((p) => p.id === plan)!;
  const limits = PLAN_LIMITS[plan];
  const hasAiConcierge = useFeature("aiConcierge");
  const hasAutomations = useFeature("automations");

  const displayName = profile?.display_name || "Creator";
  const primaryIg = igAccounts.find((a) => a.is_primary) ?? igAccounts[0];

  const isIgConnected = igAccounts.length > 0 && !isPreviewingPlan;

  // ADD — real data state (only populated when IG is connected)
  const [stats, setStats]               = useState(mockStats);
  const [dmAnalytics, setDmAnalytics]   = useState(mockDmAnalytics);
  const [automations, setAutomations]   = useState(mockAutomations);
  const [aiConvos, setAiConvos]         = useState(mockAIConversations);

  const searchParams = useSearchParams();
  const [paymentBanner, setPaymentBanner] = useState<"success" | null>(null);

  useEffect(() => {
    if (searchParams.get("payment") === "success") {
      setPaymentBanner("success");
      // Clean the URL so refresh doesn't re-show it
      window.history.replaceState({}, "", "/dashboard");
    }
  }, [searchParams]);

  // ADD — fetch real data once IG is connected
  useEffect(() => {
    if (!isIgConnected) return;
    api.analyticsOverview().then(({ data }) => { if (data) setStats(data); });
    api.analyticsTimeline("14d").then(({ data }) => { if (data) setDmAnalytics(data); });
    api.automationsList().then(({ data }) => { if (data?.items) setAutomations(data.items); });
    api.aiConversations("limit=4").then(({ data }) => { if (data?.items) setAiConvos(data.items); });
      // Google OAuth referral attribution — ref comes via callback URL
    const ref = searchParams.get("ref") || localStorage.getItem("driplink_ref");
    if (ref) {
      api.linkReferred(ref).catch(() => {});
      localStorage.removeItem("driplink_ref");
      window.history.replaceState({}, "", "/dashboard");
    }
  }, [isIgConnected]);

  if (loading || !profile) return <LoadingSpinner />;

  return (
    <DashboardLayout title="Overview" subtitle="Your Instagram Growth OS">
      {/* Preview mode banner — shown when IG not connected */}
      {!isIgConnected && (
        <div className="mb-4 flex items-center gap-2.5 px-4 py-2.5 rounded-[var(--radius)] bg-[var(--accent-dim)] border border-[var(--accent)]40 text-[12px] text-[var(--accent-hover)]">
          <span>👁️</span>
          <span><strong>Preview mode</strong> — sample data shown. Connect Instagram above to see your real stats.</span>
        </div>
      )}

      {/* Onboarding checklist — hidden once all steps complete or dismissed */}
      <OnboardingChecklist />

      {/* Welcome banner — real plan + real IG handle */}
      <div className="mb-5 bg-gradient-to-r from-[var(--accent-dim)] to-[var(--pink-dim)] border border-[var(--accent)]30 rounded-[var(--radius)] p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-[var(--accent)] flex items-center justify-center text-white flex-shrink-0">
            <CheckCircle2 size={18} />
          </div>
          <div>
            <p className="text-[14px] font-semibold text-[var(--text-primary)]">
              Welcome back, {displayName} · {currentPlan.name} plan {plan === "agency" || plan === "creator_pro" ? "🎉" : ""}
            </p>
            <p className="text-[12px] text-[var(--text-muted)]">
              {primaryIg
                ? `@${primaryIg.ig_username} · ${primaryIg.follower_count.toLocaleString()} followers`
                : "No Instagram account connected yet"}
            </p>
          </div>
        </div>
        {plan !== "agency" && (
          <Link href="/dashboard/settings?tab=billing">
            <Button size="sm" variant="secondary" icon={<Sparkles size={14} />} iconRight={<ArrowRight size={14} />}>
              Upgrade plan
            </Button>
          </Link>
        )}
      </div>

      {/* Usage meters strip */}
      <Card className="mb-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <UsageMeter label="DMs this month" used={stats.dmsSent} limit={limits.maxDmsPerMonth} />
          <UsageMeter
            label="Keyword triggers"
            used={automations.filter((a) => a.active).length}
            limit={limits.maxTriggers}
          />
          <UsageMeter label="AI DM replies" used={hasAiConcierge ? stats.aiReplies : 0} limit={limits.maxAiRepliesPerMonth} />
        </div>
      </Card>

      {paymentBanner === "success" && (
        <div className="flex items-center gap-3 p-4 bg-[var(--green-dim)] border border-[var(--green)] rounded-[var(--radius)] mb-4">
          <CheckCircle size={18} className="text-[var(--green)] flex-shrink-0" />
          <div>
            <p className="text-[14px] font-semibold text-[var(--green)]">Plan activated successfully!</p>
            <p className="text-[12px] text-[var(--text-muted)] mt-0.5">Your new plan is live. All features are now unlocked.</p>
          </div>
          <button onClick={() => setPaymentBanner(null)} className="ml-auto text-[var(--text-muted)] hover:text-[var(--text-primary)]">
            <X size={16} />
          </button>
        </div>
      )}

      {/* Stats grid */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 mb-6">
        <StatCard
          label="DMs Sent"
          value={stats.dmsSent}
          change={stats.dmsSentChange}
          icon={<MessageCircle size={17} />}
          color="var(--accent)"
          description="This month"
        />
        <UpgradeGate feature="leadCapture" mode="blur" size="sm">
          <StatCard
            label="Leads Captured"
            value={stats.leads}
            change={stats.leadsChange}
            icon={<Users size={17} />}
            color="var(--green)"
            description="Emails + phones"
          />
        </UpgradeGate>
        <UpgradeGate feature="linkInBio" mode="blur" size="sm">
          <StatCard
            label="Link Clicks"
            value={stats.clicks}
            change={stats.clicksChange}
            icon={<MousePointerClick size={17} />}
            color="var(--pink)"
            description="Bio page visits"
          />
        </UpgradeGate>
        <StatCard
          label="Active Rules"
          value={hasAutomations ? automations.filter(a => a.active).length : 0}
          icon={<Zap size={17} />}
          color="var(--yellow)"
          description="AutoDM triggers"
        />
        <UpgradeGate feature="aiConcierge" mode="blur" size="sm">
          <StatCard
            label="AI Replies"
            value={stats.aiReplies}
            change={stats.aiRepliesChange}
            icon={<Bot size={17} />}
            color="var(--orange)"
            description="Automated answers"
          />
        </UpgradeGate>
        <UpgradeGate feature="analytics" mode="blur" size="sm">
          <StatCard
            label="Conversion"
            value={stats.conversion}
            change={stats.conversionChange}
            suffix="%"
            icon={<TrendingUp size={17} />}
            color="var(--accent)"
            description="Click → lead rate"
          />
        </UpgradeGate>
      </div>

      {/* Chart + Activity row */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 mb-4">
        {/* Chart */}
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>DM Performance</CardTitle>
            <div className="flex items-center gap-2">
              <Badge variant="default">Last 14 days</Badge>
            </div>
          </CardHeader>
          <UpgradeGate feature="analytics" mode="blur">
            <div className="h-52 -mx-1">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dmAnalytics} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
                  <defs>
                    <linearGradient id="gradDms" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#7C5CFC" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#7C5CFC" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gradLeads" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#22D07A" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#22D07A" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="date" tick={{ fill: "var(--text-muted)", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: "var(--text-muted)", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<CustomTooltip />} cursor={{ stroke: "var(--border)", strokeWidth: 1 }} />
                  <Legend
                    iconType="circle" iconSize={8}
                    formatter={(v) => <span style={{ color: "var(--text-secondary)", fontSize: 12 }}>{v}</span>}
                  />
                  <Area type="monotone" dataKey="dms" name="DMs Sent" stroke="#7C5CFC" strokeWidth={2} fill="url(#gradDms)" dot={false} />
                  <Area type="monotone" dataKey="clicks" name="Clicks" stroke="#FF4D8F" strokeWidth={2} fill="none" dot={false} strokeDasharray="4 2" />
                  <Area type="monotone" dataKey="leads" name="Leads" stroke="#22D07A" strokeWidth={2} fill="url(#gradLeads)" dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </UpgradeGate>
        </Card>

        {/* AI conversations */}
        <Card>
          <CardHeader>
            <CardTitle>AI Concierge</CardTitle>
            {hasAiConcierge && (
              <Link href="/dashboard/ai">
                <Button size="sm" variant="ghost" iconRight={<ArrowRight size={13} />} className="text-[12px]">
                  View all
                </Button>
              </Link>
            )}
          </CardHeader>
          <UpgradeGate feature="aiConcierge" mode="blur" message="Available from Creator Pro onward">
            <div className="space-y-3">
              {aiConvos.slice(0, 4).map((conv) => (
                <div key={conv.id} className="flex items-start gap-3 p-2.5 rounded-[var(--radius-sm)] hover:bg-[var(--surface-2)] transition-colors">
                  <Avatar name={conv.follower.replace("@", "")} size="xs" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <span className="text-[12px] font-medium text-[var(--text-primary)] truncate">
                        {conv.follower}
                      </span>
                      {conv.status === "needs_review" && (
                        <AlertCircle size={12} className="text-[var(--yellow)] flex-shrink-0" />
                      )}
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] truncate">{conv.lastMessage}</p>
                  </div>
                  <span className="text-[10px] text-[var(--text-muted)] flex-shrink-0">{conv.time}</span>
                </div>
              ))}
            </div>
            <div className="mt-3 pt-3 border-t border-[var(--border)]">
              <UsageMeter label="Used this month" used={stats.aiReplies} limit={limits.maxAiRepliesPerMonth} />
            </div>
          </UpgradeGate>
        </Card>
      </div>

      {/* Active automations */}
      <Card>
        <CardHeader>
          <CardTitle>Active Automations</CardTitle>
          {hasAutomations && (
            <Link href="/dashboard/automations">
              <Button size="sm" variant="ghost" iconRight={<ArrowRight size={13} />} className="text-[12px]">
                Manage
              </Button>
            </Link>
          )}
        </CardHeader>
        <UpgradeGate feature="automations" mode="replace" message="AutoDM is available on DM Starter and above">
          <div className="overflow-x-auto -mx-1">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b border-[var(--border)]">
                  {["Keyword", "Post", "DMs Sent", "Queue", "Status"].map((h) => (
                    <th key={h} className="text-left px-3 pb-3 text-[12px] font-medium text-[var(--text-muted)]">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {automations.slice(0, 4).map((a) => (
                  <tr key={a.id} className="border-b border-[var(--border-subtle)] hover:bg-[var(--surface-2)] transition-colors">
                    <td className="px-3 py-3">
                      <code className="bg-[var(--accent-dim)] text-[var(--accent-hover)] px-2 py-0.5 rounded text-[12px] font-mono font-semibold">
                        {a.keyword}
                      </code>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2">
                        <span className="text-[var(--text-primary)] font-medium truncate max-w-[160px]">{a.post}</span>
                        <Badge variant="default" className="text-[10px] flex-shrink-0">{a.postType}</Badge>
                      </div>
                    </td>
                    <td className="px-3 py-3 font-semibold text-[var(--text-primary)]">
                      {formatNumber(a.dmsSent)}
                    </td>
                    <td className="px-3 py-3">
                      {a.queueRemaining > 0 ? (
                        <div className="flex items-center gap-1.5 text-[var(--yellow)]">
                          <Clock size={12} />
                          <span>{formatNumber(a.queueRemaining)} pending</span>
                        </div>
                      ) : (
                        <span className="text-[var(--text-muted)]">—</span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <Badge variant={a.active ? "success" : "default"} dot>
                        {a.active ? "Active" : "Paused"}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </UpgradeGate>
      </Card>
    </DashboardLayout>
  );
}