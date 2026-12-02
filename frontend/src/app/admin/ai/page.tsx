"use client";
import React, { useState, useEffect, useCallback } from "react";
import { Cpu, Plus, Save, ChevronDown, ChevronUp } from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api";

const MODELS = ["claude-sonnet-4-6", "claude-opus-4-6", "claude-haiku-4-5-20251001"];

const EMPTY: any = {
  name: "", slug: "", category: "ai-concierge",
  system_prompt: "", user_template: "{question}",
  model: "claude-sonnet-4-6", is_active: true, is_ab_test: false, ab_weight: 100,
};

export default function AdminAIPage() {
  const [prompts, setPrompts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<any | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await api.admin.aiPrompts();
    if (Array.isArray(data)) setPrompts(data);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleSave = async () => {
    if (!editing) return;
    setSaving(true);
    const { error } = await api.admin.upsertPrompt(editing);
    setSaving(false);
    if (!error) { setSaved(true); setTimeout(() => setSaved(false), 2000); setEditing(null); await load(); }
  };

  const categories = [...new Set(prompts.map((p) => p.category))];

  return (
    <AdminLayout title="AI & Prompts" subtitle="Manage prompt templates and AI model configuration">
      {/* Stats bar */}
      <div className="flex items-center gap-4 mb-4 p-3.5 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)]">
        <div className="flex items-center gap-2">
          <Cpu size={14} className="text-[var(--accent)]" />
          <span className="text-[13px] font-semibold text-[var(--text-primary)]">{prompts.length} templates</span>
        </div>
        <span className="text-[var(--border)]">|</span>
        <span className="text-[12px] text-[var(--text-muted)]">
          {prompts.filter(p => p.is_active).length} active · {prompts.filter(p => p.is_ab_test).length} A/B tests
        </span>
        <Button size="sm" variant="secondary" icon={<Plus size={13} />} onClick={() => setEditing({ ...EMPTY })} className="ml-auto">
          New Template
        </Button>
      </div>

      {/* Editor */}
      {editing && (
        <div className="mb-4 p-5 bg-[var(--surface)] border border-[var(--accent)]40 rounded-[var(--radius)] space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">
              {editing.id ? "Edit Template" : "New Template"}
            </h3>
            {saved && <span className="text-[12px] text-[var(--green)] font-medium">✓ Saved</span>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input label="Name" value={editing.name} onChange={(e) => setEditing((f: any) => ({ ...f, name: e.target.value }))} placeholder="FAQ Reply — Friendly" />
            <Input label="Slug (unique ID)" value={editing.slug} onChange={(e) => setEditing((f: any) => ({ ...f, slug: e.target.value.toLowerCase().replace(/\s+/g, "-") }))} placeholder="faq-reply-friendly" />
            <Input label="Category" value={editing.category} onChange={(e) => setEditing((f: any) => ({ ...f, category: e.target.value }))} placeholder="ai-concierge" />
            <div>
              <label className="text-[12px] font-medium text-[var(--text-secondary)] mb-1.5 block">Model</label>
              <select value={editing.model} onChange={(e) => setEditing((f: any) => ({ ...f, model: e.target.value }))}
                className="w-full px-3 py-2 bg-[var(--surface-2)] border border-[var(--border)] rounded-[var(--radius-sm)] text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]">
                {MODELS.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className="text-[12px] font-medium text-[var(--text-secondary)] mb-1.5 block">System Prompt</label>
            <textarea rows={6} value={editing.system_prompt}
              onChange={(e) => setEditing((f: any) => ({ ...f, system_prompt: e.target.value }))}
              placeholder="You are a helpful assistant..."
              className="w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface-2)] text-[12px] font-mono text-[var(--text-primary)] placeholder-[var(--text-muted)] px-3.5 py-2.5 resize-none focus:outline-none focus:border-[var(--accent)] transition-colors" />
          </div>

          <div>
            <label className="text-[12px] font-medium text-[var(--text-secondary)] mb-1.5 block">User Template (use {"{question}"} as placeholder)</label>
            <textarea rows={2} value={editing.user_template}
              onChange={(e) => setEditing((f: any) => ({ ...f, user_template: e.target.value }))}
              className="w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface-2)] text-[12px] font-mono text-[var(--text-primary)] px-3.5 py-2.5 resize-none focus:outline-none focus:border-[var(--accent)] transition-colors" />
          </div>

          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={editing.is_active}
                onChange={(e) => setEditing((f: any) => ({ ...f, is_active: e.target.checked }))} />
              <span className="text-[12px] text-[var(--text-secondary)]">Active</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={editing.is_ab_test}
                onChange={(e) => setEditing((f: any) => ({ ...f, is_ab_test: e.target.checked }))} />
              <span className="text-[12px] text-[var(--text-secondary)]">A/B Test</span>
            </label>
            {editing.is_ab_test && (
              <div className="flex items-center gap-2">
                <span className="text-[12px] text-[var(--text-muted)]">Traffic %</span>
                <input type="number" min="0" max="100" value={editing.ab_weight}
                  onChange={(e) => setEditing((f: any) => ({ ...f, ab_weight: Number(e.target.value) }))}
                  className="w-16 px-2 py-1 bg-[var(--surface-2)] border border-[var(--border)] rounded-[8px] text-[12px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]" />
              </div>
            )}
          </div>

          <div className="flex gap-2">
            <Button loading={saving} icon={<Save size={13} />} onClick={handleSave}>Save Template</Button>
            <Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
          </div>
        </div>
      )}

      {/* Prompt list grouped by category */}
      {loading ? (
        <div className="space-y-2">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-16 rounded-[var(--radius)]" />)}</div>
      ) : (
        <div className="space-y-4">
          {categories.map((cat) => (
            <div key={cat} className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)] overflow-hidden">
              <div className="px-4 py-3 border-b border-[var(--border)] bg-[var(--surface-2)]">
                <p className="text-[12px] font-semibold text-[var(--text-muted)] uppercase tracking-wide">{cat}</p>
              </div>
              <div className="divide-y divide-[var(--border-subtle)]">
                {prompts.filter(p => p.category === cat).map((p) => (
                  <div key={p.id}>
                    <div className="flex items-center gap-3 px-4 py-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-[13px] font-medium text-[var(--text-primary)]">{p.name}</p>
                          <Badge variant={p.is_active ? "success" : "default"} dot>{p.is_active ? "Active" : "Inactive"}</Badge>
                          {p.is_ab_test && <Badge variant="warning">A/B {p.ab_weight}%</Badge>}
                        </div>
                        <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{p.model} · v{p.version}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button size="sm" variant="ghost" onClick={() => setEditing({ ...p })}>Edit</Button>
                        <button onClick={() => setExpanded(expanded === p.id ? null : p.id)}
                          className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors">
                          {expanded === p.id ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                        </button>
                      </div>
                    </div>
                    {expanded === p.id && (
                      <div className="px-4 pb-4 space-y-2">
                        <div className="p-3 bg-[var(--surface-2)] rounded-[var(--radius-sm)]">
                          <p className="text-[10px] font-semibold text-[var(--text-muted)] mb-1.5 uppercase tracking-wide">System Prompt</p>
                          <p className="text-[11px] font-mono text-[var(--text-secondary)] whitespace-pre-wrap line-clamp-4">{p.system_prompt}</p>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </AdminLayout>
  );
}
