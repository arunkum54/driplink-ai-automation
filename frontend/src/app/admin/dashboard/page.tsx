"use client";
import React, { useState, useEffect, useCallback } from "react";
import {
  Users, MessageSquare, CreditCard, Cpu,
  AlertTriangle, CheckCircle, RefreshCw, ArrowRight,
  TrendingUp, Activity, Zap, XCircle,
} from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn, formatRelative } from "@/lib/utils";
import { api } from "@/lib/api";
import { useRouter } from "next/navigation";

// ── Types ──────────────────────────────────────────────────────────────────────
interface LiveData {
  generated_at: string;
  active_users: { count: number; source: string; users: any[] };
  live_requests: {
    payments_last_minute: number;
    dms_last_minute: number;
    ai_requests: { last_minute: number; last_5_minutes: number; total_today: number };
  };
  queues: { total_active_jobs: number; total_failed_jobs: number; total_workers: number; queues: any[] };
  alerts: { counts: { critical: number; warning: number; info: number; total: number }; alerts: any[] };
  recent_errors: { total_last_hour: number; total_last_24h: number; errors: any[] };
  scheduler: any[];
  system_status: { status: "operational" | "degraded" | "critical"; reasons: string[] };
}

// ── Colours ────────────────────────────────────────────────────────────────────
const STATUS_COLORS = {
  operational: { text: "text-[var(--green)]",  bg: "bg-[var(--green-dim)]",  border: "border-[var(--green)]30",  dot: "bg-[var(--green)]"  },
  degraded:    { text: "text-[var(--yellow)]", bg: "bg-[var(--yellow-dim)]", border: "border-[var(--yellow)]30", dot: "bg-[var(--yellow)]" },
  critical:    { text: "text-[var(--orange)]", bg: "bg-[var(--orange-dim)]", border: "border-[var(--orange)]30", dot: "bg-[var(--orange)]" },
};

const ALERT_COLORS = {
  critical: { text: "text-[var(--orange)]", bg: "bg-[var(--orange-dim)]", border: "border-[var(--orange)]30" },
  warning:  { text: "text-[var(--yellow)]", bg: "bg-[var(--yellow-dim)]", border: "border-[var(--yellow)]30" },
  info:     { text: "text-[var(--accent)]",  bg: "bg-[var(--accent-dim)]",  border: "border-[var(--accent)]30"  },
};

// ── Metric card ────────────────────────────────────────────────────────────────
function MetricCard({
  label, value, sub, icon: Icon, color = "default",
}: {
  label: string; value: number | string; sub?: string;
  icon: React.ElementType; color?: "green" | "orange" | "accent" | "pink" | "yellow" | "default";
}) {
  const colors = {
    green:   "text-[var(--green)]",
    orange:  "text-[var(--orange)]",
    accent:  "text-[var(--accent)]",
    pink:    "text-[var(--pink)]",
    yellow:  "text-[var(--yellow)]",
    default: "text-[var(--text-primary)]",
  };
  return (
    <div className="p-4 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)]">
      <div className="flex items-center gap-2 mb-2">
        <Icon size={14} className="text-[var(--text-muted)]" />
        <span className="text-[11px] font-medium text-[var(--text-muted)] uppercase tracking-wide">{label}</span>
      </div>
      <p className={cn("text-[28px] font-bold leading-none mb-1", colors[color])}>{value}</p>
      {sub && <p className="text-[11px] text-[var(--text-muted)]">{sub}</p>}
    </div>
  );
}

// ── Page ───────────────────────────────────────────────────────────────────────
export default function AdminDashboardPage() {
  const router = useRouter();
  const [data, setData]           = useState<LiveData | null>(null);
  const [loading, setLoading]     = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true); else setRefreshing(true);
    const { data: d } = await api.admin.liveOps();
    if (d) { setData(d); setLastRefresh(new Date()); }
    setLoading(false); setRefreshing(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") load(true);
    }, 15_000);
    return () => clearInterval(interval);
  }, [autoRefresh, load]);

  const handleResolveAlert = async (alertId: string) => {
    await api.admin.resolveAlert(alertId);
    await load(true);
  };

  // ── Loading skeleton ─────────────────────────────────────────────────────────
  if (loading) {
    return (
      <AdminLayout title="Overview" subtitle="Platform health at a glance">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
          {[...Array(8)].map((_, i) => <Skeleton key={i} className="h-24 rounded-[var(--radius)]" />)}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {[...Array(2)].map((_, i) => <Skeleton key={i} className="h-64 rounded-[var(--radius)]" />)}
        </div>
      </AdminLayout>
    );
  }

  const status = data?.system_status?.status ?? "operational";
  const sc     = STATUS_COLORS[status];
  const criticalAlerts = (data?.alerts.alerts ?? []).filter((a: any) => a.level === "critical");
  const warningAlerts  = (data?.alerts.alerts ?? []).filter((a: any) => a.level === "warning");
  const infoAlerts     = (data?.alerts.alerts ?? []).filter((a: any) => a.level === "info");

  return (
    <AdminLayout title="Overview" subtitle="Platform health at a glance">

      {/* ── System status bar ────────────────────────────────────────────────── */}
      <div className={cn("flex items-center gap-3 p-3.5 rounded-[var(--radius)] border mb-4", sc.bg, sc.border)}>
        <span className={cn("w-2 h-2 rounded-full animate-pulse flex-shrink-0", sc.dot)} />
        <p className={cn("text-[13px] font-semibold flex-1", sc.text)}>
          {status === "operational"
            ? "All Systems Operational"
            : status === "degraded"
            ? "System Degraded — Check Live Ops"
            : "Critical — Immediate Action Required"}
        </p>
        <div className="flex items-center gap-2">
          {lastRefresh && (
            <span className="text-[11px] text-[var(--text-muted)]">
              Updated {formatRelative(lastRefresh.toISOString())}
            </span>
          )}
          <button
            onClick={() => setAutoRefresh(!autoRefresh)}
            className={cn(
              "text-[11px] px-2 py-1 rounded-[6px] border font-medium transition-all",
              autoRefresh
                ? "bg-[var(--accent-dim)] border-[var(--accent)]30 text-[var(--accent)]"
                : "border-[var(--border)] text-[var(--text-muted)]"
            )}
          >
            {autoRefresh ? "Auto ✓" : "Auto"}
          </button>
          <button
            onClick={() => load(true)}
            className="p-1.5 rounded-[8px] hover:bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-all"
          >
            <RefreshCw size={13} className={refreshing ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {/* Status degradation reasons */}
      {(data?.system_status.reasons ?? []).length > 0 && (
        <div className="mb-4 space-y-1.5">
          {data!.system_status.reasons.map((r, i) => (
            <div key={i} className="flex items-center gap-2 p-2.5 bg-[var(--orange-dim)] border border-[var(--orange)]20 rounded-[var(--radius-sm)]">
              <AlertTriangle size={12} className="text-[var(--orange)] flex-shrink-0" />
              <p className="text-[12px] text-[var(--orange)]">{r}</p>
            </div>
          ))}
        </div>
      )}

      {/* ── 8 KPI metric cards ───────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <MetricCard
          label="Active Users"
          value={data?.active_users.count ?? 0}
          sub="Last 5 minutes"
          icon={Users}
          color="accent"
        />
        <MetricCard
          label="DMs / min"
          value={data?.live_requests.dms_last_minute ?? 0}
          sub="AutoDMs delivered"
          icon={MessageSquare}
          color="green"
        />
        <MetricCard
          label="Payments / min"
          value={data?.live_requests.payments_last_minute ?? 0}
          sub="Successful"
          icon={CreditCard}
          color="pink"
        />
        <MetricCard
          label="AI / min"
          value={data?.live_requests.ai_requests.last_minute ?? 0}
          sub={`${data?.live_requests.ai_requests.total_today ?? 0} today`}
          icon={Cpu}
          color="orange"
        />
        <MetricCard
          label="Active Jobs"
          value={data?.queues.total_active_jobs ?? 0}
          sub="Running now"
          icon={Activity}
        />
        <MetricCard
          label="Failed Jobs"
          value={data?.queues.total_failed_jobs ?? 0}
          sub={data?.queues.total_failed_jobs === 0 ? "All clear" : "Need attention"}
          icon={XCircle}
          color={data?.queues.total_failed_jobs ? "orange" : "default"}
        />
        <MetricCard
          label="Workers"
          value={data?.queues.total_workers ?? 0}
          sub="Queue workers"
          icon={Zap}
        />
        <MetricCard
          label="Errors / hr"
          value={data?.recent_errors.total_last_hour ?? 0}
          sub={`${data?.recent_errors.total_last_24h ?? 0} in 24h`}
          icon={AlertTriangle}
          color={(data?.recent_errors.total_last_hour ?? 0) >= 10 ? "orange" : "default"}
        />
      </div>

      {/* ── Two-column: Alerts + Error summary ───────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">

        {/* Active Alerts */}
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)] p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-[13px] font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <AlertTriangle size={14} className="text-[var(--orange)]" /> Active Alerts
            </h3>
            <div className="flex gap-1.5">
              {data?.alerts.counts.critical ? (
                <Badge variant="danger">{data.alerts.counts.critical} critical</Badge>
              ) : null}
              {data?.alerts.counts.warning ? (
                <Badge variant="warning">{data.alerts.counts.warning} warn</Badge>
              ) : null}
            </div>
          </div>

          {(data?.alerts.alerts ?? []).length === 0 ? (
            <div className="text-center py-8">
              <CheckCircle size={24} className="text-[var(--green)] mx-auto mb-2" />
              <p className="text-[12px] text-[var(--text-muted)]">No active alerts</p>
            </div>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {/* Critical first, then warning, then info */}
              {[...criticalAlerts, ...warningAlerts, ...infoAlerts].map((alert: any) => {
                const ac = ALERT_COLORS[alert.level as keyof typeof ALERT_COLORS] ?? ALERT_COLORS.info;
                return (
                  <div key={alert.id} className={cn("p-3 rounded-[var(--radius-sm)] border", ac.bg, ac.border)}>
                    <div className="flex items-start gap-2">
                      <AlertTriangle size={12} className={cn("flex-shrink-0 mt-0.5", ac.text)} />
                      <div className="flex-1 min-w-0">
                        <p className={cn("text-[12px] font-semibold", ac.text)}>{alert.title}</p>
                        <p className="text-[11px] text-[var(--text-muted)] mt-0.5 line-clamp-2">{alert.message}</p>
                        <p className="text-[10px] text-[var(--text-muted)] mt-1">{formatRelative(alert.created_at)}</p>
                      </div>
                      <button
                        onClick={() => handleResolveAlert(alert.id)}
                        className="text-[10px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] flex-shrink-0 px-2 py-0.5 border border-[var(--border)] rounded-[6px] hover:bg-[var(--surface-2)] transition-all"
                      >
                        Resolve
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Error summary — counts only, link to live-ops for full list */}
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)] p-4 flex flex-col">
          <h3 className="text-[13px] font-semibold text-[var(--text-primary)] mb-3 flex items-center gap-2">
            <XCircle size={14} className="text-[var(--orange)]" /> Error Summary
          </h3>

          <div className="grid grid-cols-2 gap-3 mb-4">
            <div className="p-3 bg-[var(--surface-2)] rounded-[var(--radius-sm)] border border-[var(--border)]">
              <p className={cn("text-[24px] font-bold leading-none mb-1",
                (data?.recent_errors.total_last_hour ?? 0) >= 10 ? "text-[var(--orange)]" : "text-[var(--text-primary)]"
              )}>
                {data?.recent_errors.total_last_hour ?? 0}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">Errors last hour</p>
            </div>
            <div className="p-3 bg-[var(--surface-2)] rounded-[var(--radius-sm)] border border-[var(--border)]">
              <p className="text-[24px] font-bold leading-none mb-1 text-[var(--text-primary)]">
                {data?.recent_errors.total_last_24h ?? 0}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">Errors last 24h</p>
            </div>
          </div>

          {/* Last 3 errors as a quick peek */}
          <div className="space-y-2 flex-1">
            {(data?.recent_errors.errors ?? []).length === 0 ? (
              <div className="flex items-center gap-2 py-3">
                <CheckCircle size={14} className="text-[var(--green)]" />
                <p className="text-[12px] text-[var(--text-muted)]">No errors logged recently</p>
              </div>
            ) : (
              (data?.recent_errors.errors ?? []).slice(0, 3).map((err: any) => (
                <div key={err.id} className="flex items-start gap-2 p-2 bg-[var(--surface-2)] rounded-[8px] border border-[var(--border)]">
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-mono text-[var(--orange)] truncate">{err.source}</p>
                    <p className="text-[11px] text-[var(--text-secondary)] line-clamp-1 mt-0.5">{err.message}</p>
                  </div>
                  <span className="text-[10px] text-[var(--text-muted)] flex-shrink-0">{formatRelative(err.created_at)}</span>
                </div>
              ))
            )}
          </div>

          <button
            onClick={() => router.push("/admin/live-ops")}
            className="mt-3 flex items-center gap-1.5 text-[12px] font-medium text-[var(--accent)] hover:text-[var(--accent-hover)] transition-colors"
          >
            View full error log & queue details <ArrowRight size={13} />
          </button>
        </div>
      </div>

      {/* ── Queue status — counts only, no job drill-down (that's in Live Ops) ─ */}
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)] p-4 mb-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-[13px] font-semibold text-[var(--text-primary)] flex items-center gap-2">
            <Activity size={14} className="text-[var(--accent)]" /> Queue Status
          </h3>
          <button
            onClick={() => router.push("/admin/live-ops")}
            className="flex items-center gap-1 text-[11px] text-[var(--accent)] hover:text-[var(--accent-hover)] transition-colors"
          >
            Full drill-down <ArrowRight size={11} />
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(data?.queues.queues ?? []).map((q: any) => (
            <div key={q.name} className="p-3 bg-[var(--surface-2)] rounded-[var(--radius-sm)] border border-[var(--border)]">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[12px] font-medium text-[var(--text-primary)]">{q.name}</span>
                <Badge variant={q.status === "ok" ? "success" : q.status === "degraded" ? "warning" : "danger"} dot>
                  {q.status}
                </Badge>
              </div>
              {q.jobs && (
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { k: "waiting", label: "Waiting", v: q.jobs.waiting },
                    { k: "active",  label: "Active",  v: q.jobs.active  },
                    { k: "failed",  label: "Failed",  v: q.jobs.failed  },
                  ].map((stat) => (
                    <div key={stat.k} className="text-center p-1.5 bg-[var(--surface)] rounded-[6px]">
                      <p className={cn("text-[15px] font-bold",
                        stat.k === "failed" && stat.v > 0 ? "text-[var(--orange)]" :
                        stat.k === "active" && stat.v > 0 ? "text-[var(--green)]"  : "text-[var(--text-primary)]"
                      )}>{stat.v}</p>
                      <p className="text-[10px] text-[var(--text-muted)]">{stat.label}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* ── Active users pill list ────────────────────────────────────────────── */}
      {(data?.active_users.users ?? []).length > 0 && (
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)] p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-[13px] font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <Users size={14} className="text-[var(--accent)]" /> Active Users ({data?.active_users.count})
              <span className="text-[11px] font-normal text-[var(--text-muted)]">via {data?.active_users.source}</span>
            </h3>
            <button
              onClick={() => router.push("/admin/live-ops")}
              className="flex items-center gap-1 text-[11px] text-[var(--accent)] hover:text-[var(--accent-hover)] transition-colors"
            >
              Full table <ArrowRight size={11} />
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {(data?.active_users.users ?? []).slice(0, 12).map((u: any) => (
              <div key={u.userId} className="flex items-center gap-1.5 px-2.5 py-1.5 bg-[var(--surface-2)] rounded-full border border-[var(--border)]">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--green)] animate-pulse" />
                <span className="text-[11px] text-[var(--text-secondary)] font-mono">{u.userId.slice(0, 8)}</span>
                {u.path && <span className="text-[10px] text-[var(--text-muted)]">· {u.path}</span>}
              </div>
            ))}
            {(data?.active_users.users ?? []).length > 12 && (
              <button
                onClick={() => router.push("/admin/live-ops")}
                className="flex items-center gap-1 px-2.5 py-1.5 text-[11px] text-[var(--accent)] bg-[var(--accent-dim)] rounded-full border border-[var(--accent)]30"
              >
                +{(data?.active_users.users ?? []).length - 12} more
              </button>
            )}
          </div>
        </div>
      )}

    </AdminLayout>
  );
}