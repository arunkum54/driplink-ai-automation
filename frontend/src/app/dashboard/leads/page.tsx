"use client";
import React, { useState, useEffect } from "react";
import { Search, Download, Mail, Phone, Clock, Star } from "lucide-react";
import { DashboardLayout } from "@/components/dashboard/DashboardLayout";
import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { Avatar } from "@/components/ui/Avatar";
import { UpgradeGate } from "@/components/ui/UpgradeGate";
import { mockLeads } from "@/lib/mock-data";
import { formatRelative } from "@/lib/utils";
import { Lead } from "@/types";
import { useAuthStore } from "@/lib/auth-store"; 
import { useAppStore } from "@/lib/store";
import { api } from "@/lib/api";   

const statusConfig = {
  new: { label: "New", variant: "info" as const, icon: Clock },
  contacted: { label: "Contacted", variant: "warning" as const, icon: Mail },
  converted: { label: "Converted", variant: "success" as const, icon: Star },
};

function LeadRow({ lead, onStatusChange }: { lead: Lead; onStatusChange: (id: string, status: Lead["status"]) => void }) {
  const status = statusConfig[lead.status];
  const statusCycle: Lead["status"][] = ["new", "contacted", "converted"];
  const nextStatus = statusCycle[(statusCycle.indexOf(lead.status) + 1) % statusCycle.length];

  return (
    <tr className="border-b border-[var(--border-subtle)] hover:bg-[var(--surface-2)] transition-colors">
      <td className="px-4 py-3">
        <div className="flex items-center gap-3">
          <Avatar name={lead.name} size="sm" />
          <div>
            <p className="text-[13px] font-medium text-[var(--text-primary)]">{lead.name}</p>
          </div>
        </div>
      </td>
      <td className="px-4 py-3">
        <div className="flex items-center gap-1.5 text-[13px] text-[var(--text-secondary)]">
          <Mail size={12} className="text-[var(--text-muted)]" />
          {lead.email}
        </div>
        {lead.phone && (
          <div className="flex items-center gap-1.5 text-[12px] text-[var(--text-muted)] mt-0.5">
            <Phone size={11} />
            {lead.phone}
          </div>
        )}
      </td>
      <td className="px-4 py-3">
        <code className="bg-[var(--accent-dim)] text-[var(--accent-hover)] px-2 py-0.5 rounded text-[12px] font-mono font-semibold">
          {lead.source}
        </code>
      </td>
      <td className="px-4 py-3">
        <p className="text-[12px] text-[var(--text-secondary)] max-w-[150px] truncate">{lead.post}</p>
      </td>
      <td className="px-4 py-3">
        <span className="text-[12px] text-[var(--text-muted)]">{formatRelative(lead.capturedAt)}</span>
      </td>
      <td className="px-4 py-3">
        {/* FIXED: clicking badge cycles status new → contacted → converted */}
        <button
          onClick={() => onStatusChange(lead.id, nextStatus)}
          title={`Click to mark as ${nextStatus}`}
        >
          <Badge variant={status.variant} dot className="cursor-pointer hover:opacity-80 transition-opacity">
            {status.label}
          </Badge>
        </button>
      </td>
    </tr>
  );
}

export default function LeadsPage() {
  const [leads, setLeads] = useState(mockLeads);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<string>("all");
  const { igAccounts } = useAuthStore();
  const { isPreviewingPlan } = useAppStore();
  const isIgConnected = igAccounts.length > 0 && !isPreviewingPlan;

  useEffect(() => {
    if (!isIgConnected) return;
    api.leadsList().then(({ data }) => {
      if (data?.items) setLeads(data.items);
    });
  }, [isIgConnected]);

  const changeStatus = async (id: string, status: Lead["status"]) => {
      setLeads((prev) => prev.map((l) => (l.id === id ? { ...l, status } : l)));
      if (isIgConnected) {
        await api.leadsUpdateStatus(id, { status });
      }
  };

  const filtered = leads.filter((l) => {
    const matchSearch =
      l.name.toLowerCase().includes(search.toLowerCase()) ||
      l.email.toLowerCase().includes(search.toLowerCase());
    const matchFilter = filter === "all" || l.status === filter;
    return matchSearch && matchFilter;
  });

  const handleExportCSV =  async () => {
      if (isIgConnected) {
        // Backend streams a real CSV with all leads (not just current page/filter)
        const { data, error } = await api.leadsExport();
          if (error || !data) {
            console.error("Export failed:", error);
            return;
          }
          const blob = new Blob([data as unknown as string], { type: "text/csv" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = `driplink-leads-${new Date().toISOString().split("T")[0]}.csv`;
          a.click();
          URL.revokeObjectURL(url);
        }
      // Fallback: client-side CSV from mock data
      const headers = ["Name", "Email", "Phone", "Keyword", "Post", "Captured", "Status"];
      const rows = filtered.map((l) => [
        l.name, l.email, l.phone ?? "", l.source, l.post,
        new Date(l.capturedAt).toLocaleDateString("en-IN"), l.status,
      ]);
      const csv = [headers, ...rows].map((r) => r.map((v) => `"${v}"`).join(",")).join("\n");
      const blob = new Blob([csv], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `driplink-leads-${new Date().toISOString().split("T")[0]}.csv`;
      a.click();
      URL.revokeObjectURL(url);
  };

  const counts = {
    all: leads.length,
    new: leads.filter((l) => l.status === "new").length,
    contacted: leads.filter((l) => l.status === "contacted").length,
    converted: leads.filter((l) => l.status === "converted").length,
  };

  return (
    <DashboardLayout title="Leads" subtitle="Captured emails & phone numbers">
      <UpgradeGate
        feature="leadCapture"
        mode="replace"
        message="Lead capture isn't included on the Free or DM Starter plans. Upgrade to Link Pro or above."
      > 
        {/* ADD — preview banner */}
        {!isIgConnected && (
          <div className="mb-4 flex items-center gap-2.5 px-4 py-2.5 rounded-[var(--radius)] bg-[var(--accent-dim)] border border-[var(--accent)]40 text-[12px] text-[var(--accent-hover)]">
            <span>👁️</span>
            <span><strong>Preview mode</strong> — sample leads shown. Connect Instagram to see real captured leads.</span>
          </div>
        )}
        {/* Summary cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
          {[
            { label: "Total Leads", value: counts.all, color: "var(--accent)" },
            { label: "New", value: counts.new, color: "var(--accent)" },
            { label: "Contacted", value: counts.contacted, color: "var(--yellow)" },
            { label: "Converted", value: counts.converted, color: "var(--green)" },
          ].map((s) => (
            <Card key={s.label} className="text-center py-4">
              <p className="text-[22px] font-bold" style={{ color: s.color }}>{s.value}</p>
              <p className="text-[12px] text-[var(--text-muted)] mt-0.5">{s.label}</p>
            </Card>
          ))}
        </div>

        <Card>
          <CardHeader>
            <CardTitle>All Leads</CardTitle>
            <Button size="sm" variant="secondary" icon={<Download size={14} />} onClick={handleExportCSV}>
              Export CSV
            </Button>
          </CardHeader>

          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-3 mb-4">
            <Input
              placeholder="Search by name or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              icon={<Search size={15} />}
            />
            <div className="flex items-center gap-1 bg-[var(--surface-2)] rounded-[var(--radius-sm)] p-1 flex-shrink-0">
              {(["all", "new", "contacted", "converted"] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`px-3 py-1.5 rounded-[6px] text-[12px] font-medium capitalize transition-all ${
                    filter === f
                      ? "bg-[var(--surface-3)] text-[var(--text-primary)]"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {f} ({counts[f]})
                </button>
              ))}
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto -mx-1">
            <table className="w-full text-[13px] min-w-[640px]">
              <thead>
                <tr className="border-b border-[var(--border)]">
                  {["Lead", "Contact", "Keyword", "Post", "Captured", "Status"].map((h) => (
                    <th key={h} className="text-left px-4 pb-3 text-[12px] font-medium text-[var(--text-muted)]">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-12 text-[var(--text-muted)] text-[13px]">
                      No leads match your search
                    </td>
                  </tr>
                ) : (
                  filtered.map((lead) => <LeadRow key={lead.id} lead={lead} onStatusChange={changeStatus} />)
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </UpgradeGate>
    </DashboardLayout>
  );
}