"use client";
import React, { useState, useEffect, useCallback } from "react";
import {
  Users, Cpu, Activity, AlertTriangle, CheckCircle,
  RefreshCw, XCircle, Clock, Zap, Plus, X,
  ChevronDown, ChevronUp, RotateCcw, Terminal,
} from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn, formatRelative } from "@/lib/utils";
import { api } from "@/lib/api";

// ── Types ──────────────────────────────────────────────────────────────────────
interface LiveData {
  generated_at: string;
  active_users: { count: number; source: string; users: Array<{ userId: string; path: string | null; lastSeenAt: string }> };
  live_requests: {
    payments_last_minute: number;
    dms_last_minute: number;
    ai_requests: { last_minute: number; last_5_minutes: number; total_today: number };
  };
  queues: {
    total_active_jobs: number;
    total_failed_jobs: number;
    total_workers: number;
    queues: Array<{
      name: string;
      status: "ok" | "degraded" | "down";
      jobs: { waiting: number; active: number; completed: number; failed: number; delayed: number; paused: number } | null;
      worker_count: number;
      active_jobs: Array<{ id: string | number; name: string; data: any; progress: number; started_at: number | undefined }>;
    }>;
  };
  alerts: { counts: { critical: number; warning: number; info: number; total: number }; alerts: any[] };
  recent_errors: { total_last_hour: number; total_last_24h: number; errors: any[] };
  scheduler: Array<{ name: string; intervalMs: number; lastRun?: string; lastError?: string }>;
  system_status: { status: "operational" | "degraded" | "critical"; reasons: string[] };
}

type AlertLevel = "info" | "warning" | "critical";

// ── Alert colours ──────────────────────────────────────────────────────────────
const ALERT_COLORS: Record<AlertLevel, { text: string; bg: string; border: string }> = {
  critical: { text: "text-[var(--orange)]", bg: "bg-[var(--orange-dim)]", border: "border-[var(--orange)]30" },
  warning:  { text: "text-[var(--yellow)]", bg: "bg-[var(--yellow-dim)]", border: "border-[var(--yellow)]30" },
  info:     { text: "text-[var(--accent)]",  bg: "bg-[var(--accent-dim)]",  border: "border-[var(--accent)]30"  },
};

// ── Section card wrapper ───────────────────────────────────────────────────────
function Section({
  title, icon: Icon, iconColor = "text-[var(--accent)]",
  badge, action, children,
}: {
  title: string;
  icon: React.ElementType;
  iconColor?: string;
  badge?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)] p-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-[13px] font-semibold text-[var(--text-primary)] flex items-center gap-2">
          <Icon size={14} className={iconColor} />
          {title}
          {badge}
        </h3>
        {action}
      </div>
      {children}
    </div>
  );
}

// ── Create Alert Modal ─────────────────────────────────────────────────────────
function CreateAlertModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [level, setLevel]       = useState<AlertLevel>("warning");
  const [category, setCategory] = useState("");
  const [title, setTitle]       = useState("");
  const [message, setMessage]   = useState("");
  const [saving, setSaving]     = useState(false);
  const [error, setError]       = useState<string | null>(null);

    const handleSubmit = async () => {
    if (!category.trim() || !title.trim() || !message.trim()) {
        setError("All fields are required.");
        return;
    }
    setSaving(true);
    setError(null);
    const { error: err } = await api.admin.createAlert({
        level,
        category: category.trim(),
        title: title.trim(),
        message: message.trim(),
    });
    setSaving(false);
    if (err) {
        setError(err);
        return;
    }
    onCreated();
    onClose();
    };

  const inputCls = "w-full px-3 py-2 text-[13px] bg-[var(--surface-2)] border border-[var(--border)] rounded-[var(--radius-sm)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] transition-colors";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)] p-5 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <h4 className="text-[14px] font-semibold text-[var(--text-primary)]">Create System Alert</h4>
          <button onClick={onClose} className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors">
            <X size={16} />
          </button>
        </div>

        <div className="space-y-3">
          {/* Level */}
          <div>
            <label className="block text-[11px] font-medium text-[var(--text-muted)] uppercase tracking-wide mb-1.5">Level</label>
            <div className="flex gap-2">
              {(["info", "warning", "critical"] as AlertLevel[]).map((l) => (
                <button
                  key={l}
                  onClick={() => setLevel(l)}
                  className={cn(
                    "flex-1 py-1.5 text-[12px] font-semibold rounded-[8px] border capitalize transition-all",
                    level === l
                      ? l === "critical"
                        ? "bg-[var(--orange-dim)] border-[var(--orange)]50 text-[var(--orange)]"
                        : l === "warning"
                        ? "bg-[var(--yellow-dim)] border-[var(--yellow)]50 text-[var(--yellow)]"
                        : "bg-[var(--accent-dim)] border-[var(--accent)]50 text-[var(--accent)]"
                      : "border-[var(--border)] text-[var(--text-muted)] hover:bg-[var(--surface-2)]"
                  )}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[var(--text-muted)] uppercase tracking-wide mb-1.5">Category</label>
            <input className={inputCls} value={category} onChange={(e) => setCategory(e.target.value)} placeholder="e.g. payments, queue, api" />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[var(--text-muted)] uppercase tracking-wide mb-1.5">Title</label>
            <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Short summary of the issue" />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[var(--text-muted)] uppercase tracking-wide mb-1.5">Message</label>
            <textarea
              className={cn(inputCls, "resize-none h-20")}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="What happened and what should be checked?"
            />
          </div>

          {error && (
            <p className="text-[12px] text-[var(--orange)] bg-[var(--orange-dim)] border border-[var(--orange)]20 rounded-[8px] px-3 py-2">
              {error}
            </p>
          )}
        </div>

        <div className="flex gap-2 mt-4">
          <Button variant="ghost" size="sm" onClick={onClose} className="flex-1">Cancel</Button>
          <Button variant="primary" size="sm" loading={saving} onClick={handleSubmit} className="flex-1">
            Create Alert
          </Button>
        </div>
      </div>
    </div>
  );
}

// ── Queue job row (expandable) ─────────────────────────────────────────────────
function ActiveJobRow({ job }: { job: { id: string | number; name: string; data: any; progress: number; started_at: number | undefined } }) {
  const [expanded, setExpanded] = useState(false);
  const startedAgo = job.started_at
    ? Math.round((Date.now() - job.started_at) / 1000)
    : null;

  return (
    <div className="bg-[var(--surface-2)] border border-[var(--border)] rounded-[8px] overflow-hidden">
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center gap-3 p-2.5 text-left hover:bg-[var(--surface)] transition-colors"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-[var(--green)] animate-pulse flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="text-[12px] font-mono text-[var(--text-primary)] truncate">{String(job.id).slice(0, 16)}</p>
          <p className="text-[10px] text-[var(--text-muted)]">{job.name}{startedAgo !== null ? ` · ${startedAgo}s ago` : ""}</p>
        </div>
        {/* Progress bar */}
        <div className="w-16 flex-shrink-0">
          <div className="h-1.5 bg-[var(--border)] rounded-full overflow-hidden">
            <div
              className="h-full bg-[var(--green)] rounded-full transition-all"
              style={{ width: `${job.progress ?? 0}%` }}
            />
          </div>
          <p className="text-[10px] text-[var(--text-muted)] text-right mt-0.5">{job.progress ?? 0}%</p>
        </div>
        {expanded ? <ChevronUp size={12} className="text-[var(--text-muted)] flex-shrink-0" /> : <ChevronDown size={12} className="text-[var(--text-muted)] flex-shrink-0" />}
      </button>
      {expanded && (
        <div className="px-3 pb-3 border-t border-[var(--border)]">
          <p className="text-[10px] font-medium text-[var(--text-muted)] uppercase tracking-wide mt-2 mb-1">Job Payload</p>
          <pre className="text-[11px] font-mono text-[var(--text-secondary)] bg-[var(--surface)] p-2 rounded-[6px] overflow-x-auto max-h-32 overflow-y-auto whitespace-pre-wrap break-all">
            {JSON.stringify(job.data, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}

// ── Page ───────────────────────────────────────────────────────────────────────
export default function AdminLiveOpsPage() {
  const [data, setData]               = useState<LiveData | null>(null);
  const [loading, setLoading]         = useState(true);
  const [refreshing, setRefreshing]   = useState(false);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [showCreateAlert, setShowCreateAlert] = useState(false);
  const [retrying, setRetrying]       = useState<string | null>(null);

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

  const handleRetryJob = async (jobId: string) => {
    setRetrying(jobId);
    await api.admin.retryJob(jobId);
    await load(true);
    setRetrying(null);
  };

  // ── Loading skeleton ─────────────────────────────────────────────────────────
  if (loading) {
    return (
      <AdminLayout title="Live Operations" subtitle="Real-time drill-down for queues, users, errors, and alerts">
        <div className="space-y-4">
          {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-48 rounded-[var(--radius)]" />)}
        </div>
      </AdminLayout>
    );
  }

  const criticalAlerts = (data?.alerts.alerts ?? []).filter((a: any) => a.level === "critical");
  const warningAlerts  = (data?.alerts.alerts ?? []).filter((a: any) => a.level === "warning");
  const infoAlerts     = (data?.alerts.alerts ?? []).filter((a: any) => a.level === "info");

  return (
    <AdminLayout title="Live Operations" subtitle="Real-time drill-down for queues, users, errors, and alerts">

      {/* ── Top bar: refresh controls ─────────────────────────────────────────── */}
      <div className="flex items-center gap-3 mb-4">
        {lastRefresh && (
          <span className="text-[11px] text-[var(--text-muted)]">
            Updated {formatRelative(lastRefresh.toISOString())}
          </span>
        )}
        <div className="flex gap-2 ml-auto">
          <button
            onClick={() => setAutoRefresh(!autoRefresh)}
            className={cn(
              "text-[11px] px-2.5 py-1.5 rounded-[8px] border font-medium transition-all",
              autoRefresh
                ? "bg-[var(--accent-dim)] border-[var(--accent)]30 text-[var(--accent)]"
                : "border-[var(--border)] text-[var(--text-muted)] hover:bg-[var(--surface-2)]"
            )}
          >
            {autoRefresh ? "Auto-refresh ✓" : "Auto-refresh"}
          </button>
          <button
            onClick={() => load(true)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] border border-[var(--border)] text-[11px] font-medium text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text-primary)] transition-all"
          >
            <RefreshCw size={12} className={refreshing ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>
      </div>

      {/* ── AI Requests — all 3 metrics ──────────────────────────────────────── */}
      <Section title="AI Requests" icon={Cpu} iconColor="text-[var(--orange)]">
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: "Last minute",   value: data?.live_requests.ai_requests.last_minute   ?? 0, highlight: true },
            { label: "Last 5 minutes", value: data?.live_requests.ai_requests.last_5_minutes ?? 0, highlight: false },
            { label: "Today total",   value: data?.live_requests.ai_requests.total_today   ?? 0, highlight: false },
          ].map(({ label, value, highlight }) => (
            <div key={label} className="p-3 bg-[var(--surface-2)] rounded-[var(--radius-sm)] border border-[var(--border)] text-center">
              <p className={cn("text-[28px] font-bold leading-none mb-1", highlight ? "text-[var(--orange)]" : "text-[var(--text-primary)]")}>
                {value}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">{label}</p>
            </div>
          ))}
        </div>
      </Section>

      {/* ── Active Alerts + Create Alert ─────────────────────────────────────── */}
      <div className="mt-4">
        <Section
          title="Active Alerts"
          icon={AlertTriangle}
          iconColor="text-[var(--orange)]"
          badge={
            <div className="flex gap-1.5 ml-2">
              {data?.alerts.counts.critical ? <Badge variant="danger">{data.alerts.counts.critical} critical</Badge> : null}
              {data?.alerts.counts.warning  ? <Badge variant="warning">{data.alerts.counts.warning} warn</Badge>    : null}
              {data?.alerts.counts.info     ? <Badge variant="info">{data.alerts.counts.info} info</Badge>          : null}
            </div>
          }
          action={
            <Button
              size="sm"
              variant="secondary"
              icon={<Plus size={13} />}
              onClick={() => setShowCreateAlert(true)}
            >
              Create Alert
            </Button>
          }
        >
          {(data?.alerts.alerts ?? []).length === 0 ? (
            <div className="text-center py-8">
              <CheckCircle size={28} className="text-[var(--green)] mx-auto mb-2" />
              <p className="text-[13px] font-medium text-[var(--text-primary)] mb-1">No active alerts</p>
              <p className="text-[12px] text-[var(--text-muted)]">All clear — nothing needs your attention right now.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {[...criticalAlerts, ...warningAlerts, ...infoAlerts].map((alert: any) => {
                const ac = ALERT_COLORS[alert.level as AlertLevel] ?? ALERT_COLORS.info;
                return (
                  <div key={alert.id} className={cn("p-3 rounded-[var(--radius-sm)] border", ac.bg, ac.border)}>
                    <div className="flex items-start gap-2">
                      <AlertTriangle size={12} className={cn("flex-shrink-0 mt-0.5", ac.text)} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className={cn("text-[12px] font-semibold", ac.text)}>{alert.title}</p>
                          <span className="text-[10px] text-[var(--text-muted)] bg-[var(--surface)] px-1.5 py-0.5 rounded-full border border-[var(--border)]">
                            {alert.category}
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{alert.message}</p>
                        <p className="text-[10px] text-[var(--text-muted)] mt-1">{formatRelative(alert.created_at)}</p>
                      </div>
                      <button
                        onClick={() => handleResolveAlert(alert.id)}
                        className="text-[10px] font-medium text-[var(--text-muted)] hover:text-[var(--green)] flex-shrink-0 px-2 py-1 border border-[var(--border)] rounded-[6px] hover:border-[var(--green)]30 hover:bg-[var(--green-dim)] transition-all"
                      >
                        Resolve
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Section>
      </div>

      {/* ── Queue drill-down with active_jobs ────────────────────────────────── */}
      <div className="mt-4">
        <Section
          title="Queue Inspector"
          icon={Activity}
          badge={
            <span className="ml-2 text-[11px] font-normal text-[var(--text-muted)]">
              {data?.queues.total_workers ?? 0} workers · {data?.queues.total_active_jobs ?? 0} active · {data?.queues.total_failed_jobs ?? 0} failed
            </span>
          }
        >
          <div className="space-y-4">
            {(data?.queues.queues ?? []).map((q) => (
              <div key={q.name}>
                {/* Queue header */}
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-semibold text-[var(--text-primary)]">{q.name}</span>
                    <Badge variant={q.status === "ok" ? "success" : q.status === "degraded" ? "warning" : "danger"} dot>
                      {q.status}
                    </Badge>
                    <span className="text-[11px] text-[var(--text-muted)]">{q.worker_count} worker{q.worker_count !== 1 ? "s" : ""}</span>
                  </div>
                </div>

                {/* All job counts — waiting / active / completed / failed / delayed / paused */}
                {q.jobs && (
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-3">
                    {[
                      { k: "waiting",   label: "Waiting",   v: q.jobs.waiting,   color: "" },
                      { k: "active",    label: "Active",    v: q.jobs.active,    color: q.jobs.active    > 0 ? "text-[var(--green)]"  : "" },
                      { k: "completed", label: "Completed", v: q.jobs.completed, color: "text-[var(--text-muted)]" },
                      { k: "failed",    label: "Failed",    v: q.jobs.failed,    color: q.jobs.failed    > 0 ? "text-[var(--orange)]" : "" },
                      { k: "delayed",   label: "Delayed",   v: q.jobs.delayed,   color: "" },
                      { k: "paused",    label: "Paused",    v: q.jobs.paused,    color: "" },
                    ].map((stat) => (
                      <div key={stat.k} className="p-2 bg-[var(--surface-2)] rounded-[8px] border border-[var(--border)] text-center">
                        <p className={cn("text-[15px] font-bold", stat.color || "text-[var(--text-primary)]")}>{stat.v}</p>
                        <p className="text-[10px] text-[var(--text-muted)]">{stat.label}</p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Currently running active_jobs drill-down */}
                {q.active_jobs && q.active_jobs.length > 0 ? (
                  <div>
                    <p className="text-[11px] font-medium text-[var(--text-muted)] uppercase tracking-wide mb-2">
                      Running jobs ({q.active_jobs.length})
                    </p>
                    <div className="space-y-1.5">
                      {q.active_jobs.map((job) => (
                        <ActiveJobRow key={String(job.id)} job={job} />
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-[12px] text-[var(--text-muted)] italic">No jobs currently running in this queue.</p>
                )}

                {/* Retry failed jobs for this queue (links to existing retryJob) */}
                {q.jobs && q.jobs.failed > 0 && (
                  <div className="mt-2 p-2.5 bg-[var(--orange-dim)] border border-[var(--orange)]20 rounded-[8px] flex items-center justify-between">
                    <p className="text-[12px] text-[var(--orange)]">
                      {q.jobs.failed} failed job{q.jobs.failed !== 1 ? "s" : ""} — use Infrastructure → Queue Inspector to retry individually.
                    </p>
                  </div>
                )}

                {/* Divider between queues */}
                <div className="border-t border-[var(--border)] mt-4" />
              </div>
            ))}
          </div>
        </Section>
      </div>

      {/* ── Full Error Log (all 20, not capped at 8) ─────────────────────────── */}
      <div className="mt-4">
        <Section
          title="Error Log"
          icon={XCircle}
          iconColor="text-[var(--orange)]"
          badge={
            <span className="ml-2 text-[11px] font-normal text-[var(--text-muted)]">
              {data?.recent_errors.total_last_hour ?? 0}/hr · {data?.recent_errors.total_last_24h ?? 0}/24h
            </span>
          }
        >
          {(data?.recent_errors.errors ?? []).length === 0 ? (
            <div className="text-center py-8">
              <CheckCircle size={28} className="text-[var(--green)] mx-auto mb-2" />
              <p className="text-[13px] font-medium text-[var(--text-primary)] mb-1">No errors logged</p>
              <p className="text-[12px] text-[var(--text-muted)]">Your backend is running clean.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {/* All errors — no slice cap */}
              {(data?.recent_errors.errors ?? []).map((err: any) => (
                <div key={err.id} className="p-3 bg-[var(--surface-2)] rounded-[8px] border border-[var(--border)]">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-0.5">
                        <p className="text-[11px] font-mono text-[var(--orange)]">{err.source}</p>
                        {err.error_code && (
                          <span className="text-[10px] font-mono text-[var(--text-muted)] bg-[var(--surface)] px-1.5 py-0.5 rounded-[4px] border border-[var(--border)]">
                            {err.error_code}
                          </span>
                        )}
                      </div>
                      <p className="text-[12px] text-[var(--text-primary)] mb-0.5">{err.message}</p>
                      {err.request_path && (
                        <p className="text-[10px] font-mono text-[var(--text-muted)]">{err.request_path}</p>
                      )}
                      {err.user_id && (
                        <p className="text-[10px] text-[var(--text-muted)] mt-0.5">User: <span className="font-mono">{err.user_id.slice(0, 12)}</span></p>
                      )}
                    </div>
                    <span className="text-[10px] text-[var(--text-muted)] flex-shrink-0 whitespace-nowrap">
                      {formatRelative(err.created_at)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Section>
      </div>

      {/* ── Active Users — full table with lastSeenAt ─────────────────────────── */}
      <div className="mt-4">
        <Section
          title="Active Users"
          icon={Users}
          badge={
            <span className="ml-2 text-[11px] font-normal text-[var(--text-muted)]">
              {data?.active_users.count ?? 0} online · via {data?.active_users.source}
            </span>
          }
        >
          {(data?.active_users.users ?? []).length === 0 ? (
            <div className="text-center py-8">
              <Users size={28} className="text-[var(--text-muted)] mx-auto mb-2" />
              <p className="text-[12px] text-[var(--text-muted)]">No users active in the last 5 minutes.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-[var(--border)]">
                    {["User ID", "Current Path", "Last Seen"].map((h) => (
                      <th key={h} className="text-left pb-2 text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wide px-1">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {/* Show ALL users — no slice */}
                  {(data?.active_users.users ?? []).map((u) => (
                    <tr key={u.userId} className="border-b border-[var(--border-subtle)] hover:bg-[var(--surface-2)] transition-colors">
                      <td className="py-2.5 px-1">
                        <div className="flex items-center gap-2">
                          <span className="w-1.5 h-1.5 rounded-full bg-[var(--green)] animate-pulse flex-shrink-0" />
                          <span className="text-[12px] font-mono text-[var(--text-primary)]">{u.userId}</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-1">
                        <span className="text-[12px] font-mono text-[var(--text-secondary)]">
                          {u.path ?? <span className="text-[var(--text-muted)] italic">unknown</span>}
                        </span>
                      </td>
                      <td className="py-2.5 px-1">
                        <span className="text-[11px] text-[var(--text-muted)]">{formatRelative(u.lastSeenAt)}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Section>
      </div>

      {/* ── Background scheduler jobs ─────────────────────────────────────────── */}
      <div className="mt-4">
        <Section title="Background Jobs" icon={Clock}>
          {(data?.scheduler ?? []).length === 0 ? (
            <p className="text-[12px] text-[var(--text-muted)] text-center py-4">No scheduler jobs registered.</p>
          ) : (
            <div className="space-y-2">
              {(data?.scheduler ?? []).map((job) => (
                <div
                  key={job.name}
                  className="flex items-center gap-3 p-3 bg-[var(--surface-2)] rounded-[8px] border border-[var(--border)]"
                >
                  <span className={cn(
                    "w-2 h-2 rounded-full flex-shrink-0",
                    job.lastError ? "bg-[var(--orange)]" : "bg-[var(--green)] animate-pulse"
                  )} />
                  <div className="flex-1 min-w-0">
                    <p className="text-[12px] font-mono font-medium text-[var(--text-primary)] truncate">{job.name}</p>
                    <p className="text-[10px] text-[var(--text-muted)]">
                      Every {job.intervalMs >= 3_600_000
                        ? `${job.intervalMs / 3_600_000}h`
                        : `${job.intervalMs / 60_000}m`}
                      {job.lastRun ? ` · Last run: ${formatRelative(job.lastRun)}` : " · Never run"}
                    </p>
                    {job.lastError && (
                      <p className="text-[11px] text-[var(--orange)] mt-0.5 truncate">{job.lastError}</p>
                    )}
                  </div>
                  <Badge variant={job.lastError ? "danger" : "success"}>
                    {job.lastError ? "Error" : "OK"}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Section>
      </div>

      {/* ── Create Alert Modal ────────────────────────────────────────────────── */}
      {showCreateAlert && (
        <CreateAlertModal
          onClose={() => setShowCreateAlert(false)}
          onCreated={() => load(true)}
        />
      )}

    </AdminLayout>
  );
}