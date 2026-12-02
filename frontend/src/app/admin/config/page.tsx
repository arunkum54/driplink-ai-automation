"use client";
import React, { useState, useEffect, useCallback } from "react";
import { Settings, Save, AlertTriangle, CheckCircle, RefreshCw, Zap, Globe, Bell } from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api";

interface ConfigItem {
  value: any;
  description: string;
  updated_at?: string;
}

const TOGGLE_KEYS = [
  { key: "maintenance_mode",        label: "Maintenance Mode",          danger: true,  description: "Blocks all API requests with 503" },
  { key: "ai_kill_switch",          label: "AI Kill Switch",            danger: true,  description: "Disables all Claude AI features instantly" },
  { key: "autodm_kill_switch",      label: "AutoDM Kill Switch",        danger: true,  description: "Stops all AutoDM delivery globally" },
  { key: "new_signups_enabled",     label: "New Signups Enabled",       danger: false, description: "Allow new user registrations" },
  { key: "referral_program_enabled",label: "Referral Program",          danger: false, description: "Enable referral link tracking and rewards" },
];

const TEXT_KEYS = [
  { key: "global_announcement", label: "Global Announcement Banner", placeholder: "e.g. We are upgrading servers — brief interruptions expected", multiline: true },
  { key: "emergency_banner",    label: "Emergency Banner",           placeholder: "Critical message shown to all users", multiline: true },
];

export default function AdminConfigPage() {
  const [config, setConfig] = useState<Record<string, ConfigItem>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await api.admin.config();
    if (data) setConfig(data);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleToggle = async (key: string, currentValue: boolean) => {
    setSaving(key);
    await api.admin.updateConfig(key, !currentValue);
    setSaved(key); setTimeout(() => setSaved(null), 2000);
    setSaving(null); await load();
  };

  const handleSaveText = async (key: string) => {
    const value = drafts[key] ?? "";
    setSaving(key);
    await api.admin.updateConfig(key, value === "" ? null : value);
    setSaved(key); setTimeout(() => setSaved(null), 2000);
    setSaving(null); await load();
    setDrafts(d => { const n = { ...d }; delete n[key]; return n; });
  };

  const getVal = (key: string) => config[key]?.value;
  const getBool = (key: string): boolean => {
    const v = getVal(key);
    return v === true || v === "true";
  };

  return (
    <AdminLayout title="Platform Config" subtitle="Kill switches, feature flags, and global announcements">
      {loading ? (
        <div className="space-y-3">{[...Array(6)].map((_, i) => <Skeleton key={i} className="h-16 rounded-[var(--radius)]" />)}</div>
      ) : (
        <div className="space-y-5">
          {/* Kill Switches & Feature Flags */}
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)] overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border)] bg-[var(--surface-2)] flex items-center gap-2">
              <Zap size={14} className="text-[var(--accent)]" />
              <p className="text-[13px] font-semibold text-[var(--text-primary)]">Kill Switches & Feature Flags</p>
            </div>
            <div className="divide-y divide-[var(--border-subtle)]">
              {TOGGLE_KEYS.map(({ key, label, danger, description }) => {
                const isOn = getBool(key);
                const isSaving = saving === key;
                const isSaved = saved === key;
                const isActive = danger ? isOn : isOn; // danger items: ON = bad; positive items: ON = good
                const activeColor = danger ? (isOn ? "var(--orange)" : "var(--green)") : (isOn ? "var(--green)" : "var(--text-muted)");

                return (
                  <div key={key} className="flex items-center gap-4 px-4 py-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-[13px] font-semibold text-[var(--text-primary)]">{label}</p>
                        {danger && isOn && (
                          <span className="flex items-center gap-1 text-[10px] font-bold text-[var(--orange)] bg-[var(--orange-dim)] px-1.5 py-0.5 rounded-full">
                            <AlertTriangle size={9} /> ACTIVE
                          </span>
                        )}
                        {isSaved && <CheckCircle size={12} className="text-[var(--green)]" />}
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{description}</p>
                    </div>

                    {/* Toggle button */}
                    <button
                      onClick={() => handleToggle(key, isOn)}
                      disabled={isSaving}
                      className={cn(
                        "relative w-11 h-6 rounded-full border-2 transition-all duration-200 flex-shrink-0",
                        isOn
                          ? danger ? "bg-[var(--orange)] border-[var(--orange)]" : "bg-[var(--green)] border-[var(--green)]"
                          : "bg-[var(--surface-2)] border-[var(--border)]",
                        isSaving && "opacity-50 cursor-not-allowed"
                      )}
                    >
                      <span className={cn(
                        "absolute top-0.5 w-4 h-4 bg-white rounded-full shadow-sm transition-transform duration-200",
                        isOn ? "translate-x-5" : "translate-x-0.5"
                      )} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Announcement Banners */}
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)] overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border)] bg-[var(--surface-2)] flex items-center gap-2">
              <Bell size={14} className="text-[var(--accent)]" />
              <p className="text-[13px] font-semibold text-[var(--text-primary)]">Announcement Banners</p>
            </div>
            <div className="p-4 space-y-4">
              {TEXT_KEYS.map(({ key, label, placeholder, multiline }) => {
                const currentVal = getVal(key);
                const displayVal = currentVal === null || currentVal === "null" ? "" : String(currentVal ?? "");
                const draft = drafts[key] ?? displayVal;
                const hasChanges = drafts[key] !== undefined && drafts[key] !== displayVal;

                return (
                  <div key={key}>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-[12px] font-medium text-[var(--text-secondary)]">{label}</label>
                      {displayVal && (
                        <span className="text-[10px] font-semibold text-[var(--orange)] bg-[var(--orange-dim)] px-1.5 py-0.5 rounded-full">LIVE</span>
                      )}
                    </div>
                    {multiline ? (
                      <textarea
                        rows={3}
                        value={draft}
                        onChange={(e) => setDrafts(d => ({ ...d, [key]: e.target.value }))}
                        placeholder={placeholder}
                        className="w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface-2)] text-[13px] text-[var(--text-primary)] placeholder-[var(--text-muted)] px-3.5 py-2.5 resize-none focus:outline-none focus:border-[var(--accent)] transition-colors"
                      />
                    ) : (
                      <input
                        value={draft}
                        onChange={(e) => setDrafts(d => ({ ...d, [key]: e.target.value }))}
                        placeholder={placeholder}
                        className="w-full px-3.5 py-2.5 rounded-[10px] border border-[var(--border)] bg-[var(--surface-2)] text-[13px] text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] transition-colors"
                      />
                    )}
                    <div className="flex items-center gap-2 mt-2">
                      <Button size="sm" variant={hasChanges ? "primary" : "secondary"}
                        loading={saving === key} icon={<Save size={12} />}
                        onClick={() => handleSaveText(key)}>
                        {saved === key ? "Saved!" : draft ? "Save Banner" : "Clear Banner"}
                      </Button>
                      {draft && (
                        <Button size="sm" variant="ghost" onClick={() => setDrafts(d => ({ ...d, [key]: "" }))}>
                          Clear
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Raw config viewer */}
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)] p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Settings size={14} className="text-[var(--text-muted)]" />
                <p className="text-[12px] font-semibold text-[var(--text-secondary)]">All Config Values</p>
              </div>
              <button onClick={load} className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors">
                <RefreshCw size={13} />
              </button>
            </div>
            <div className="space-y-1.5 max-h-64 overflow-y-auto">
              {Object.entries(config).map(([key, item]) => (
                <div key={key} className="flex items-start gap-3 px-3 py-2 bg-[var(--surface-2)] rounded-[var(--radius-sm)] border border-[var(--border)]">
                  <span className="text-[11px] font-mono text-[var(--accent)] flex-1 min-w-0 truncate">{key}</span>
                  <span className="text-[11px] font-mono text-[var(--text-secondary)] truncate max-w-[140px]">
                    {JSON.stringify(item.value).slice(0, 50)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
