"use client";
import React, { useState, useEffect, useCallback } from "react";
import {
  Database, Server, RefreshCw, CheckCircle, XCircle,
  AlertTriangle, Download, RotateCcw, Clock,
} from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api";

const STATUS_ICON = {
  ok: <CheckCircle size={14} className="text-[var(--green)]" />,
  degraded: <AlertTriangle size={14} className="text-[var(--yellow)]" />,
  down: <XCircle size={14} className="text-[var(--orange)]" />,
  unknown: <AlertTriangle size={14} className="text-[var(--text-muted)]" />,
};

const STATUS_BADGE: Record<string, any> = {
  ok: "success", degraded: "warning", down: "danger", unknown: "default",
};

export default function AdminInfraPage() {
  const [health, setHealth] = useState<any>(null);
  const [dbStats, setDbStats] = useState<any>(null);
  const [failedJobs, setFailedJobs] = useState<any[]>([]);
  const [scheduler, setScheduler] = useState<any[]>([]);
  const [liveMetrics, setLiveMetrics] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState<string | null>(null);
  const [tab, setTab] = useState<"health" | "db" | "queue">("health");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [h, db, failed, sched, live] = await Promise.all([
        api.admin.infraHealth(),
        api.admin.dbStats(),
        api.admin.failedJobs(),
        api.admin.infraScheduler().catch(() => ({ data: [], error: null, status: 500 })),
        api.admin.infraLive().catch(() => ({ data: null, error: null, status: 500 })),
      ]);
      setHealth(h.data);
      setDbStats(db.data);
      if (Array.isArray(failed.data)) setFailedJobs(failed.data);
      setScheduler(sched.data ?? []);
      setLiveMetrics(live.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleRetry = async (jobId: string) => {
    setRetrying(jobId);
    await api.admin.retryJob(String(jobId));
    setRetrying(null);
    await load();
  };

  const handleExportUser = async () => {
    const userId = prompt("Enter User ID to export:");
    if (!userId) return;
    const token = localStorage.getItem("driplink_admin_token");
    const { data, error } = await api.admin.exportUser(userId);
    if (error || !data) {
      console.error("Export failed:", error);
      return;
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `user-export-${userId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AdminLayout title="Infrastructure" subtitle="Health checks, database stats, queue inspector">
      {/* Tabs */}
      <div className="flex gap-2 p-1 bg-[var(--surface-2)] border border-[var(--border)] rounded-[var(--radius-sm)] mb-4 w-fit">
        {[
          { id: "health", label: "Health" },
          { id: "db", label: "Database" },
          { id: "queue", label: "Queue Inspector" },
        ].map((t) => (
          <button key={t.id} onClick={() => setTab(t.id as any)}
            className={cn("px-3 py-1.5 rounded-[8px] text-[12px] font-medium transition-all",
              tab === t.id
                ? "bg-[var(--surface)] border border-[var(--border)] text-[var(--text-primary)]"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]")}>
            {t.label}
          </button>
        ))}
        <button onClick={load} className="ml-2 p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors">
          <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
        </button>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-20 rounded-[var(--radius)]" />)}
        </div>
      ) : tab === "health" ? (
        <div className="space-y-4">
          {/* Overall status */}
          <div className={cn("flex items-center gap-3 p-4 rounded-[var(--radius)] border",
            health?.overall === "ok"
              ? "bg-[var(--green-dim)] border-[var(--green)]30"
              : "bg-[var(--orange-dim)] border-[var(--orange)]30")}>
            {health?.overall === "ok"
              ? <CheckCircle size={20} className="text-[var(--green)]" />
              : <AlertTriangle size={20} className="text-[var(--orange)]" />}
            <div>
              <p className={cn("text-[14px] font-bold",
                health?.overall === "ok" ? "text-[var(--green)]" : "text-[var(--orange)]")}>
                {health?.overall === "ok" ? "All Systems Operational" : "System Degraded"}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                Last checked: {health?.timestamp ? new Date(health.timestamp).toLocaleTimeString("en-IN") : "—"}
              </p>
            </div>
          </div>

          {liveMetrics && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: "DMs sent", value: liveMetrics.last_minute?.dms_sent ?? 0 },
                { label: "Leads captured", value: liveMetrics.last_minute?.leads_captured ?? 0 },
                { label: "Payments", value: liveMetrics.last_minute?.payments_completed ?? 0 },
                { label: "Pending reminders", value: liveMetrics.pending_reminders ?? 0 },
              ].map((m) => (
                <div key={m.label} className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)] p-3 text-center">
                  <p className="text-[22px] font-bold text-[var(--text-primary)]">{m.value}</p>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{m.label} / last min</p>
                </div>
              ))}
            </div>
          )}

          {/* Service checks */}
          <div className="space-y-2">
            {Object.entries(health?.checks ?? {}).map(([service, info]: [string, any]) => (
              <div key={service} className="flex items-center gap-3 p-4 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)]">
                {STATUS_ICON[info.status as keyof typeof STATUS_ICON] ?? STATUS_ICON.unknown}
                <div className="flex-1">
                  <p className="text-[13px] font-semibold text-[var(--text-primary)] capitalize">{service}</p>
                  {info.latencyMs !== undefined && (
                    <p className="text-[11px] text-[var(--text-muted)]">{info.latencyMs}ms latency</p>
                  )}
                  {info.jobs && (
                    <div className="flex gap-3 mt-1 flex-wrap">
                      {Object.entries(info.jobs).map(([k, v]) => (
                        <span key={k} className="text-[10px] text-[var(--text-muted)]">
                          {k}: <span className="text-[var(--text-primary)] font-medium">{String(v)}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <Badge variant={STATUS_BADGE[info.status] ?? "default"}>{info.status}</Badge>
              </div>
            ))}
          </div>

          {/* Scheduler */}
          {scheduler.length > 0 && (
            <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)] p-4">
              <p className="text-[13px] font-semibold text-[var(--text-primary)] mb-3 flex items-center gap-2">
                <Clock size={14} className="text-[var(--accent)]" /> Cron Jobs
              </p>
              <div className="space-y-2">
                {scheduler.map((job: any) => (
                  <div key={job.name} className="flex items-center gap-3 p-2.5 bg-[var(--surface-2)] rounded-[var(--radius-sm)] border border-[var(--border)]">
                    <span className={cn("w-1.5 h-1.5 rounded-full flex-shrink-0",
                      job.lastError ? "bg-[var(--orange)]" : "bg-[var(--green)] animate-pulse")} />
                    <div className="flex-1 min-w-0">
                      <p className="text-[12px] font-mono text-[var(--text-primary)] truncate">{job.name}</p>
                      <p className="text-[10px] text-[var(--text-muted)]">
                        Every {job.intervalMs >= 3600000 ? `${job.intervalMs / 3600000}h` : `${job.intervalMs / 60000}m`}
                        {job.lastRun && ` · Last: ${new Date(job.lastRun).toLocaleTimeString("en-IN")}`}
                      </p>
                      {job.lastError && <p className="text-[10px] text-[var(--orange)] truncate">{job.lastError}</p>}
                    </div>
                    <Badge variant={job.lastError ? "danger" : "success"}>{job.lastError ? "Error" : "OK"}</Badge>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Export */}
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)] p-4">
            <p className="text-[13px] font-semibold text-[var(--text-primary)] mb-1">Data Export (GDPR)</p>
            <p className="text-[12px] text-[var(--text-muted)] mb-3">Export all data for a specific user as JSON.</p>
            <Button size="sm" variant="secondary" icon={<Download size={13} />} onClick={handleExportUser}>
              Export User Data
            </Button>
          </div>
        </div>

      ) : tab === "db" ? (
        <div className="space-y-4">
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)] p-4">
            <div className="flex items-center gap-2 mb-3">
              <Database size={14} className="text-[var(--accent)]" />
              <p className="text-[13px] font-semibold text-[var(--text-primary)]">Table Row Counts</p>
              <span className="ml-auto text-[11px] text-[var(--text-muted)]">
                {dbStats?.total_rows?.toLocaleString() ?? 0} total rows
              </span>
            </div>
            <div className="space-y-2">
              {Object.entries(dbStats?.table_counts ?? {})
                .sort(([, a], [, b]) => (b as number) - (a as number))
                .map(([table, count]) => {
                  const max = Math.max(...Object.values(dbStats?.table_counts ?? {}) as number[]);
                  const pct = max > 0 ? Math.round(((count as number) / max) * 100) : 0;
                  return (
                    <div key={table} className="flex items-center gap-3">
                      <span className="text-[12px] font-mono text-[var(--text-secondary)] w-44 truncate">{table}</span>
                      <div className="flex-1 h-2 bg-[var(--surface-2)] rounded-full overflow-hidden">
                        <div className="h-full bg-[var(--accent)] rounded-full transition-all" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="text-[12px] text-[var(--text-primary)] font-medium w-16 text-right">
                        {(count as number).toLocaleString()}
                      </span>
                    </div>
                  );
                })}
            </div>
            <p className="text-[10px] text-[var(--text-muted)] mt-3">
              Snapshot at: {dbStats?.snapshot_at ? new Date(dbStats.snapshot_at).toLocaleString("en-IN") : "—"}
            </p>
          </div>
        </div>

      ) : (
        /* Queue Inspector */
        <div className="space-y-4">
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)] overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border)] bg-[var(--surface-2)] flex items-center justify-between">
              <p className="text-[13px] font-semibold text-[var(--text-primary)]">Failed Jobs</p>
              <Badge variant={failedJobs.length > 0 ? "danger" : "success"}>
                {failedJobs.length} failed
              </Badge>
            </div>

            {failedJobs.length === 0 ? (
              <div className="text-center py-10">
                <CheckCircle size={28} className="text-[var(--green)] mx-auto mb-2" />
                <p className="text-[13px] text-[var(--text-muted)]">No failed jobs — queues are healthy</p>
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {failedJobs.map((job: any) => (
                  <div key={job.id} className="px-4 py-3">
                    <div className="flex items-start gap-3">
                      <XCircle size={14} className="text-[var(--orange)] flex-shrink-0 mt-0.5" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-[12px] font-mono text-[var(--text-muted)]">#{String(job.id).slice(0, 8)}</span>
                          <span className="text-[11px] text-[var(--orange)]">{job.attemptsMade} attempt{job.attemptsMade !== 1 ? "s" : ""}</span>
                          {job.processedOn && (
                            <span className="text-[10px] text-[var(--text-muted)]">
                              {new Date(job.processedOn).toLocaleString("en-IN")}
                            </span>
                          )}
                        </div>
                        {job.failedReason && (
                          <p className="text-[11px] text-[var(--orange)] line-clamp-2 mb-1">{job.failedReason}</p>
                        )}
                        {job.data && (
                          <p className="text-[10px] font-mono text-[var(--text-muted)] truncate">
                            {JSON.stringify(job.data).slice(0, 100)}
                          </p>
                        )}
                      </div>
                      <Button size="sm" variant="secondary" loading={retrying === String(job.id)}
                        icon={<RotateCcw size={12} />} onClick={() => handleRetry(String(job.id))}>
                        Retry
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
