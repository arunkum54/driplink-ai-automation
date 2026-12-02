"use client";
// src/app/admin/automation-rules/page.tsx

import React, { useState, useEffect, useCallback } from "react";
import {
  Shield, Plus, Trash2, Pencil, Save, RefreshCw,
  ChevronDown, ChevronUp, X, Check, Info, Search, Zap,
} from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { Toggle } from "@/components/ui/Toggle";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api";

// ─── Types ────────────────────────────────────────────────────────────────────

interface AutomationRule {
  id: string;
  name: string;
  trigger_type: string;
  trigger_value: string;
  action_type: string;
  action_config: Record<string, unknown>;
  is_active: boolean;
  priority: number;
  match_count?: number;
  created_at?: string;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const TRIGGER_TYPES = [
  { value: "keyword_comment",  label: "Keyword in comment" },
  { value: "account_type",     label: "Account type" },
  { value: "account_age_days", label: "Account age (days)" },
  { value: "dm_volume",        label: "DM volume" },
  { value: "follower_count",   label: "Follower count" },
  { value: "post_type",        label: "Post type" },
];

const ACTION_TYPES = [
  { value: "block_user",      label: "Block user" },
  { value: "auto_approve_dm", label: "Auto-approve DM" },
  { value: "flag_review",     label: "Flag for review" },
  { value: "throttle",        label: "Throttle rate" },
  { value: "send_warning",    label: "Send warning message" },
  { value: "skip_queue",      label: "Skip DM queue" },
];

const ACTION_BADGE: Record<string, "danger" | "success" | "warning" | "info" | "purple" | "default"> = {
  block_user:      "danger",
  auto_approve_dm: "success",
  flag_review:     "warning",
  throttle:        "warning",
  send_warning:    "info",
  skip_queue:      "purple",
};

const EMPTY_FORM = {
  name: "",
  trigger_type: "keyword_comment",
  trigger_value: "",
  action_type: "flag_review",
  action_config_raw: "{}",
  is_active: true,
  priority: 10,
};

// ─── Rule Form ────────────────────────────────────────────────────────────────

function RuleForm({
  initial,
  onSave,
  onCancel,
  saving,
}: {
  initial?: AutomationRule | null;
  onSave: (data: any) => void;
  onCancel: () => void;
  saving: boolean;
}) {
  const [form, setForm] = useState(() =>
    initial
      ? { ...initial, action_config_raw: JSON.stringify(initial.action_config ?? {}, null, 2) }
      : EMPTY_FORM
  );
  const [jsonError, setJsonError] = useState<string | null>(null);

  const set = (key: string, val: unknown) => setForm((f) => ({ ...f, [key]: val }));

  const handleSave = () => {
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(form.action_config_raw || "{}");
      setJsonError(null);
    } catch {
      setJsonError("Invalid JSON — fix the action config.");
      return;
    }
    onSave({ ...form, action_config: parsed });
  };

  return (
    <div className="p-5 flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <Input
            label="Rule name"
            value={form.name}
            onChange={(e) => set("name", e.target.value)}
            placeholder="e.g. Block spam keywords"
            required
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-[13px] font-medium text-[var(--text-secondary)]">Trigger type</label>
          <select
            value={form.trigger_type}
            onChange={(e) => set("trigger_type", e.target.value)}
            className="h-10 px-3 bg-[var(--surface-2)] border border-[var(--border)] rounded-[var(--radius-sm)] text-[14px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
          >
            {TRIGGER_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </div>

        <Input
          label="Trigger value"
          value={form.trigger_value}
          onChange={(e) => set("trigger_value", e.target.value)}
          placeholder='e.g. spam|fake  or  > 1000'
          hint="Use | for OR, < / > for comparisons"
        />

        <div className="flex flex-col gap-1.5">
          <label className="text-[13px] font-medium text-[var(--text-secondary)]">Action type</label>
          <select
            value={form.action_type}
            onChange={(e) => set("action_type", e.target.value)}
            className="h-10 px-3 bg-[var(--surface-2)] border border-[var(--border)] rounded-[var(--radius-sm)] text-[14px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
          >
            {ACTION_TYPES.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
          </select>
        </div>

        <Input
          label="Priority"
          type="number"
          value={String(form.priority)}
          onChange={(e) => set("priority", Number(e.target.value))}
          hint="Lower number = runs first"
        />

        <div className="col-span-2">
          <Textarea
            label="Action config (JSON)"
            value={form.action_config_raw}
            onChange={(e) => set("action_config_raw", e.target.value)}
            rows={4}
            placeholder='Optional. e.g. {"max_per_hour": 50}'
            error={jsonError ?? undefined}
            hint={!jsonError ? "Optional JSON config passed to the action handler" : undefined}
            className="font-mono text-[13px]"
          />
        </div>

        <div className="col-span-2">
          <Toggle
            checked={form.is_active}
            onChange={(v) => set("is_active", v)}
            label="Rule active"
          />
        </div>
      </div>

      <div className="flex gap-2 pt-1">
        <Button onClick={handleSave} loading={saving} icon={<Save size={13} />}>
          {initial?.id ? "Save changes" : "Create rule"}
        </Button>
        <Button variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </div>
  );
}

// ─── Rule Row ─────────────────────────────────────────────────────────────────

function RuleRow({
  rule,
  onEdit,
  onDelete,
  onToggle,
  deleting,
  toggling,
}: {
  rule: AutomationRule;
  onEdit: (r: AutomationRule) => void;
  onDelete: (id: string) => void;
  onToggle: (r: AutomationRule) => void;
  deleting: string | null;
  toggling: string | null;
}) {
  const [expanded, setExpanded]   = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);

  const actionLabel  = ACTION_TYPES.find((a) => a.value === rule.action_type)?.label  ?? rule.action_type;
  const triggerLabel = TRIGGER_TYPES.find((t) => t.value === rule.trigger_type)?.label ?? rule.trigger_type;
  const hasConfig    = rule.action_config && Object.keys(rule.action_config).length > 0;

  return (
    <div className="border-b border-[var(--border-subtle)] last:border-none">
      <div className="flex items-center gap-3 px-4 py-3.5 hover:bg-[var(--surface-2)] transition-colors">
        {/* Priority */}
        <div className="w-7 h-7 rounded-[6px] bg-[var(--surface-2)] border border-[var(--border)] flex items-center justify-center text-[11px] font-bold text-[var(--text-muted)] flex-shrink-0">
          {rule.priority}
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[13px] font-semibold text-[var(--text-primary)]">{rule.name}</span>
            <Badge variant={rule.is_active ? "success" : "default"} dot>
              {rule.is_active ? "Active" : "Paused"}
            </Badge>
            <Badge variant={ACTION_BADGE[rule.action_type] ?? "default"}>{actionLabel}</Badge>
          </div>
          <p className="text-[11px] text-[var(--text-muted)] mt-1">
            {triggerLabel}:{" "}
            <code className="font-mono bg-[var(--surface-2)] px-1.5 py-0.5 rounded text-[11px]">
              {rule.trigger_value || "—"}
            </code>
            <span className="ml-2">· {(rule.match_count ?? 0).toLocaleString()} matches</span>
          </p>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <Toggle
            checked={rule.is_active}
            onChange={() => onToggle(rule)}
            disabled={toggling === rule.id}
            size="sm"
          />
          <button
            onClick={() => { setExpanded((e) => !e); setConfirmDel(false); }}
            className="w-7 h-7 rounded-[var(--radius-sm)] border border-[var(--border)] flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--surface-2)] transition-colors"
          >
            {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="px-4 pb-4 border-t border-[var(--border-subtle)]">
          {hasConfig && (
            <div className="mt-3 mb-3 p-3 bg-[var(--surface-2)] rounded-[var(--radius-sm)] border border-[var(--border)]">
              <p className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest mb-2">Action config</p>
              <pre className="text-[11px] font-mono text-[var(--text-secondary)] m-0">
                {JSON.stringify(rule.action_config, null, 2)}
              </pre>
            </div>
          )}
          {!confirmDel ? (
            <div className="flex gap-2 mt-3">
              <Button size="sm" variant="secondary" icon={<Pencil size={12} />} onClick={() => onEdit(rule)}>Edit</Button>
              <Button size="sm" variant="danger" icon={<Trash2 size={12} />} onClick={() => setConfirmDel(true)}>Delete</Button>
            </div>
          ) : (
            <div className="flex items-center gap-3 mt-3 p-3 bg-[var(--orange-dim)] border border-[var(--orange)]/25 rounded-[var(--radius-sm)]">
              <span className="text-[12px] text-[var(--orange)] flex-1">Delete this rule permanently?</span>
              <Button size="sm" variant="danger" loading={deleting === rule.id} icon={<Check size={12} />} onClick={() => onDelete(rule.id)}>
                Delete
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirmDel(false)}>Cancel</Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Stats bar ────────────────────────────────────────────────────────────────

function StatsBar({ rules }: { rules: AutomationRule[] }) {
  const active       = rules.filter((r) => r.is_active).length;
  const totalMatches = rules.reduce((s, r) => s + (r.match_count ?? 0), 0);
  const actionTypes  = new Set(rules.map((r) => r.action_type)).size;

  return (
    <div className="grid grid-cols-3 gap-4 mb-5">
      {[
        { label: "Active rules",  value: active,                       color: "text-[var(--green)]" },
        { label: "Total matches", value: totalMatches.toLocaleString(), color: "text-[var(--accent-hover)]" },
        { label: "Action types",  value: actionTypes,                  color: "text-[var(--yellow)]" },
      ].map((s) => (
        <div key={s.label} className="p-4 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)]">
          <p className="text-[10px] font-semibold text-[var(--text-muted)] uppercase tracking-widest mb-1">{s.label}</p>
          <p className={cn("text-[26px] font-bold", s.color)}>{s.value}</p>
        </div>
      ))}
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function AdminAutomationRulesPage() {
  const [rules, setRules]             = useState<AutomationRule[]>([]);
  const [loading, setLoading]         = useState(true);
  const [editingRule, setEditingRule] = useState<AutomationRule | "new" | null>(null);
  const [saving, setSaving]           = useState(false);
  const [deleting, setDeleting]       = useState<string | null>(null);
  const [toggling, setToggling]       = useState<string | null>(null);
  const [toast, setToast]             = useState<string | null>(null);
  const [search, setSearch]           = useState("");
  const [filterAction, setFilterAction] = useState("");
  const [tab, setTab]                 = useState<"all" | "active" | "paused">("all");

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  };

  // ── Load ──────────────────────────────────────────────────────────────────
  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await api.admin.automationRules();
    if (!error && Array.isArray(data)) setRules(data);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  // ── Save (create or update) ───────────────────────────────────────────────
    const handleSave = async (formData: any) => {
    setSaving(true);
    const { data, error } = await api.admin.upsertRule(formData);
    setSaving(false);
    if (error) {
        showToast(`Error: ${error}`);
        return;
    }
    if (data) {
        const rule = data as AutomationRule;
        setRules((prev) => {
        const exists = prev.find((r) => r.id === rule.id);
        return exists
            ? prev.map((r) => (r.id === rule.id ? rule : r))
            : [...prev, rule];
        });
    }
    showToast(formData.id ? "Rule updated" : "Rule created");
    setEditingRule(null);
    };

  // ── Delete ────────────────────────────────────────────────────────────────
  const handleDelete = async (id: string) => {
    setDeleting(id);
    const { error } = await api.admin.deleteRule(id);
    setDeleting(null);
    if (error) { showToast(`Error: ${error}`); return; }
    setRules((prev) => prev.filter((r) => r.id !== id));
    showToast("Rule deleted");
  };

  // ── Toggle ────────────────────────────────────────────────────────────────
  const handleToggle = async (rule: AutomationRule) => {
    setToggling(rule.id);
    const updated = { ...rule, is_active: !rule.is_active };
    const { error } = await api.admin.upsertRule(updated);
    if (!error) setRules((prev) => prev.map((r) => r.id === rule.id ? { ...r, is_active: !r.is_active } : r));
    setToggling(null);
  };

  // ── Filter ────────────────────────────────────────────────────────────────
  const filtered = rules
    .filter((r) => tab === "active" ? r.is_active : tab === "paused" ? !r.is_active : true)
    .filter((r) => !search || r.name.toLowerCase().includes(search.toLowerCase()) || r.trigger_value?.toLowerCase().includes(search.toLowerCase()))
    .filter((r) => !filterAction || r.action_type === filterAction)
    .sort((a, b) => a.priority - b.priority);

  const showForm = editingRule !== null;
  const isNew    = editingRule === "new";

  return (
    <AdminLayout
      title="Automation Rules"
      subtitle="Platform-level rules — spam blocking, rate limits, auto-approvals"
    >
      {/* Toast */}
      {toast && (
        <div className="mb-4 flex items-center gap-2 p-3 bg-[var(--green-dim)] border border-[var(--green)]/30 rounded-[var(--radius-sm)]">
          <Check size={13} className="text-[var(--green)]" />
          <p className="text-[12px] text-[var(--green)] font-medium">{toast}</p>
        </div>
      )}

      {/* Stats */}
      {!loading && rules.length > 0 && <StatsBar rules={rules} />}

      {/* Two-column on desktop when form is open */}
      <div className={cn("grid gap-4", showForm ? "lg:grid-cols-[1fr_400px]" : "grid-cols-1")}>

        {/* ── Left: list ── */}
        <div>
          {/* Toolbar */}
          <div className="flex gap-2 mb-3 flex-wrap">
            <div className="flex-1 min-w-[160px]">
              <Input
                placeholder="Search rules..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                icon={<Search size={14} />}
              />
            </div>
            <select
              value={filterAction}
              onChange={(e) => setFilterAction(e.target.value)}
              className="h-10 px-3 bg-[var(--surface-2)] border border-[var(--border)] rounded-[var(--radius-sm)] text-[13px] text-[var(--text-secondary)] outline-none focus:border-[var(--accent)] min-w-[130px]"
            >
              <option value="">All actions</option>
              {ACTION_TYPES.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
            </select>
            <button
              onClick={load}
              className="w-10 h-10 bg-[var(--surface-2)] border border-[var(--border)] rounded-[var(--radius-sm)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
            >
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            </button>
            <Button icon={<Plus size={14} />} onClick={() => setEditingRule("new")}>
              New rule
            </Button>
          </div>

          {/* Tabs */}
          <div className="flex gap-1 p-1 bg-[var(--surface-2)] border border-[var(--border)] rounded-[var(--radius-sm)] mb-3 w-fit">
            {(["all", "active", "paused"] as const).map((t) => {
              const counts = { all: rules.length, active: rules.filter((r) => r.is_active).length, paused: rules.filter((r) => !r.is_active).length };
              return (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  className={cn(
                    "px-3 py-1.5 rounded-[6px] text-[12px] font-medium transition-all whitespace-nowrap capitalize",
                    tab === t
                      ? "bg-[var(--surface)] border border-[var(--border)] text-[var(--text-primary)]"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  )}
                >
                  {t} ({counts[t]})
                </button>
              );
            })}
          </div>

          {/* List */}
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)] overflow-hidden">
            {loading ? (
              <div className="p-4 flex flex-col gap-4">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="flex gap-3 items-center">
                    <Skeleton className="w-7 h-7" />
                    <div className="flex-1">
                      <Skeleton className="h-3.5 w-[55%] mb-2" />
                      <Skeleton className="h-2.5 w-[35%]" />
                    </div>
                    <Skeleton className="h-5 w-12" />
                  </div>
                ))}
              </div>
            ) : filtered.length === 0 ? (
              rules.length === 0 ? (
                <div className="text-center py-14">
                  <div className="w-12 h-12 rounded-[14px] bg-[var(--accent-dim)] border border-[var(--accent)]/20 flex items-center justify-center mx-auto mb-4">
                    <Shield size={22} className="text-[var(--accent)]" />
                  </div>
                  <p className="text-[14px] font-semibold text-[var(--text-primary)] mb-1.5">No automation rules yet</p>
                  <p className="text-[12px] text-[var(--text-muted)] mb-5">
                    Platform-level rules run across all users — spam blocking, rate limits, auto-approvals.
                  </p>
                  <Button icon={<Plus size={14} />} onClick={() => setEditingRule("new")}>Create first rule</Button>
                </div>
              ) : (
                <div className="text-center py-10 text-[13px] text-[var(--text-muted)]">
                  No rules match your filters.
                </div>
              )
            ) : (
              filtered.map((rule) => (
                <RuleRow
                  key={rule.id}
                  rule={rule}
                  onEdit={(r) => setEditingRule(r)}
                  onDelete={handleDelete}
                  onToggle={handleToggle}
                  deleting={deleting}
                  toggling={toggling}
                />
              ))
            )}
          </div>

          {/* Info footer */}
          <div className="flex gap-2.5 mt-3 p-3 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)] items-start">
            <Info size={13} className="text-[var(--accent)] flex-shrink-0 mt-0.5" />
            <p className="text-[12px] text-[var(--text-muted)] leading-relaxed">
              Rules run in priority order (lowest number first). Platform rules apply across all users before user-level automations.
            </p>
          </div>
        </div>

        {/* ── Right: form panel (desktop) ── */}
        {showForm && (
          <div>
            <div className="bg-[var(--surface)] border border-[var(--accent)]/30 rounded-[var(--radius)] overflow-hidden sticky top-24">
              <div className="flex items-center gap-2 px-4 py-3.5 border-b border-[var(--border)]">
                <Zap size={13} className="text-[var(--accent)]" />
                <span className="text-[13px] font-bold text-[var(--text-primary)]">
                  {isNew ? "New rule" : "Edit rule"}
                </span>
                <button
                  onClick={() => setEditingRule(null)}
                  className="ml-auto text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                >
                  <X size={15} />
                </button>
              </div>
              <RuleForm
                initial={isNew ? null : (editingRule as AutomationRule)}
                onSave={handleSave}
                onCancel={() => setEditingRule(null)}
                saving={saving}
              />
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}