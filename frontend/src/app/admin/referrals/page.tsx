// ─── Admin Referrals Page ─────────────────────────────────────────────────────
// File: src/app/admin/referrals/page.tsx

"use client";
import React, { useState, useEffect, useCallback } from "react";
import { Flag, RefreshCw } from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn, formatDate } from "@/lib/utils";
import { api } from "@/lib/api";

const STATUS_BADGE: Record<string, any> = {
  pending: "warning", rewarded: "success", fraud: "danger", expired: "default",
};

export default function AdminReferralsPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const params = status ? `status=${status}` : "";
    const { data: d } = await api.admin.referrals(params);
    if (d) setData(d);
    setLoading(false);
  }, [status]);

  useEffect(() => { load(); }, [load]);

  const handleFlagFraud = async (id: string) => {
    const reason = prompt("Reason for flagging as fraud:");
    if (!reason) return;
    await api.admin.flagFraud(id, reason); // POST /admin/referrals/:id/flag-fraud
    await load();
  };

  return (
    <AdminLayout title="Referrals" subtitle="Track referral conversions and detect fraud">
      {/* Summary */}
      <div className="grid grid-cols-3 gap-3 mb-4">
        {[
          { label: "Total Referrals", value: data?.summary?.total_referrals ?? 0 },
          { label: "Conversions", value: data?.summary?.total_conversions ?? 0, color: "text-[var(--green)]" },
          { label: "Fraud Detected", value: data?.summary?.fraud_detected ?? 0, color: "text-[var(--orange)]" },
        ].map((s) => (
          <div key={s.label} className="p-4 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)]">
            <p className="text-[11px] text-[var(--text-muted)] uppercase tracking-wide mb-1">{s.label}</p>
            <p className={cn("text-[24px] font-bold", s.color ?? "text-[var(--text-primary)]")}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex gap-2 mb-4">
        {["", "pending", "rewarded", "fraud"].map((s) => (
          <button key={s} onClick={() => setStatus(s)}
            className={cn("px-3 py-1.5 text-[12px] font-medium rounded-full border transition-all",
              status === s ? "bg-[var(--accent-dim)] border-[var(--accent)] text-[var(--accent)]" : "border-[var(--border)] text-[var(--text-muted)]")}>
            {s || "All"}
          </button>
        ))}
        <button onClick={load} className="ml-auto p-2 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors">
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
        </button>
      </div>

      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[650px]">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--surface-2)]">
                {["Referrer", "Referred", "Status", "Clicks", "Months Earned", "Date", ""].map((h) => (
                  <th key={h} className="text-left px-4 py-3 text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? [...Array(5)].map((_, i) => (
                <tr key={i} className="border-b border-[var(--border-subtle)]">
                  {[...Array(7)].map((_, j) => <td key={j} className="px-4 py-3"><Skeleton className="h-4 rounded" /></td>)}
                </tr>
              )) : (data?.data ?? []).map((r: any) => (
                <tr key={r.id} className="border-b border-[var(--border-subtle)] hover:bg-[var(--surface-2)] transition-colors">
                  <td className="px-4 py-3">
                    <p className="text-[12px] font-medium text-[var(--text-primary)]">{r.referrer?.display_name ?? "—"}</p>
                    <p className="text-[10px] text-[var(--text-muted)]">{r.referrer?.email ?? ""}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-[12px] text-[var(--text-secondary)]">{r.referred?.display_name ?? "Not signed up"}</p>
                    {r.referred?.email && <p className="text-[10px] text-[var(--text-muted)]">{r.referred.email}</p>}
                  </td>
                  <td className="px-4 py-3"><Badge variant={STATUS_BADGE[r.status] ?? "default"}>{r.status}</Badge></td>
                  <td className="px-4 py-3 text-[13px] text-[var(--text-primary)]">{r.clicks}</td>
                  <td className="px-4 py-3 text-[13px] text-[var(--green)]">{r.free_months_earned}</td>
                  <td className="px-4 py-3 text-[12px] text-[var(--text-muted)]">{formatDate(r.created_at)}</td>
                  <td className="px-4 py-3">
                    {r.status !== "fraud" && (
                      <button onClick={() => handleFlagFraud(r.id)} className="text-[var(--text-muted)] hover:text-[var(--orange)] transition-colors" title="Flag as fraud">
                        <Flag size={13} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AdminLayout>
  );
}
