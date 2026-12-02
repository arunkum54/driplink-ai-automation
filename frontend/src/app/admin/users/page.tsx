"use client";
import React, { useState, useEffect, useCallback } from "react";
import { Search, ChevronRight, Shield, RefreshCw, User, Check } from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn, formatDate, formatRelative } from "@/lib/utils";
import { api } from "@/lib/api";

const PLAN_BADGE: Record<string, any> = {
  free: "default", link_pro: "info", dm_starter: "info",
  creator: "warning", creator_pro: "success", agency: "success",
};

const STATUS_BADGE: Record<string, any> = {
  active: "success", paused: "warning", cancelled: "danger", past_due: "orange",
};

export default function AdminUsersPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [planFilter, setPlanFilter] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    params.set("page", String(page)); params.set("limit", "20");
    if (search) params.set("search", search);
    if (planFilter) params.set("plan", planFilter);
    const { data } = await api.admin.users(params.toString());
    if (data?.data) { setUsers(data.data); setTotal(data.meta?.total ?? 0); }
    setLoading(false);
  }, [page, search, planFilter]);

  useEffect(() => { load(); }, [load]);

  const handleOpenDetail = async (userId: string) => {
    const { data } = await api.admin.userDetail(userId);
    if (data) setSelected(data);
  };

  const handleUpdateUser = async (userId: string, body: any) => {
    setSaving(true);
    await api.admin.updateUser(userId, body);
    setSaving(false); setSaved(true);
    setTimeout(() => setSaved(false), 2000);
    await load();
  };

  const handleSuspend = async (userId: string) => {
    const reason = prompt("Reason for suspension:");
    if (!reason) return;
    await api.admin.suspendUser(userId, reason);
    setSelected(null); await load();
  };

  const handleUnsuspend = async (userId: string) => {
  if (!confirm("Unsuspend this user? They will regain full access immediately.")) return;
  await api.admin.unsuspendUser(userId);
  setSelected(null); await load();
  };

  const PLANS = ["free", "link_pro", "dm_starter", "creator", "creator_pro", "agency"];

  return (
    <AdminLayout title="Customers" subtitle={`${total.toLocaleString()} total users`}>
      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <div className="flex-1">
          <Input
            placeholder="Search by name or email..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            icon={<Search size={14} />}
          />
        </div>
        <select
          value={planFilter}
          onChange={(e) => { setPlanFilter(e.target.value); setPage(1); }}
          className="px-3 py-2 bg-[var(--surface-2)] border border-[var(--border)] rounded-[var(--radius-sm)] text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
        >
          <option value="">All plans</option>
          {PLANS.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
        <Button variant="secondary" icon={<RefreshCw size={13} />} onClick={load} size="sm">Refresh</Button>
      </div>

      {/* Table — scrollable on mobile */}
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px]">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--surface-2)]">
                {["Customer", "Plan", "Status", "Joined", "Action"].map((h) => (
                  <th key={h} className="text-left px-4 py-3 text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                [...Array(8)].map((_, i) => (
                  <tr key={i} className="border-b border-[var(--border-subtle)]">
                    {[...Array(5)].map((_, j) => (
                      <td key={j} className="px-4 py-3"><Skeleton className="h-5 rounded" /></td>
                    ))}
                  </tr>
                ))
              ) : users.map((u) => (
                <tr key={u.id} className="border-b border-[var(--border-subtle)] hover:bg-[var(--surface-2)] transition-colors">
                  <td className="px-4 py-3">
                    <div>
                      <p className="text-[13px] font-medium text-[var(--text-primary)]">{u.display_name}</p>
                      <p className="text-[11px] text-[var(--text-muted)]">{u.email}</p>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={PLAN_BADGE[u.plan] ?? "default"}>{u.plan}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={STATUS_BADGE[u.subscription_status] ?? "default"} dot>
                      {u.subscription_status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-[12px] text-[var(--text-muted)]">
                    {formatDate(u.created_at)}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => handleOpenDetail(u.id)}
                      className="flex items-center gap-1 text-[12px] text-[var(--accent)] hover:text-[var(--accent-hover)] font-medium"
                    >
                      View <ChevronRight size={12} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between px-4 py-3 border-t border-[var(--border)]">
          <p className="text-[12px] text-[var(--text-muted)]">
            Page {page} · {total.toLocaleString()} total
          </p>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Prev</Button>
            <Button size="sm" variant="secondary" disabled={users.length < 20} onClick={() => setPage(p => p + 1)}>Next</Button>
          </div>
        </div>
      </div>

      {/* User detail drawer — slides in from right on mobile, panel on desktop */}
      {selected && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="fixed inset-0 bg-black/40" onClick={() => setSelected(null)} />
          <div className="relative w-full max-w-md bg-[var(--surface)] border-l border-[var(--border)] h-full overflow-y-auto z-10 p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-[16px] font-bold text-[var(--text-primary)]">Customer Detail</h2>
              <button onClick={() => setSelected(null)} className="text-[var(--text-muted)] hover:text-[var(--text-primary)]">✕</button>
            </div>

            {/* Profile summary */}
            <div className="flex items-center gap-3 mb-4 p-3 bg-[var(--surface-2)] rounded-[var(--radius-sm)]">
              <div className="w-10 h-10 rounded-full bg-[var(--accent-dim)] flex items-center justify-center text-[14px] font-bold text-[var(--accent)]">
                {selected.profile?.display_name?.charAt(0) ?? "?"}
              </div>
              <div>
                <p className="text-[14px] font-semibold text-[var(--text-primary)]">{selected.profile?.display_name}</p>
                <p className="text-[12px] text-[var(--text-muted)]">{selected.profile?.email}</p>
                <p className="text-[11px] text-[var(--text-muted)]">Joined {formatDate(selected.profile?.created_at)}</p>
              </div>
            </div>

            {/* Editable plan */}
            <div className="mb-4">
              <label className="text-[12px] font-medium text-[var(--text-secondary)] mb-1.5 block">Plan</label>
              <select
                defaultValue={selected.profile?.plan}
                onChange={(e) => handleUpdateUser(selected.profile?.id, { plan: e.target.value })}
                className="w-full px-3 py-2 bg-[var(--surface-2)] border border-[var(--border)] rounded-[var(--radius-sm)] text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
              >
                {PLANS.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>

            {/* Free months credit */}
            <div className="mb-4">
              <label className="text-[12px] font-medium text-[var(--text-secondary)] mb-1.5 block">Free Months Credit</label>
              <div className="flex gap-2">
                <input
                  type="number"
                  min={0} max={24}
                  defaultValue={selected.profile?.free_months_credit ?? 0}
                  onBlur={(e) => handleUpdateUser(selected.profile?.id, { free_months_credit: Number(e.target.value) })}
                  className="flex-1 px-3 py-2 bg-[var(--surface-2)] border border-[var(--border)] rounded-[var(--radius-sm)] text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                />
                {saved && <span className="flex items-center text-[12px] text-[var(--green)]"><Check size={12} className="mr-1" />Saved</span>}
              </div>
            </div>

            {/* Invoices */}
            {selected.invoices?.length > 0 && (
              <div className="mb-4">
                <p className="text-[12px] font-medium text-[var(--text-secondary)] mb-2">Recent Invoices</p>
                <div className="space-y-1.5">
                  {selected.invoices.map((inv: any) => (
                    <div key={inv.id} className="flex justify-between text-[12px] py-1.5 border-b border-[var(--border-subtle)]">
                      <span className="text-[var(--text-secondary)]">{inv.plan} · {formatDate(inv.created_at)}</span>
                      <span className="font-medium text-[var(--text-primary)]">
                        {inv.currency === "INR" ? `₹${inv.amount / 100}` : `$${(inv.amount / 100).toFixed(2)}`}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="space-y-2 mt-4 pt-4 border-t border-[var(--border)]">
              {selected.profile?.subscription_status === "suspended" ? (
                <Button variant="secondary" icon={<Shield size={13} />} fullWidth onClick={() => handleUnsuspend(selected.profile?.id)}>
                  Unsuspend Account
                </Button>
              ) : (
                <Button variant="danger" icon={<Shield size={13} />} fullWidth onClick={() => handleSuspend(selected.profile?.id)}>
                  Suspend Account
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
