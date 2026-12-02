"use client";
import React, { useState, useEffect } from "react";
import { Plus, Zap, Clock, MessageCircle, Users, ChevronDown, Trash2, Edit3, Copy, Lock, Check, X } from "lucide-react";
import { DashboardLayout } from "@/components/dashboard/DashboardLayout";
import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Toggle } from "@/components/ui/Toggle";
import { Input, Textarea } from "@/components/ui/Input";
import { EmptyState } from "@/components/ui/EmptyState";
import { UpgradeGate } from "@/components/ui/UpgradeGate";
import { UsageMeter } from "@/components/ui/UsageMeter";
import { mockAutomations } from "@/lib/mock-data";
import { formatNumber } from "@/lib/utils";
import { Automation, TriggerType } from "@/types";
import { useAppStore } from "@/lib/store";
import { PLAN_LIMITS } from "@/lib/plans";
import Link from "next/link";     
import { useAuthStore } from "@/lib/auth-store"; 
import { api } from "@/lib/api";
import { AutomationLiveAnimation } from "@/components/dashboard/animation/AutomationLiveAnimation";

// ─── Edit form (shown inline when Edit is clicked) ────────────────────────────
function EditAutomationForm({
  automation,
  isIgConnected,
  onSave,
  onCancel,
}: {
  automation: Automation;
  isIgConnected: boolean;
  onSave: (updated: Partial<Automation>) => void;
  onCancel: () => void;
}) {
  const [keyword, setKeyword] = useState(automation.keyword);
  const [post, setPost] = useState(automation.post);
  const [message, setMessage] = useState(automation.message);
  const [followerGate, setFollowerGate] = useState(automation.followerGate);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const plan = useAppStore((s) => s.plan);
  const followerGateUnlocked = plan !== "free";

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveError(null);

    const updated: Partial<Automation> = { keyword, post, message, followerGate };

    if (isIgConnected) {
      const { error } = await api.automationUpdate(automation.id, updated);
      if (error) {
        setSaveError(error);
        setSaving(false);
        return;
      }
    }

    onSave(updated);  // parent syncs local state only after confirmed save
    setSaving(false);
  };

  return (
    <form onSubmit={handleSave} className="mt-4 pt-4 border-t border-[var(--border)] space-y-3 animate-fade-in">
      <p className="text-[12px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">Edit rule</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Input
          label="Keyword"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          required
        />
        <div>
          <label className="text-[13px] font-medium text-[var(--text-secondary)] block mb-1.5">
            Follower gate
          </label>
          <select
            value={followerGate}
            onChange={(e) => setFollowerGate(e.target.value as Automation["followerGate"])}
            disabled={!followerGateUnlocked}
            className="w-full h-10 px-3 bg-[var(--surface-2)] border border-[var(--border)] rounded-[var(--radius-sm)] text-[14px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <option value="everyone">Everyone</option>
            <option value="followers_only">Followers only</option>
            <option value="non_followers_only">Non-followers only</option>
          </select>
        </div>
      </div>
      <Input label="Post / Reel title" value={post} onChange={(e) => setPost(e.target.value)} />
      <Textarea
        label="DM message"
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        rows={3}
        hint='Use {name} to personalise with the follower&apos;s name'
        required
      />
      {saveError && (
        <div className="flex items-center gap-2 p-3 bg-[var(--red-dim)] border border-[var(--red)]20 rounded-[var(--radius-sm)]">
          <span className="text-[12px] text-[var(--red)]">{saveError}</span>
        </div>
      )}
      <div className="flex gap-2">
        <Button type="submit" size="sm" loading={saving} icon={<Check size={13} />}>Save changes</Button>
        <Button type="button" size="sm" variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}

// ─── Automation card ──────────────────────────────────────────────────────────
function AutomationCard({
  automation,
  isIgConnected,
  onToggle,
  onEdit,
  onDuplicate,
  onDelete,
}: {
  automation: Automation;
  isIgConnected: boolean;
  onToggle: () => void;
  onEdit: (updated: Partial<Automation>) => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showLive, setShowLive] = useState(false);

  const handleEdit = (updated: Partial<Automation>) => {
    onEdit(updated);
    setEditing(false);
  };

  return (
    <Card className={`transition-all duration-200 ${!automation.active ? "opacity-60" : ""}`}>
      <div className="flex items-start gap-3">
        <div className={`w-10 h-10 rounded-[var(--radius-sm)] flex items-center justify-center flex-shrink-0 ${automation.active ? "bg-[var(--accent-dim)]" : "bg-[var(--surface-2)]"}`}>
          <Zap size={17} className={automation.active ? "text-[var(--accent)]" : "text-[var(--text-muted)]"} />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <code className="bg-[var(--accent-dim)] text-[var(--accent-hover)] px-2 py-0.5 rounded text-[13px] font-mono font-semibold">
              {automation.keyword}
            </code>
            <Badge variant="default" className="text-[11px]">{automation.postType}</Badge>
            {automation.queueRemaining > 0 && (
              <Badge variant="warning" dot className="text-[11px]">
                {formatNumber(automation.queueRemaining)} queued
              </Badge>
            )}
          </div>
          <p className="text-[13px] text-[var(--text-secondary)] mt-1 truncate">{automation.post}</p>
          <div className="flex items-center gap-4 mt-2">
            <div className="flex items-center gap-1.5 text-[12px] text-[var(--text-muted)]">
              <MessageCircle size={12} />
              <span>{formatNumber(automation.dmsSent)} DMs</span>
            </div>
            <div className="flex items-center gap-1.5 text-[12px] text-[var(--text-muted)]">
              <Users size={12} />
              <span>{automation.followerGate === "followers_only" ? "Followers only" : "Everyone"}</span>
            </div>
            <div className="flex items-center gap-1.5 text-[12px] text-[var(--text-muted)]">
              <Clock size={12} />
              <span>{automation.createdAt}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <Toggle
            checked={automation.active}
            onChange={() => {
              if (!automation.active) setShowLive(true);
              onToggle();
            }}
            size="sm"
          />
          <button
            onClick={() => { setExpanded(!expanded); setEditing(false); setConfirmDelete(false); }}
            className="w-8 h-8 flex items-center justify-center rounded-[var(--radius-sm)] hover:bg-[var(--surface-2)] text-[var(--text-muted)] transition-colors"
          >
            <ChevronDown size={16} className={`transition-transform ${expanded ? "rotate-180" : ""}`} />
          </button>
        </div>
      </div>

      {/* Expanded panel */}
      {expanded && (
        <div className="mt-4 pt-4 border-t border-[var(--border)] animate-fade-in">
          {!editing && (
            <>
              <div className="bg-[var(--surface-2)] rounded-[var(--radius-sm)] p-3 mb-4">
                <p className="text-[11px] text-[var(--text-muted)] mb-1.5 font-medium uppercase tracking-wider">DM Message</p>
                <p className="text-[13px] text-[var(--text-secondary)]">{automation.message}</p>
              </div>

              {!confirmDelete ? (
                <div className="flex items-center gap-2">
                  {/* FIXED: Edit now shows inline edit form */}
                  <Button size="sm" variant="secondary" icon={<Edit3 size={13} />} onClick={() => setEditing(true)}>
                    Edit
                  </Button>
                  {/* FIXED: Duplicate now calls onDuplicate */}
                  <Button size="sm" variant="secondary" icon={<Copy size={13} />} onClick={onDuplicate}>
                    Duplicate
                  </Button>
                  {/* FIXED: Delete now shows confirmation before deleting */}
                  <Button size="sm" variant="danger" icon={<Trash2 size={13} />} onClick={() => setConfirmDelete(true)}>
                    Delete
                  </Button>
                </div>
              ) : (
                // Confirmation step — prevents accidental deletion
                <div className="flex items-center gap-3 p-3 bg-[var(--orange-dim)] border border-[var(--orange)]30 rounded-[var(--radius-sm)]">
                  <p className="text-[13px] text-[var(--orange)] flex-1">Delete this automation rule?</p>
                  <Button size="sm" variant="danger" icon={<Check size={13} />} onClick={onDelete}>Yes, delete</Button>
                  <Button size="sm" variant="ghost" icon={<X size={13} />} onClick={() => setConfirmDelete(false)}>Cancel</Button>
                </div>
              )}
            </>
          )}

          {/* FIXED: Edit form shown inline */}
          {editing && (
            <EditAutomationForm
              automation={automation}
              isIgConnected={isIgConnected}
              onSave={handleEdit}
              onCancel={() => setEditing(false)}
            />
          )}
        </div>
      )}
      <AutomationLiveAnimation
        show={showLive}
        keyword={automation.keyword}
        onDone={() => setShowLive(false)}
      />
    </Card>
  );
}

// ─── Create form ──────────────────────────────────────────────────────────────
function CreateAutomationForm({
  onClose,
  onCreate,
}: {
  onClose: () => void;
  onCreate: (a: Omit<Automation, "id" | "dmsSent" | "queueRemaining" | "createdAt">) => void;
}) {
  // FIXED: all fields are now controlled with state — values are captured on submit
  const [keyword, setKeyword] = useState("");
  const [post, setPost] = useState("");
  const [message, setMessage] = useState("");
  const [followerGate, setFollowerGate] = useState<Automation["followerGate"]>("everyone");
    const [triggerTypes, setTriggerTypes] = useState<TriggerType[]>(["comment"]);
  const [loading, setLoading] = useState(false);
  const plan = useAppStore((s) => s.plan);
  const followerGateUnlocked = plan !== "free";

  const toggleTriggerType = (val: TriggerType) => {
  setTriggerTypes((prev) =>
    prev.includes(val)
      ? prev.length === 1 ? prev // prevent deselecting all
      : prev.filter((t) => t !== val)
      : [...prev, val]
  );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    await new Promise((r) => setTimeout(r, 800));
    // FIXED: actually creates the automation with captured form values
    onCreate({
      keyword: keyword.toUpperCase().trim(),
      post,
      message,
      followerGate,
      triggerTypes,
      postType: "Reel",
      active: true,
    });
    setLoading(false);
    onClose();
  };

  return (
    <Card glow>
      <CardHeader>
        <CardTitle>New AutoDM Rule</CardTitle>
        <Button size="sm" variant="ghost" onClick={onClose}>Cancel</Button>
      </CardHeader>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Keyword trigger"
            placeholder="e.g. LINK, RECIPE, FREE"
            hint="Followers comment this to trigger the DM"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            required
          />
          <div>
            <label className="text-[13px] font-medium text-[var(--text-secondary)] flex items-center gap-1.5 mb-1.5">
              Follower gate
              {!followerGateUnlocked && <Lock size={11} className="text-[var(--text-muted)]" />}
            </label>
            <select
              value={followerGate}
              onChange={(e) => setFollowerGate(e.target.value as Automation["followerGate"])}
              disabled={!followerGateUnlocked}
              className="w-full h-10 px-3 bg-[var(--surface-2)] border border-[var(--border)] rounded-[var(--radius-sm)] text-[14px] text-[var(--text-primary)] outline-none focus:border-[var(--accent)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <option value="everyone">Everyone</option>
              <option value="followers_only">Followers only</option>
              <option value="non_followers_only">Non-followers only</option>
            </select>
            {!followerGateUnlocked && (
              <p className="text-[11px] text-[var(--text-muted)] mt-1">Follower targeting available from DM Starter onward</p>
            )}
          </div>
        </div>

        <div>
          <label className="text-[13px] font-medium text-[var(--text-secondary)] block mb-1.5">
            Trigger on <span className="text-[var(--text-muted)] font-normal">(select one or more)</span>
          </label>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { value: "comment" as TriggerType, label: "💬 Comment", desc: "Keyword in a post or reel comment" },
                { value: "story_reply" as TriggerType, label: "📩 Story Reply", desc: "Someone replies to your story" },
                { value: "story_mention" as TriggerType, label: "📣 Story Mention", desc: "Someone @mentions you in their story" },
              ]
            ).map((opt) => {
              const checked = triggerTypes.includes(opt.value);
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => toggleTriggerType(opt.value)}
                  className={`relative text-left p-3 rounded-[var(--radius-sm)] border text-[12px] transition-all ${
                    checked
                      ? "border-[var(--accent)] bg-[var(--accent-dim)] text-[var(--accent-hover)]"
                      : "border-[var(--border)] bg-[var(--surface-2)] text-[var(--text-secondary)] hover:border-[var(--accent)]40"
                  }`}
                >
                  {/* Checkbox indicator */}
                  <span className={`absolute top-2 right-2 w-4 h-4 rounded-[3px] border flex items-center justify-center transition-all ${
                    checked
                      ? "bg-[var(--accent)] border-[var(--accent)]"
                      : "border-[var(--border)] bg-[var(--surface)]"
                  }`}>
                    {checked && (
                      <svg width="9" height="7" viewBox="0 0 9 7" fill="none">
                        <path d="M1 3.5L3.5 6L8 1" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                    )}
                  </span>
                  <span className="font-semibold block mb-0.5 pr-5">{opt.label}</span>
                  <span className="text-[11px] text-[var(--text-muted)] leading-snug">{opt.desc}</span>
                </button>
              );
            })}
          </div>
          {triggerTypes.length > 0 && !(triggerTypes.length === 1 && triggerTypes[0] === "comment") && (
            <p className="text-[11px] text-[var(--accent-hover)] mt-1.5">
              {triggerTypes.length === 3
                ? "DM will fire on comments, story replies, and story mentions."
                : triggerTypes.includes("story_reply") && triggerTypes.includes("story_mention")
                ? "DM will fire on story replies and story mentions."
                : triggerTypes.includes("story_reply")
                ? "DM will also fire when someone replies to your story."
                : "DM will also fire when someone @mentions you in their story."}
            </p>
          )}
        </div>

        <Input
          label="Post / Reel title (for your reference)"
          placeholder="e.g. Mango Lassi Tutorial"
          value={post}
          onChange={(e) => setPost(e.target.value)}
        />
        <Textarea
          label="DM message"
          placeholder="Hey {name}! Here's the link you asked for 👇"
          rows={3}
          hint="Use {name} to personalise with the follower's name"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          required
        />
        <div className="flex items-center gap-3">
          <Button type="submit" loading={loading} icon={<Zap size={15} />}>
            Create Automation
          </Button>
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Card>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function AutomationsPage() {
  const [automations, setAutomations] = useState(mockAutomations);
  const [creating, setCreating] = useState(false);
  const plan = useAppStore((s) => s.plan);
  const { igAccounts } = useAuthStore();
  const { isPreviewingPlan } = useAppStore();
  const isIgConnected = igAccounts.length > 0 && !isPreviewingPlan;

  useEffect(() => {
    if (!isIgConnected) return;
    api.automationsList().then(({ data }) => {
      if (data?.items) setAutomations(data.items);
    });
  }, [isIgConnected]);
  const limits = PLAN_LIMITS[plan];

  const maxTriggers = limits.maxTriggers === "unlimited" ? Infinity : limits.maxTriggers;
  const atTriggerLimit = automations.filter((a) => a.active).length >= maxTriggers;

  const toggleAutomation = async (id: string) => {
      const automation = automations.find((a) => a.id === id);
      if (!automation) return;

      // Block toggling ON if already at plan trigger limit
      if (!automation.active && atTriggerLimit) return;

      // Optimistic update
      setAutomations((prev) => prev.map((a) => (a.id === id ? { ...a, active: !a.active } : a)));
      if (isIgConnected) {
        const { error } = await api.automationToggle(id);
        if (error) {
          // Revert on failure
          setAutomations((prev) => prev.map((a) => (a.id === id ? { ...a, active: !a.active } : a)));
        }
      }
  };

  // FIXED: edit actually updates the automation in state
  // Receives confirmed updates from EditAutomationForm (API already called inside the form)
  const editAutomation = (id: string, updated: Partial<Automation>) => {
    setAutomations((prev) => prev.map((a) => (a.id === id ? { ...a, ...updated } : a)));
  };

  // FIXED: duplicate creates a real copy and adds it to the list
  const duplicateAutomation = async (id: string) => {
      if (isIgConnected) {
        const { data } = await api.automationDuplicate(id);
        if (data) setAutomations((prev) => [...prev, data]);
      } else {
        // Mock duplicate (no IG)
        const source = automations.find((a) => a.id === id);
        if (!source) return;
        const copy: Automation = {
          ...source,
          id: `copy-${source.id}-${automations.length}`,
          keyword: `${source.keyword}_COPY_${automations.length + 1}`,
          dmsSent: 0,
          queueRemaining: 0,
          active: false,
          createdAt: new Date().toISOString().split("T")[0],
        };
        setAutomations((prev) => [...prev, copy]);
      }
  };

  // FIXED: delete removes from state
  const deleteAutomation = async (id: string) => {
      setAutomations((prev) => prev.filter((a) => a.id !== id));
      if (isIgConnected) {
        await api.automationDelete(id);
      }
  };

  // FIXED: create adds the new automation to the list with a generated id
  const createAutomation = async (data: Omit<Automation, "id" | "dmsSent" | "queueRemaining" | "createdAt">) => {
      if (isIgConnected) {
        const { data: created } = await api.automationCreate(data);
        if (created) {
          setAutomations((prev) => [...prev, created]);
          localStorage.setItem("driplink_first_automation", "1");
        }
      } else {
        const newAutomation: Automation = {
          ...data,
          id: `auto-${data.keyword}-${automations.length + 1}`,
          dmsSent: 0,
          queueRemaining: 0,
          createdAt: new Date().toISOString().split("T")[0],
        };
        setAutomations((prev) => [...prev, newAutomation]);
        localStorage.setItem("driplink_first_automation", "1");
      }
  };

  return (
    <DashboardLayout title="Automations" subtitle="Comment-to-DM keyword triggers">
      <UpgradeGate
        feature="automations"
        mode="replace"
        message="AutoDM keyword triggers are available on DM Starter and above. Link Pro is link-in-bio only."
      > 
        {!isIgConnected && (
          <div className="mb-4 flex items-center gap-2.5 px-4 py-2.5 rounded-[var(--radius)] bg-[var(--accent-dim)] border border-[var(--accent)]40 text-[12px] text-[var(--accent-hover)]">
            <span>👁️</span>
            <span><strong>Preview mode</strong> — sample automations shown. Connect Instagram to manage real rules.</span>
          </div>
        )}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-3 flex-wrap">
            <Badge variant="success" dot>{automations.filter(a => a.active).length} active</Badge>
            <Badge variant="default">{automations.length} total</Badge>
            <Badge variant="warning">
              <Clock size={11} className="mr-1" />
              {formatNumber(automations.reduce((s, a) => s + a.queueRemaining, 0))} queued
            </Badge>
          </div>
          {atTriggerLimit ? (
            <Link href="/dashboard/settings?tab=billing">
              <Button variant="secondary" icon={<Lock size={14} />}>
                Trigger limit reached — Upgrade
              </Button>
            </Link>
          ) : (
            <Button icon={<Plus size={16} />} onClick={() => setCreating(true)}>
              New Rule
            </Button>
          )}
        </div>

        <Card className="mb-5">
          <UsageMeter
            label="Keyword triggers used"
            used={automations.filter((a) => a.active).length}
            limit={limits.maxTriggers}
          />
        </Card>

        {creating && (
          <div className="mb-4 animate-slide-up">
            <CreateAutomationForm
              onClose={() => setCreating(false)}
              onCreate={createAutomation}
            />
          </div>
        )}

        {automations.length === 0 ? (
          <EmptyState
            icon={<Zap size={24} />}
            title="No automations yet"
            description="Create your first AutoDM rule to start sending automated messages when followers comment a keyword."
            action={{ label: "Create first rule", onClick: () => setCreating(true) }}
          />
        ) : (
          <div className="space-y-3">
            {automations.map((a) => (
              <AutomationCard
                key={a.id}
                automation={a}
                isIgConnected={isIgConnected}
                onToggle={() => toggleAutomation(a.id)}
                onEdit={(updated) => editAutomation(a.id, updated)}
                onDuplicate={() => duplicateAutomation(a.id)}
                onDelete={() => deleteAutomation(a.id)}
              />
            ))}
          </div>
        )}

        <div className="mt-5 p-4 bg-[var(--surface-2)] border border-[var(--border)] rounded-[var(--radius)] flex items-start gap-3">
          <div className="w-8 h-8 rounded-full bg-[var(--accent-dim)] flex items-center justify-center flex-shrink-0">
            <MessageCircle size={15} className="text-[var(--accent)]" />
          </div>
          <div>
            <p className="text-[13px] font-medium text-[var(--text-primary)]">Meta daily DM limit</p>
            <p className="text-[12px] text-[var(--text-muted)] mt-0.5">
              Instagram allows 1,000 DMs/day per account. DripLink queues extras and sends them over the following days.
            </p>
          </div>
        </div>
      </UpgradeGate>
    </DashboardLayout>
  );
}