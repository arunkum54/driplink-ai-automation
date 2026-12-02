"use client";
import React, { useState, useEffect, useCallback } from "react";
import {
  Shield, AlertTriangle, Globe, Ban, RefreshCw,
  Plus, X, CheckCircle, Users, Lock,
} from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api";

export default function AdminSecurityPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [newIP, setNewIP] = useState("");
  const [newCountry, setNewCountry] = useState("");
  const [saving, setSaving] = useState<"ip" | "country" | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [tab, setTab] = useState<"overview" | "blacklist" | "audit">("overview");
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data: d } = await api.admin.security();
    if (d) setData(d);
    setLoading(false);
  }, []);

  const loadAudit = useCallback(async () => {
    setAuditLoading(true);
    const { data: d } = await api.admin.auditLogs();
    if (d?.data) setAuditLogs(d.data);
    setAuditLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (tab === "audit") loadAudit(); }, [tab, loadAudit]);

  const handleAddIP = async () => {
    if (!newIP.trim()) return;
    setSaving("ip");
    const current = data?.ip_blacklist ?? [];
    await api.admin.updateIPBlacklist([...current, newIP.trim()]);
    setNewIP(""); setSaving(null);
    setSaved("IP blacklisted"); setTimeout(() => setSaved(null), 2000);
    await load();
  };

  const handleRemoveIP = async (ip: string) => {
    const current = (data?.ip_blacklist ?? []).filter((i: string) => i !== ip);
    await api.admin.updateIPBlacklist(current);
    await load();
  };

  const handleToggleCountry = async (code: string) => {
    const current: string[] = data?.blocked_countries ?? [];
    const updated = current.includes(code)
      ? current.filter((c: string) => c !== code)
      : [...current, code];
      await api.admin.updateBlockedCountries(updated);
  };

  const handleAddCountry = async () => {
    if (!newCountry.trim() || newCountry.length !== 2) return;
    setSaving("country");
    await handleToggleCountry(newCountry.toUpperCase());
    setNewCountry(""); setSaving(null);
    setSaved("Country blocked"); setTimeout(() => setSaved(null), 2000);
  };

  const COMMON_COUNTRIES = [
    { code: "US", name: "United States" }, { code: "GB", name: "United Kingdom" },
    { code: "CN", name: "China" }, { code: "RU", name: "Russia" },
    { code: "PK", name: "Pakistan" }, { code: "BD", name: "Bangladesh" },
  ];

  return (
    <AdminLayout title="Security Center" subtitle="IP blacklist, country blocking, and fraud detection">
      {saved && (
        <div className="mb-4 flex items-center gap-2 p-3 bg-[var(--green-dim)] border border-[var(--green)]30 rounded-[var(--radius-sm)]">
          <CheckCircle size={13} className="text-[var(--green)]" />
          <p className="text-[12px] text-[var(--green)] font-medium">{saved}</p>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-2 p-1 bg-[var(--surface-2)] border border-[var(--border)] rounded-[var(--radius-sm)] mb-4 w-fit">
        {[
          { id: "overview", label: "Threat Overview" },
          { id: "blacklist", label: "Blacklist & Blocking" },
          { id: "audit", label: "Audit Log" },
        ].map((t) => (
          <button key={t.id} onClick={() => setTab(t.id as any)}
            className={cn("px-3 py-1.5 rounded-[8px] text-[12px] font-medium transition-all whitespace-nowrap",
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

      {tab === "overview" && (
        loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-48 rounded-[var(--radius)]" />)}
          </div>
        ) : (
          <div className="space-y-4">
            {/* Summary cards */}
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: "Suspicious IPs (24h)", value: data?.summary?.suspicious_ips ?? 0, color: data?.summary?.suspicious_ips > 0 ? "text-[var(--orange)]" : "text-[var(--green)]" },
                { label: "Potential Abuse IPs", value: data?.summary?.potential_abuse_ips ?? 0, color: data?.summary?.potential_abuse_ips > 0 ? "text-[var(--orange)]" : "text-[var(--green)]" },
                { label: "Failed Logins (24h)", value: data?.summary?.failed_logins_24h ?? 0, color: data?.summary?.failed_logins_24h > 10 ? "text-[var(--orange)]" : "text-[var(--text-primary)]" },
              ].map((s) => (
                <div key={s.label} className="p-4 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)]">
                  <p className="text-[11px] text-[var(--text-muted)] uppercase tracking-wide mb-1">{s.label}</p>
                  <p className={cn("text-[28px] font-bold", s.color)}>{s.value}</p>
                </div>
              ))}
            </div>

            {/* Suspicious IPs */}
            {(data?.suspicious_ips_last_24h ?? []).length > 0 && (
              <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)] p-4">
                <div className="flex items-center gap-2 mb-3">
                  <AlertTriangle size={14} className="text-[var(--orange)]" />
                  <p className="text-[13px] font-semibold text-[var(--text-primary)]">Suspicious IPs (brute force attempts)</p>
                </div>
                <div className="space-y-2">
                  {data.suspicious_ips_last_24h.map((item: any) => (
                    <div key={item.ip} className="flex items-center gap-3 p-2.5 bg-[var(--orange-dim)] border border-[var(--orange)]20 rounded-[var(--radius-sm)]">
                      <Lock size={13} className="text-[var(--orange)] flex-shrink-0" />
                      <span className="text-[12px] font-mono text-[var(--text-primary)] flex-1">{item.ip}</span>
                      <span className="text-[11px] text-[var(--orange)] font-semibold">{item.attempts} attempts</span>
                      <button onClick={() => { setNewIP(item.ip); handleAddIP(); }}
                        className="text-[11px] px-2.5 py-1 bg-[var(--orange)] text-white rounded-[6px] hover:opacity-80 transition-opacity font-medium">
                        Blacklist
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Trial abuse */}
            {(data?.potential_trial_abuse ?? []).length > 0 && (
              <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)] p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Users size={14} className="text-[var(--yellow)]" />
                  <p className="text-[13px] font-semibold text-[var(--text-primary)]">Potential Trial Abuse (multiple accounts, same IP)</p>
                </div>
                <div className="space-y-2">
                  {data.potential_trial_abuse.map((item: any) => (
                    <div key={item.ip} className="flex items-center gap-3 p-2.5 bg-[var(--yellow-dim)] border border-[var(--yellow)]20 rounded-[var(--radius-sm)]">
                      <span className="text-[12px] font-mono text-[var(--text-primary)] flex-1">{item.ip}</span>
                      <span className="text-[11px] text-[var(--yellow)] font-semibold">{item.account_count} accounts</span>
                      <button onClick={() => { setNewIP(item.ip); handleAddIP(); }}
                        className="text-[11px] px-2.5 py-1 bg-[var(--orange)] text-white rounded-[6px] hover:opacity-80 transition-opacity font-medium">
                        Blacklist
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {data?.summary?.suspicious_ips === 0 && data?.summary?.potential_abuse_ips === 0 && (
              <div className="text-center py-10">
                <Shield size={32} className="text-[var(--green)] mx-auto mb-3" />
                <p className="text-[14px] font-semibold text-[var(--text-primary)]">No threats detected</p>
                <p className="text-[12px] text-[var(--text-muted)] mt-1">System looks clean in the last 24 hours</p>
              </div>
            )}
          </div>
        )
      )}

      {tab === "blacklist" && (
        <div className="space-y-5">
          {/* IP Blacklist */}
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)] p-4">
            <div className="flex items-center gap-2 mb-3">
              <Ban size={14} className="text-[var(--orange)]" />
              <p className="text-[13px] font-semibold text-[var(--text-primary)]">IP Blacklist</p>
              <Badge variant="default" className="ml-auto">{(data?.ip_blacklist ?? []).length} IPs</Badge>
            </div>
            <div className="flex gap-2 mb-3">
              <Input placeholder="192.168.1.1" value={newIP} onChange={(e) => setNewIP(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") handleAddIP(); }} className="flex-1 font-mono" />
              <Button size="sm" loading={saving === "ip"} icon={<Plus size={13} />} onClick={handleAddIP}>Add</Button>
            </div>
            {(data?.ip_blacklist ?? []).length === 0 ? (
              <p className="text-[12px] text-[var(--text-muted)] text-center py-4">No IPs blacklisted</p>
            ) : (
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {(data?.ip_blacklist ?? []).map((ip: string) => (
                  <div key={ip} className="flex items-center gap-2 px-3 py-2 bg-[var(--surface-2)] rounded-[var(--radius-sm)] border border-[var(--border)]">
                    <Lock size={11} className="text-[var(--orange)] flex-shrink-0" />
                    <span className="text-[12px] font-mono text-[var(--text-primary)] flex-1">{ip}</span>
                    <button onClick={() => handleRemoveIP(ip)} className="text-[var(--text-muted)] hover:text-[var(--orange)] transition-colors">
                      <X size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Country Blocking */}
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)] p-4">
            <div className="flex items-center gap-2 mb-3">
              <Globe size={14} className="text-[var(--accent)]" />
              <p className="text-[13px] font-semibold text-[var(--text-primary)]">Blocked Countries</p>
              <Badge variant="default" className="ml-auto">{(data?.blocked_countries ?? []).length} blocked</Badge>
            </div>
            <div className="flex gap-2 mb-3">
              <Input placeholder="US (ISO 2-letter code)" value={newCountry}
                onChange={(e) => setNewCountry(e.target.value.toUpperCase().slice(0, 2))}
                onKeyDown={(e) => { if (e.key === "Enter") handleAddCountry(); }}
                className="flex-1 uppercase font-mono" maxLength={2} />
              <Button size="sm" loading={saving === "country"} icon={<Plus size={13} />} onClick={handleAddCountry}>Block</Button>
            </div>
            {/* Quick-select common countries */}
            <div className="flex flex-wrap gap-1.5 mb-3">
              {COMMON_COUNTRIES.map((c) => {
                const isBlocked = (data?.blocked_countries ?? []).includes(c.code);
                return (
                  <button key={c.code} onClick={() => handleToggleCountry(c.code)}
                    className={cn("px-2.5 py-1 text-[11px] font-medium rounded-full border transition-all",
                      isBlocked ? "bg-[var(--orange-dim)] border-[var(--orange)] text-[var(--orange)]" : "border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--text-muted)]")}>
                    {c.code} {isBlocked ? "✓" : "+"}
                  </button>
                );
              })}
            </div>
            {(data?.blocked_countries ?? []).length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {(data.blocked_countries ?? []).map((code: string) => (
                  <div key={code} className="flex items-center gap-1 px-2.5 py-1 bg-[var(--orange-dim)] border border-[var(--orange)]30 rounded-full">
                    <span className="text-[11px] font-medium text-[var(--orange)]">{code}</span>
                    <button onClick={() => handleToggleCountry(code)} className="text-[var(--orange)] hover:opacity-70 transition-opacity ml-1">
                      <X size={10} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "audit" && (
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px]">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--surface-2)]">
                  {["Admin", "Action", "Entity", "Time"].map((h) => (
                    <th key={h} className="text-left px-4 py-3 text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wide">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {auditLoading ? [...Array(6)].map((_, i) => (
                  <tr key={i} className="border-b border-[var(--border-subtle)]">
                    {[...Array(4)].map((_, j) => <td key={j} className="px-4 py-3"><Skeleton className="h-4 rounded" /></td>)}
                  </tr>
                )) : auditLogs.map((log: any) => (
                  <tr key={log.id} className="border-b border-[var(--border-subtle)] hover:bg-[var(--surface-2)] transition-colors">
                    <td className="px-4 py-3">
                      <p className="text-[12px] font-medium text-[var(--text-primary)]">{log.admin?.display_name ?? "System"}</p>
                      <p className="text-[10px] text-[var(--text-muted)]">{log.admin?.email ?? ""}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-[12px] font-mono text-[var(--accent)]">{log.action}</span>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-[11px] text-[var(--text-secondary)]">{log.entity_type ?? "—"}</p>
                      {log.entity_id && <p className="text-[10px] text-[var(--text-muted)] font-mono">{String(log.entity_id).slice(0, 8)}</p>}
                    </td>
                    <td className="px-4 py-3 text-[11px] text-[var(--text-muted)]">
                      {new Date(log.created_at).toLocaleString("en-IN", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
