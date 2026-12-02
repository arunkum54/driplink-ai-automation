"use client";
import React, { useState, useEffect, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import {
  LifeBuoy, Send, CheckCircle, X, MessageSquare, RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { api } from "@/lib/api";
import { cn, formatRelative } from "@/lib/utils";

// ── Types ──────────────────────────────────────────────────────────────────────

type TicketStatus = "open" | "in_progress" | "resolved" | "closed" | "wont_fix";
type TicketType = "support" | "feature_request" | "bug_report";
type TicketPriority = "low" | "normal" | "high";

interface Reply {
  id: string;
  author_role: "user" | "admin";
  body: string;
  is_resolution: boolean;
  created_at: string;
}

interface TicketDetail {
  id: string;
  type: TicketType;
  subject: string;
  description: string;
  priority: TicketPriority;
  status: TicketStatus;
  created_at: string;
  replies: Reply[];
}

// ── Config ─────────────────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<
  TicketStatus,
  { label: string; variant: "success" | "warning" | "info" | "default" | "danger" }
> = {
  open:        { label: "Open",        variant: "warning" },
  in_progress: { label: "In Progress", variant: "info" },
  resolved:    { label: "Resolved",    variant: "success" },
  closed:      { label: "Closed",      variant: "default" },
  wont_fix:    { label: "Won't Fix",   variant: "danger" },
};

const TERMINAL_STATUSES: TicketStatus[] = ["resolved", "closed", "wont_fix"];

// ── Reply bubble ───────────────────────────────────────────────────────────────

function ReplyBubble({ reply }: { reply: Reply }) {
  const isAdmin = reply.author_role === "admin";
  return (
    <div className={cn("flex gap-3", !isAdmin && "flex-row-reverse")}>
      <div
        className={cn(
          "w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold flex-shrink-0 mt-0.5",
          isAdmin
            ? "bg-[var(--accent-dim)] text-[var(--accent)]"
            : "bg-[var(--surface-3)] text-[var(--text-secondary)]"
        )}
      >
        {isAdmin ? "S" : "Y"}
      </div>
      <div className={cn("max-w-[78%] space-y-1", !isAdmin && "items-end flex flex-col")}>
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
            {isAdmin ? "Support Team" : "You"}
          </span>
          {reply.is_resolution && (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[var(--green-dim)] text-[var(--green)] font-medium flex items-center gap-1">
              <CheckCircle size={9} /> Resolution
            </span>
          )}
        </div>
        <div
          className={cn(
            "px-3.5 py-2.5 rounded-[12px] text-[13px] leading-relaxed",
            isAdmin
              ? "bg-[var(--accent)] text-white rounded-tl-[3px]"
              : "bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text-primary)] rounded-tr-[3px]"
          )}
        >
          {reply.body}
        </div>
        <p className="text-[10px] text-[var(--text-muted)]">{formatRelative(reply.created_at)}</p>
      </div>
    </div>
  );
}

// ── Ticket Detail Drawer ───────────────────────────────────────────────────────

function TicketDrawer({
  ticketId,
  onClose,
}: {
  ticketId: string | null;
  onClose: () => void;
}) {
  const [ticket, setTicket] = useState<TicketDetail | null>(null);
  const [loading, setLoading] = useState(false);

  // Reply state
  const [replyBody, setReplyBody] = useState("");
  const [sending, setSending] = useState(false);
  const [replyError, setReplyError] = useState<string | null>(null);

  const threadEndRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async (id: string) => {
    setLoading(true);
    const { data } = await api.getTicketDetail(id);
    if (data) setTicket(data as TicketDetail);
    setLoading(false);
    setTimeout(() => threadEndRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
  }, []);

  useEffect(() => {
    if (ticketId) {
      setTicket(null);
      setReplyBody("");
      setReplyError(null);
      load(ticketId);
    }
  }, [ticketId, load]);

  const handleSendReply = async () => {
    if (!ticket || !replyBody.trim()) return;
    setSending(true);
    setReplyError(null);
    const { error } = await (api as any).replyToTicket(ticket.id, { body: replyBody.trim() });
    if (error) {
      setReplyError(typeof error === "string" ? error : "Failed to send reply. Please try again.");
      setSending(false);
      return;
    }
    setReplyBody("");
    setSending(false);
    await load(ticket.id);
    setTimeout(() => threadEndRef.current?.scrollIntoView({ behavior: "smooth" }), 150);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) handleSendReply();
  };

  const isTerminal = ticket ? TERMINAL_STATUSES.includes(ticket.status) : false;
  const canReply = ticket && !isTerminal;

  if (!ticketId) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div className="fixed inset-0 bg-black/40" onClick={onClose} />

      {/* Panel */}
      <div className="relative w-full max-w-lg bg-[var(--surface)] border-l border-[var(--border)] h-full flex flex-col z-10">

        {/* Header */}
        <div className="flex-shrink-0 px-5 py-4 border-b border-[var(--border)] flex items-start justify-between gap-3">
          <div className="min-w-0">
            {loading && !ticket ? (
              <>
                <Skeleton className="h-3 w-20 mb-2" />
                <Skeleton className="h-5 w-64" />
              </>
            ) : (
              <>
                <p className="text-[10px] font-mono text-[var(--text-muted)] mb-1">
                  #{ticket?.id.slice(0, 8)}
                </p>
                <h2 className="text-[15px] font-bold text-[var(--text-primary)] leading-snug line-clamp-2">
                  {ticket?.subject}
                </h2>
                {ticket && (
                  <div className="flex items-center gap-2 mt-2">
                    <Badge variant={STATUS_CONFIG[ticket.status]?.variant ?? "default"}>
                      {STATUS_CONFIG[ticket.status]?.label ?? ticket.status}
                    </Badge>
                  </div>
                )}
              </>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface-2)] flex-shrink-0 mt-0.5"
          >
            <X size={15} />
          </button>
        </div>

        {/* Thread */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {loading && !ticket ? (
            <div className="space-y-3">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          ) : ticket && (
            <>
              {/* Original request */}
              <div className="p-4 bg-[var(--surface-2)] border border-[var(--border)] rounded-[var(--radius-sm)]">
                <div className="flex items-center gap-1.5 mb-2">
                  <MessageSquare size={12} className="text-[var(--text-muted)]" />
                  <span className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wide">
                    Your Request
                  </span>
                </div>
                <p className="text-[13px] text-[var(--text-primary)] leading-relaxed whitespace-pre-wrap">
                  {ticket.description}
                </p>
                <p className="text-[10px] text-[var(--text-muted)] mt-2">
                  {formatRelative(ticket.created_at)}
                </p>
              </div>

              {/* Replies */}
              {ticket.replies?.length > 0 ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-px bg-[var(--border)]" />
                    <span className="text-[10px] text-[var(--text-muted)] font-medium uppercase tracking-wide">
                      {ticket.replies.length} repl{ticket.replies.length === 1 ? "y" : "ies"}
                    </span>
                    <div className="flex-1 h-px bg-[var(--border)]" />
                  </div>
                  {ticket.replies.map((reply) => (
                    <ReplyBubble key={reply.id} reply={reply} />
                  ))}
                </div>
              ) : (
                <p className="text-center text-[12px] text-[var(--text-muted)] py-4">
                  No replies yet. We'll get back to you within 24 hours.
                </p>
              )}

              {/* Terminal status notice */}
              {isTerminal && (
                <div className="p-3 bg-[var(--surface-2)] border border-[var(--border)] rounded-[var(--radius-sm)] text-center">
                  <p className="text-[12px] text-[var(--text-muted)]">
                    This ticket is{" "}
                    {ticket.status === "wont_fix" ? "marked won't fix" : ticket.status}.
                    {" "}Please open a new ticket if you need further help.
                  </p>
                </div>
              )}

              <div ref={threadEndRef} />
            </>
          )}
        </div>

        {/* Reply box — only shown for non-terminal tickets */}
        {canReply && (
          <div className="flex-shrink-0 border-t border-[var(--border)] px-5 py-4 space-y-3 bg-[var(--surface)]">
            <label className="text-[12px] font-medium text-[var(--text-secondary)] block">
              Add a reply
            </label>
            <textarea
              rows={3}
              value={replyBody}
              onChange={(e) => setReplyBody(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Write your follow-up message… (⌘ + Enter to send)"
              className="w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface-2)] text-[13px] text-[var(--text-primary)] placeholder-[var(--text-muted)] px-3.5 py-2.5 resize-none focus:outline-none focus:border-[var(--accent)] transition-colors"
            />
            {replyError && (
              <p className="text-[12px] text-[var(--orange)]">{replyError}</p>
            )}
            <div className="flex items-center justify-between">
              <p className="text-[11px] text-[var(--text-muted)]">⌘ + Enter to send</p>
              <Button
                size="sm"
                variant="primary"
                icon={<Send size={12} />}
                disabled={!replyBody.trim() || sending}
                loading={sending}
                onClick={handleSendReply}
              >
                Send Reply
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

// ── Main SupportSection ────────────────────────────────────────────────────────

export function SupportSection() {
  const [tickets, setTickets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  // New ticket form
  const [type, setType] = useState<TicketType>("support");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<TicketPriority>("normal");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Drawer
  const [openTicketId, setOpenTicketId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data } = await api.supportTickets();
    if (data) setTickets((data as any).data ?? data);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleSubmit = async () => {
    if (!subject.trim() || !description.trim()) return;
    setSubmitting(true);
    setFormError(null);
    const { error } = await api.createTicket({ type, subject, description, priority });
    if (error) {
      setFormError(typeof error === "string" ? error : "Failed to submit ticket.");
      setSubmitting(false);
      return;
    }
    setSubmitted(true);
    setShowForm(false);
    setSubject("");
    setDescription("");
    setType("support");
    setPriority("normal");
    setSubmitting(false);
    await load();
  };

  return (
    <div className="space-y-4">
      {/* Success banner */}
      {submitted && (
        <div className="flex items-center gap-2.5 p-3 bg-[var(--green-dim)] border border-[var(--green)]30 rounded-[var(--radius-sm)]">
          <CheckCircle size={14} className="text-[var(--green)]" />
          <p className="text-[12px] text-[var(--green)] font-medium">
            Ticket submitted! We'll reply within 24 hours.
          </p>
        </div>
      )}

      {/* Header row */}
      <div className="flex items-center justify-between">
        <p className="text-[13px] text-[var(--text-muted)]">
          Submit tickets, report bugs, or request features.
        </p>
        <div className="flex items-center gap-2">
          <button
            onClick={() => load()}
            className="p-1.5 rounded-[var(--radius-sm)] text-[var(--text-muted)] hover:bg-[var(--surface-2)] transition-colors"
            title="Refresh"
          >
            <RefreshCw size={13} />
          </button>
          <Button
            size="sm"
            variant="secondary"
            icon={<Send size={13} />}
            onClick={() => { setShowForm(!showForm); setSubmitted(false); }}
          >
            New Ticket
          </Button>
        </div>
      </div>

      {/* New ticket form */}
      {showForm && (
        <div className="p-4 bg-[var(--surface-2)] border border-[var(--border)] rounded-[var(--radius)] space-y-3">
          {/* Type selector */}
          <div className="flex gap-2">
            {(["support", "feature_request", "bug_report"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setType(t)}
                className={cn(
                  "flex-1 py-2 text-[11px] font-medium rounded-[8px] border transition-all",
                  type === t
                    ? "bg-[var(--accent-dim)] border-[var(--accent)] text-[var(--accent-hover)]"
                    : "border-[var(--border)] text-[var(--text-muted)] hover:bg-[var(--surface-3)]"
                )}
              >
                {t === "support" ? "Support" : t === "feature_request" ? "Feature" : "Bug"}
              </button>
            ))}
          </div>

          <Input
            label="Subject"
            placeholder="Describe your issue briefly"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
          />

          <div>
            <label className="text-[12px] font-medium text-[var(--text-secondary)] mb-1.5 block">
              Description
            </label>
            <textarea
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Provide as much detail as possible..."
              className="w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface-2)] text-[13px] text-[var(--text-primary)] placeholder-[var(--text-muted)] px-3.5 py-2.5 resize-none focus:outline-none focus:border-[var(--accent)] transition-colors"
            />
          </div>

          {/* Priority */}
          <div className="flex items-center gap-2">
            <span className="text-[12px] text-[var(--text-muted)]">Priority:</span>
            {(["low", "normal", "high"] as const).map((p) => (
              <button
                key={p}
                onClick={() => setPriority(p)}
                className={cn(
                  "px-2.5 py-1 text-[11px] font-medium rounded-full border transition-all capitalize",
                  priority === p
                    ? p === "high"
                      ? "bg-[var(--orange-dim)] border-[var(--orange)] text-[var(--orange)]"
                      : p === "normal"
                      ? "bg-[var(--accent-dim)] border-[var(--accent)] text-[var(--accent)]"
                      : "bg-[var(--surface-3)] border-[var(--border)] text-[var(--text-primary)]"
                    : "border-[var(--border)] text-[var(--text-muted)]"
                )}
              >
                {p}
              </button>
            ))}
          </div>

          {formError && <p className="text-[12px] text-[var(--orange)]">{formError}</p>}

          <div className="flex gap-2">
            <Button size="sm" loading={submitting} onClick={handleSubmit} disabled={!subject.trim() || !description.trim()}>
              Submit Ticket
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setShowForm(false)}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      {/* Ticket list */}
      {loading ? (
        <div className="space-y-2">
          {[...Array(2)].map((_, i) => (
            <Skeleton key={i} className="h-16 rounded-[var(--radius)]" />
          ))}
        </div>
      ) : tickets.length === 0 ? (
        <div className="text-center py-8">
          <LifeBuoy size={28} className="mx-auto text-[var(--text-muted)] mb-2" />
          <p className="text-[13px] text-[var(--text-muted)]">No tickets yet</p>
        </div>
      ) : (
        <div className="space-y-2">
          {tickets.map((t) => {
            const cfg = STATUS_CONFIG[t.status as TicketStatus] ?? STATUS_CONFIG.open;
            const hasUnread = t.replies_count > 0; // optional indicator if API returns it
            return (
              <div
                key={t.id}
                onClick={() => setOpenTicketId(t.id)}
                className="p-3.5 bg-[var(--surface-2)] border border-[var(--border)] rounded-[var(--radius-sm)] cursor-pointer hover:border-[var(--accent)] transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-medium text-[var(--text-primary)] truncate">
                      {t.subject}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      #{t.id.slice(0, 8)} · {formatRelative(t.created_at)}
                    </p>
                  </div>
                  <Badge variant={cfg.variant}>{cfg.label}</Badge>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Ticket detail drawer (portal) */}
      {typeof window !== "undefined" && (
        <TicketDrawer
          ticketId={openTicketId}
          onClose={() => setOpenTicketId(null)}
        />
      )}
    </div>
  );
}