"use client";
import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  Search, RefreshCw, ChevronRight, X, Send,
  Clock, CheckCircle, AlertCircle, XCircle, Inbox,
  MessageSquare, User, ShieldCheck, Tag, ArrowUpRight,
  Filter, MoreHorizontal, UserCheck,
} from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn, formatDate, formatRelative } from "@/lib/utils";
import { api } from "@/lib/api";

// ── Types ──────────────────────────────────────────────────────────────────────

type TicketStatus = "open" | "in_progress" | "resolved" | "closed" | "wont_fix";
type TicketPriority = "low" | "normal" | "high" | "critical";
type TicketType = "support" | "feature_request" | "bug_report";

interface Ticket {
  id: string;
  type: TicketType;
  subject: string;
  priority: TicketPriority;
  status: TicketStatus;
  assigned_to: string | null;
  resolved_at: string | null;
  admin_notes: string | null;
  created_at: string;
  updated_at: string;
  profiles: { id: string; display_name: string; email: string } | null;
}

interface Reply {
  id: string;
  author_role: "user" | "admin";
  body: string;
  is_resolution: boolean;
  created_at: string;
  user: { id: string; display_name: string } | null;
  admin: { id: string; display_name: string; email: string; role: string } | null;
}

interface TicketDetail extends Ticket {
  assignee: { id: string; display_name: string; email: string; role: string } | null;
  replies: Reply[];
}

interface Stats {
  byStatus: Record<TicketStatus, number>;
  actionable: number;
}

// ── Config maps ────────────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<TicketStatus, {
  label: string;
  badge: "warning" | "info" | "success" | "default" | "danger";
  icon: React.ElementType;
  dot?: string;
}> = {
  open:        { label: "Open",        badge: "warning", icon: AlertCircle,  dot: "bg-[var(--yellow)]" },
  in_progress: { label: "In Progress", badge: "info",    icon: Clock,        dot: "bg-[var(--accent)]" },
  resolved:    { label: "Resolved",    badge: "success", icon: CheckCircle,  dot: "bg-[var(--green)]" },
  closed:      { label: "Closed",      badge: "default", icon: XCircle,      dot: "bg-[var(--text-muted)]" },
  wont_fix:    { label: "Won't Fix",   badge: "danger",  icon: XCircle,      dot: "bg-[var(--orange)]" },
};

const PRIORITY_CONFIG: Record<TicketPriority, {
  label: string;
  badge: "danger" | "warning" | "default" | "info";
  dot: string;
}> = {
  critical: { label: "Critical", badge: "danger",  dot: "bg-[var(--orange)]" },
  high:     { label: "High",     badge: "warning", dot: "bg-[var(--yellow)]" },
  normal:   { label: "Normal",   badge: "default", dot: "bg-[var(--text-muted)]" },
  low:      { label: "Low",      badge: "info",    dot: "bg-[var(--accent)]" },
};

const TYPE_LABELS: Record<TicketType, string> = {
  support:         "Support",
  feature_request: "Feature Request",
  bug_report:      "Bug Report",
};

const NEXT_STATUSES: Record<TicketStatus, { value: TicketStatus; label: string }[]> = {
  open:        [{ value: "in_progress", label: "Mark In Progress" }, { value: "wont_fix", label: "Won't Fix" }],
  in_progress: [{ value: "resolved", label: "Mark Resolved" }, { value: "closed", label: "Close" }, { value: "open", label: "Reopen" }],
  resolved:    [{ value: "closed", label: "Close" }, { value: "open", label: "Reopen" }],
  closed:      [{ value: "open", label: "Reopen" }],
  wont_fix:    [{ value: "open", label: "Reopen" }],
};

// ── Stat card ──────────────────────────────────────────────────────────────────

function StatCard({
  label, value, active, color, icon: Icon, onClick,
}: {
  label: string; value: number; active?: boolean;
  color: string; icon: React.ElementType; onClick?: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "p-4 bg-[var(--surface)] border rounded-[var(--radius)] text-left w-full transition-all",
        active
          ? "border-[var(--accent)] bg-[var(--accent-dim)]"
          : "border-[var(--border)] hover:border-[var(--border-subtle)] hover:bg-[var(--surface-2)]"
      )}
    >
      <div className="flex items-center gap-2 mb-2">
        <Icon size={13} className={color} />
        <span className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wide">{label}</span>
      </div>
      <p className={cn("text-[26px] font-bold leading-none", color)}>{value}</p>
    </button>
  );
}

// ── Reply bubble ───────────────────────────────────────────────────────────────

function ReplyBubble({ reply }: { reply: Reply }) {
  const isAdmin = reply.author_role === "admin";
  const name = isAdmin
    ? (reply.admin?.display_name ?? "Admin")
    : (reply.user?.display_name ?? "User");

  return (
    <div className={cn("flex gap-3", isAdmin && "flex-row-reverse")}>
      {/* Avatar */}
      <div className={cn(
        "w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold flex-shrink-0 mt-0.5",
        isAdmin
          ? "bg-[var(--accent-dim)] text-[var(--accent)]"
          : "bg-[var(--surface-3)] text-[var(--text-secondary)]"
      )}>
        {name.charAt(0).toUpperCase()}
      </div>

      {/* Bubble */}
      <div className={cn("max-w-[78%] space-y-1", isAdmin && "items-end flex flex-col")}>
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold text-[var(--text-secondary)]">{name}</span>
          {isAdmin && (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[var(--accent-dim)] text-[var(--accent)] font-medium">
              Team
            </span>
          )}
          {reply.is_resolution && (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[var(--green-dim)] text-[var(--green)] font-medium flex items-center gap-1">
              <CheckCircle size={9} /> Resolution
            </span>
          )}
        </div>
        <div className={cn(
          "px-3.5 py-2.5 rounded-[12px] text-[13px] leading-relaxed",
          isAdmin
            ? "bg-[var(--accent)] text-white rounded-tr-[3px]"
            : "bg-[var(--surface-2)] text-[var(--text-primary)] border border-[var(--border)] rounded-tl-[3px]"
        )}>
          {reply.body}
        </div>
        <p className="text-[10px] text-[var(--text-muted)]">{formatRelative(reply.created_at)}</p>
      </div>
    </div>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────────

export default function AdminSupportPage() {
  // List state
  const [tickets, setTickets]       = useState<Ticket[]>([]);
  const [stats, setStats]           = useState<Stats | null>(null);
  const [total, setTotal]           = useState(0);
  const [loading, setLoading]       = useState(true);
  const [page, setPage]             = useState(1);
  const [search, setSearch]         = useState("");
  const [statusFilter, setStatusFilter] = useState<TicketStatus | "">("");
  const [priorityFilter, setPriorityFilter] = useState<TicketPriority | "">("");
  const [typeFilter, setTypeFilter] = useState<TicketType | "">("");
  const [showFilters, setShowFilters] = useState(false);

  // Detail drawer state
  const [selected, setSelected]     = useState<TicketDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Reply state
  const [replyBody, setReplyBody]   = useState("");
  const [isResolution, setIsResolution] = useState(false);
  const [sendingReply, setSendingReply] = useState(false);

  // Status action state
  const [statusLoading, setStatusLoading] = useState(false);
  const [showStatusMenu, setShowStatusMenu] = useState(false);

  const threadEndRef = useRef<HTMLDivElement>(null);
  const adminRole = typeof window !== "undefined"
    ? (localStorage.getItem("driplink_admin_role") ?? "support_admin")
    : "support_admin";
  const canAct = adminRole === "super_admin" || adminRole === "support_admin";

  // ── Data fetching ────────────────────────────────────────────────────────────

  const loadStats = useCallback(async () => {
    const { data } = await api.admin.supportStats();
    if (data) setStats(data as Stats);
  }, []);

  const loadTickets = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    params.set("page", String(page));
    params.set("limit", "20");
    if (search)        params.set("search", search);
    if (statusFilter)  params.set("status", statusFilter);
    if (priorityFilter) params.set("priority", priorityFilter);
    if (typeFilter)    params.set("type", typeFilter);
    const { data } = await api.admin.supportTickets(params.toString());
    if (data) {
    setTickets((data as any).data ?? data);
    setTotal((data as any).meta?.total ?? 0);
    }
    setLoading(false);
  }, [page, search, statusFilter, priorityFilter, typeFilter]);

  useEffect(() => { loadStats(); loadTickets(); }, [loadStats, loadTickets]);

  const openDetail = async (ticketId: string) => {
    setDetailLoading(true);
    setSelected(null);
    const { data } = await api.admin.supportTicketDetail(ticketId);
    if (data) setSelected(data as TicketDetail);
    setDetailLoading(false);
    setTimeout(() => threadEndRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
  };

  const handleStatusChange = async (newStatus: TicketStatus) => {
    if (!selected) return;
    setStatusLoading(true);
    setShowStatusMenu(false);
    await api.admin.updateTicketStatus(selected.id, { status: newStatus });
    setStatusLoading(false);
    await loadStats();
    await loadTickets();
    await openDetail(selected.id);
  };

  const handleSendReply = async () => {
    if (!selected || !replyBody.trim()) return;
    setSendingReply(true);
    await api.admin.replyToTicket(selected.id, { body: replyBody.trim(), is_resolution: isResolution });
    setReplyBody("");
    setIsResolution(false);
    setSendingReply(false);
    await loadStats();
    await loadTickets();
    await openDetail(selected.id);
    setTimeout(() => threadEndRef.current?.scrollIntoView({ behavior: "smooth" }), 150);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) handleSendReply();
  };

  const activeFilters = [statusFilter, priorityFilter, typeFilter].filter(Boolean).length;

  // ── Render ───────────────────────────────────────────────────────────────────

  return (
    <AdminLayout
      title="Support"
      subtitle={`${total.toLocaleString()} ticket${total !== 1 ? "s" : ""}${stats?.actionable ? ` · ${stats.actionable} need attention` : ""}`}
    >

      {/* ── Stat cards ── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-5">
        {(Object.entries(STATUS_CONFIG) as [TicketStatus, typeof STATUS_CONFIG[TicketStatus]][]).map(([key, cfg]) => (
          <StatCard
            key={key}
            label={cfg.label}
            value={stats?.byStatus[key] ?? 0}
            active={statusFilter === key}
            icon={cfg.icon}
            color={
              key === "open"        ? "text-[var(--yellow)]"    :
              key === "in_progress" ? "text-[var(--accent)]"    :
              key === "resolved"    ? "text-[var(--green)]"     :
              key === "wont_fix"    ? "text-[var(--orange)]"    :
              "text-[var(--text-muted)]"
            }
            onClick={() => {
              setStatusFilter(statusFilter === key ? "" : key);
              setPage(1);
            }}
          />
        ))}
      </div>

      {/* ── Toolbar ── */}
      <div className="flex flex-col sm:flex-row gap-2.5 mb-4">
        <div className="flex-1">
          <Input
            placeholder="Search by subject..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            icon={<Search size={14} />}
          />
        </div>
        <button
          onClick={() => setShowFilters(!showFilters)}
          className={cn(
            "flex items-center gap-2 px-3 h-10 rounded-[var(--radius-sm)] border text-[13px] font-medium transition-all",
            showFilters || activeFilters > 0
              ? "bg-[var(--accent-dim)] border-[var(--accent)] text-[var(--accent)]"
              : "bg-[var(--surface-2)] border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--accent)]"
          )}
        >
          <Filter size={13} />
          Filters
          {activeFilters > 0 && (
            <span className="w-4 h-4 rounded-full bg-[var(--accent)] text-white text-[10px] font-bold flex items-center justify-center">
              {activeFilters}
            </span>
          )}
        </button>
        <Button variant="secondary" icon={<RefreshCw size={13} />} size="sm" onClick={() => { loadStats(); loadTickets(); }}>
          Refresh
        </Button>
      </div>

      {/* ── Filter row ── */}
      {showFilters && (
        <div className="flex flex-wrap gap-2 mb-4 p-3 bg-[var(--surface-2)] border border-[var(--border)] rounded-[var(--radius-sm)]">
          <select
            value={priorityFilter}
            onChange={(e) => { setPriorityFilter(e.target.value as any); setPage(1); }}
            className="px-2.5 py-1.5 bg-[var(--surface)] border border-[var(--border)] rounded-[8px] text-[12px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
          >
            <option value="">All priorities</option>
            {(Object.entries(PRIORITY_CONFIG) as [TicketPriority, any][]).map(([k, v]) => (
              <option key={k} value={k}>{v.label}</option>
            ))}
          </select>
          <select
            value={typeFilter}
            onChange={(e) => { setTypeFilter(e.target.value as any); setPage(1); }}
            className="px-2.5 py-1.5 bg-[var(--surface)] border border-[var(--border)] rounded-[8px] text-[12px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
          >
            <option value="">All types</option>
            {(Object.entries(TYPE_LABELS) as [TicketType, string][]).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
          {activeFilters > 0 && (
            <button
              onClick={() => { setStatusFilter(""); setPriorityFilter(""); setTypeFilter(""); setPage(1); }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-[12px] text-[var(--orange)] hover:bg-[var(--orange-dim)] rounded-[8px] transition-colors"
            >
              <X size={11} /> Clear all
            </button>
          )}
        </div>
      )}

      {/* ── Table ── */}
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px]">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--surface-2)]">
                {["User", "Subject", "Type", "Priority", "Status", "Created", ""].map((h) => (
                  <th key={h} className="text-left px-4 py-3 text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wide whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                [...Array(8)].map((_, i) => (
                  <tr key={i} className="border-b border-[var(--border-subtle)]">
                    {[...Array(7)].map((_, j) => (
                      <td key={j} className="px-4 py-3"><Skeleton className="h-4 rounded" /></td>
                    ))}
                  </tr>
                ))
              ) : tickets.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-16">
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-12 h-12 rounded-2xl bg-[var(--surface-2)] flex items-center justify-center">
                        <Inbox size={22} className="text-[var(--text-muted)]" />
                      </div>
                      <p className="text-[14px] font-semibold text-[var(--text-primary)]">No tickets found</p>
                      <p className="text-[12px] text-[var(--text-muted)]">
                        {activeFilters > 0 || search ? "Try adjusting your filters." : "All clear — no support tickets yet."}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : tickets.map((t) => {
                const statusCfg   = STATUS_CONFIG[t.status];
                const priorityCfg = PRIORITY_CONFIG[t.priority];
                const StatusIcon  = statusCfg.icon;
                return (
                  <tr
                    key={t.id}
                    className="border-b border-[var(--border-subtle)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
                    onClick={() => openDetail(t.id)}
                  >
                    {/* User */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-[var(--surface-3)] flex items-center justify-center text-[10px] font-bold text-[var(--text-secondary)] flex-shrink-0">
                          {t.profiles?.display_name?.charAt(0) ?? "?"}
                        </div>
                        <div className="min-w-0">
                          <p className="text-[12px] font-medium text-[var(--text-primary)] truncate max-w-[110px]">
                            {t.profiles?.display_name ?? "—"}
                          </p>
                          <p className="text-[10px] text-[var(--text-muted)] truncate max-w-[110px]">
                            {t.profiles?.email ?? ""}
                          </p>
                        </div>
                      </div>
                    </td>

                    {/* Subject */}
                    <td className="px-4 py-3 max-w-[220px]">
                      <p className="text-[13px] text-[var(--text-primary)] truncate">{t.subject}</p>
                      <p className="text-[10px] text-[var(--text-muted)] font-mono mt-0.5">#{t.id.slice(0, 8)}</p>
                    </td>

                    {/* Type */}
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="text-[11px] text-[var(--text-muted)]">{TYPE_LABELS[t.type]}</span>
                    </td>

                    {/* Priority */}
                    <td className="px-4 py-3">
                      <Badge variant={priorityCfg.badge} dot>{priorityCfg.label}</Badge>
                    </td>

                    {/* Status */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <StatusIcon size={13} className={
                          t.status === "open"        ? "text-[var(--yellow)]"  :
                          t.status === "in_progress" ? "text-[var(--accent)]"  :
                          t.status === "resolved"    ? "text-[var(--green)]"   :
                          t.status === "wont_fix"    ? "text-[var(--orange)]"  :
                          "text-[var(--text-muted)]"
                        } />
                        <Badge variant={statusCfg.badge}>{statusCfg.label}</Badge>
                      </div>
                    </td>

                    {/* Created */}
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="text-[11px] text-[var(--text-muted)]">{formatRelative(t.created_at)}</span>
                    </td>

                    {/* Action */}
                    <td className="px-4 py-3">
                      <ChevronRight size={14} className="text-[var(--text-muted)]" />
                    </td>
                  </tr>
                );
              })}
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
            <Button size="sm" variant="secondary" disabled={tickets.length < 20} onClick={() => setPage(p => p + 1)}>Next</Button>
          </div>
        </div>
      </div>

      {/* ── Detail drawer ── */}
      {(selected || detailLoading) && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="fixed inset-0 bg-black/40" onClick={() => setSelected(null)} />
          <div className="relative w-full max-w-lg bg-[var(--surface)] border-l border-[var(--border)] h-full flex flex-col z-10">

            {/* Header */}
            <div className="flex-shrink-0 px-5 py-4 border-b border-[var(--border)]">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  {detailLoading && !selected ? (
                    <Skeleton className="h-5 w-48 mb-1.5" />
                  ) : (
                    <>
                      <p className="text-[10px] font-mono text-[var(--text-muted)] mb-1">#{selected?.id.slice(0, 8)}</p>
                      <h2 className="text-[15px] font-bold text-[var(--text-primary)] leading-snug line-clamp-2">
                        {selected?.subject}
                      </h2>
                    </>
                  )}
                </div>
                <button
                  onClick={() => setSelected(null)}
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface-2)] flex-shrink-0 mt-0.5"
                >
                  <X size={15} />
                </button>
              </div>

              {selected && (
                <div className="flex flex-wrap items-center gap-2 mt-3">
                  <Badge variant={STATUS_CONFIG[selected.status].badge}>
                    {STATUS_CONFIG[selected.status].label}
                  </Badge>
                  <Badge variant={PRIORITY_CONFIG[selected.priority].badge} dot>
                    {PRIORITY_CONFIG[selected.priority].label}
                  </Badge>
                  <span className="text-[11px] text-[var(--text-muted)] flex items-center gap-1">
                    <Tag size={10} /> {TYPE_LABELS[selected.type]}
                  </span>
                  <span className="text-[11px] text-[var(--text-muted)] flex items-center gap-1 ml-auto">
                    <Clock size={10} /> {formatRelative(selected.created_at)}
                  </span>
                </div>
              )}
            </div>

            {/* User info + actions bar */}
            {selected && (
              <div className="flex-shrink-0 px-5 py-3 border-b border-[var(--border)] bg-[var(--surface-2)] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-7 h-7 rounded-full bg-[var(--accent-dim)] flex items-center justify-center text-[11px] font-bold text-[var(--accent)] flex-shrink-0">
                    {selected.profiles?.display_name?.charAt(0) ?? "?"}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[12px] font-semibold text-[var(--text-primary)] truncate">
                      {selected.profiles?.display_name}
                    </p>
                    <p className="text-[10px] text-[var(--text-muted)] truncate">{selected.profiles?.email}</p>
                  </div>
                </div>

                {/* Status action menu */}
                {canAct && (
                  <div className="relative flex-shrink-0">
                    <button
                      onClick={() => setShowStatusMenu(!showStatusMenu)}
                      disabled={statusLoading}
                      className={cn(
                        "flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] text-[12px] font-medium border transition-all",
                        "bg-[var(--surface)] border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                      )}
                    >
                      {statusLoading ? (
                        <RefreshCw size={11} className="animate-spin" />
                      ) : (
                        <MoreHorizontal size={13} />
                      )}
                      Actions
                    </button>

                    {showStatusMenu && (
                      <div className="absolute right-0 top-full mt-1.5 w-48 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius-sm)] shadow-lg z-20 overflow-hidden">
                        {NEXT_STATUSES[selected.status].map((action) => (
                          <button
                            key={action.value}
                            onClick={() => handleStatusChange(action.value)}
                            className="w-full text-left px-3.5 py-2.5 text-[13px] text-[var(--text-secondary)] hover:bg-[var(--surface-2)] hover:text-[var(--text-primary)] transition-colors flex items-center gap-2"
                          >
                            {React.createElement(STATUS_CONFIG[action.value].icon, { size: 13 })}
                            {action.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Description + thread */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
              {detailLoading && !selected && (
                <div className="space-y-3">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-4 w-1/2" />
                </div>
              )}

              {selected && (
                <>
                  {/* Original description */}
                  <div className="p-4 bg-[var(--surface-2)] border border-[var(--border)] rounded-[var(--radius-sm)]">
                    <div className="flex items-center gap-1.5 mb-2.5">
                      <MessageSquare size={12} className="text-[var(--text-muted)]" />
                      <span className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wide">Original Request</span>
                    </div>
                    <p className="text-[13px] text-[var(--text-primary)] leading-relaxed whitespace-pre-wrap">
                      {/* description is on the ticket itself */}
                      {(selected as any).description}
                    </p>
                    <p className="text-[10px] text-[var(--text-muted)] mt-2">{formatDate(selected.created_at)}</p>
                  </div>

                  {/* Reply thread */}
                  {selected.replies.length > 0 && (
                    <div className="space-y-4">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-px bg-[var(--border)]" />
                        <span className="text-[10px] text-[var(--text-muted)] font-medium uppercase tracking-wide">
                          {selected.replies.length} repl{selected.replies.length === 1 ? "y" : "ies"}
                        </span>
                        <div className="flex-1 h-px bg-[var(--border)]" />
                      </div>
                      {selected.replies.map((reply) => (
                        <ReplyBubble key={reply.id} reply={reply} />
                      ))}
                    </div>
                  )}

                  {/* Admin notes (internal) */}
                  {selected.admin_notes && (
                    <div className="p-3 bg-[var(--yellow-dim)] border border-[var(--yellow)]30 rounded-[var(--radius-sm)]">
                      <p className="text-[10px] font-semibold text-[var(--yellow)] uppercase tracking-wide mb-1">Internal Note</p>
                      <p className="text-[12px] text-[var(--text-secondary)]">{selected.admin_notes}</p>
                    </div>
                  )}

                  {/* Resolved notice */}
                  {selected.resolved_at && (
                    <div className="flex items-center gap-2 p-3 bg-[var(--green-dim)] border border-[var(--green)]30 rounded-[var(--radius-sm)]">
                      <CheckCircle size={13} className="text-[var(--green)]" />
                      <p className="text-[12px] text-[var(--green)] font-medium">
                        Resolved {formatRelative(selected.resolved_at)}
                      </p>
                    </div>
                  )}

                  <div ref={threadEndRef} />
                </>
              )}
            </div>

            {/* Reply box */}
            {selected && canAct && !["closed", "wont_fix"].includes(selected.status) && (
              <div className="flex-shrink-0 border-t border-[var(--border)] px-5 py-4 space-y-3 bg-[var(--surface)]">
                <Textarea
                  placeholder="Write a reply… (⌘ + Enter to send)"
                  value={replyBody}
                  onChange={(e) => setReplyBody(e.target.value)}
                  onKeyDown={handleKeyDown}
                  rows={3}
                  className="resize-none text-[13px]"
                />
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <div
                      onClick={() => setIsResolution(!isResolution)}
                      className={cn(
                        "w-8 h-4 rounded-full transition-all relative",
                        isResolution ? "bg-[var(--green)]" : "bg-[var(--surface-3)]"
                      )}
                    >
                      <div className={cn(
                        "absolute top-0.5 w-3 h-3 rounded-full bg-white shadow transition-all",
                        isResolution ? "left-4" : "left-0.5"
                      )} />
                    </div>
                    <span className="text-[12px] text-[var(--text-muted)]">Mark as resolution</span>
                  </label>
                  <Button
                    size="sm"
                    variant="primary"
                    icon={<Send size={12} />}
                    disabled={!replyBody.trim() || sendingReply}
                    loading={sendingReply}
                    onClick={handleSendReply}
                  >
                    Send Reply
                  </Button>
                </div>
              </div>
            )}

            {/* Closed / won't fix notice */}
            {selected && ["closed", "wont_fix"].includes(selected.status) && (
              <div className="flex-shrink-0 border-t border-[var(--border)] px-5 py-3 bg-[var(--surface-2)]">
                <p className="text-[12px] text-[var(--text-muted)] text-center">
                  This ticket is {selected.status === "wont_fix" ? "marked won't fix" : "closed"}.
                  Use Actions to reopen it.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </AdminLayout>
  );
}