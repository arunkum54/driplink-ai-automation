"use client";
import React, { useState , useEffect } from "react";
import { Filter, ThumbsUp, Zap, Trash2, Search, Plus, X, Check } from "lucide-react";
import { DashboardLayout } from "@/components/dashboard/DashboardLayout";
import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { Avatar } from "@/components/ui/Avatar";
import { UpgradeGate } from "@/components/ui/UpgradeGate";
import { Toggle } from "@/components/ui/Toggle";
import { useAuthStore } from "@/lib/auth-store"; 
import { useAppStore } from "@/lib/store";
import { api } from "@/lib/api"; 

const initialComments = [
  { id: "1", user: "@fitness_ananya", comment: "LINK please! 😍", post: "Summer Skincare", type: "keyword", time: "2m ago", liked: false, hidden: false },
  { id: "2", user: "@rohan_invests", comment: "This is amazing, where can I buy?", post: "Budget Hacks", type: "purchase_intent", time: "5m ago", liked: false, hidden: false },
  { id: "3", user: "@spam_acc99", comment: "Follow me for free money!!!", post: "Mango Lassi", type: "spam", time: "8m ago", liked: false, hidden: false },
  { id: "4", user: "@sneha_cooks", comment: "Love this so much!! ❤️", post: "Summer Skincare", type: "positive", time: "12m ago", liked: false, hidden: false },
  { id: "5", user: "@meera_travels", comment: "RECIPE please!", post: "Mango Lassi", type: "keyword", time: "18m ago", liked: false, hidden: false },
  { id: "6", user: "@bad_bot_909", comment: "CHECK OUT MY PROFILE FREE GIVEAWAY", post: "Algorithm Guide", type: "spam", time: "25m ago", liked: false, hidden: false },
  { id: "7", user: "@vikram_fitness", comment: "Can you ship this to Bangalore?", post: "Budget Hacks", type: "question", time: "35m ago", liked: false, hidden: false },
];

type CommentItem = typeof initialComments[0];

const initialRules = [
  { id: "1", trigger: "Contains keyword", action: "Send DM", desc: "LINK, RECIPE, FREEBIE", active: true },
  { id: "2", trigger: "Spam detected", action: "Auto-hide", desc: "Uses AI spam filter", active: true },
  { id: "3", trigger: "Purchase intent", action: "Route to sales DM", desc: '"buy", "price", "shipping"', active: true },
  { id: "4", trigger: "Positive sentiment", action: "Auto-like", desc: "❤️ 😍 🔥 reactions", active: true },
];

type BadgeVariant = "default" | "success" | "warning" | "danger" | "info" | "purple";

const typeConfig: Record<string, { label: string; variant: BadgeVariant }> = {
  keyword: { label: "Keyword", variant: "info" },
  purchase_intent: { label: "Purchase intent", variant: "success" },
  spam: { label: "Spam", variant: "danger" },
  positive: { label: "Positive", variant: "success" },
  question: { label: "Question", variant: "warning" },
  neutral: { label: "Neutral", variant: "default" },
  pending: { label: "Classifying...", variant: "default" },
};

export default function CommentsPage() {
  const [comments, setComments] = useState(initialComments);
  const [rules, setRules] = useState(initialRules);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [showRulesPanel, setShowRulesPanel] = useState(false);
  const [addingRule, setAddingRule] = useState(false);
  const [newTrigger, setNewTrigger] = useState("");
  const [newAction, setNewAction] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const { igAccounts } = useAuthStore();
  const { isPreviewingPlan } = useAppStore();
  const isIgConnected = igAccounts.length > 0 && !isPreviewingPlan;

  useEffect(() => {
    if (!isIgConnected) return;
    api.commentsList().then(({ data }) => {
      if (data?.items) setComments(data.items);
    });
    api.commentsRulesList().then(({ data }) => {
      if (data?.items) setRules(data.items);
    });
  }, [isIgConnected]);

  const likeComment = async (id: string) => {
      setComments((prev) => prev.map((c) => c.id === id ? { ...c, liked: !c.liked } : c));
      if (isIgConnected) await api.commentsLike(id);
    };

    const hideComment = async (id: string) => {
      setComments((prev) => prev.filter((c) => c.id !== id));
      if (isIgConnected) await api.commentsHide(id);
    };

    const triggerDM = async (comment: CommentItem) => {
      if (isIgConnected) {
        await api.commentsTriggerDM(comment.id);
      } else {
        alert(`AutoDM triggered for ${comment.user} — "LINK" keyword detected. DM queued.`);
      }
  };

  // FIXED: rule toggle + add rule
  const toggleRule = async (id: string) => {
      const rule = rules.find((r) => r.id === id);
      if (!rule) return;
      setRules((prev) => prev.map((r) => r.id === id ? { ...r, active: !r.active } : r));
      if (isIgConnected) await api.commentsRulesUpdate(id, { active: !rule.active });
    };

    const deleteRule = async (id: string) => {
      setRules((prev) => prev.filter((r) => r.id !== id));
      if (isIgConnected) await api.commentsRulesDelete(id);
    };

    const addRule = async () => {
      if (!newTrigger.trim() || !newAction.trim()) return;
      if (isIgConnected) {
        const { data } = await api.commentsRulesCreate({ trigger: newTrigger, action: newAction, desc: newDesc });
        if (data) setRules((prev) => [...prev, data]);
      } else {
        setRules((prev) => [...prev, {
          id: Date.now().toString(),
          trigger: newTrigger,
          action: newAction,
          desc: newDesc,
          active: true,
        }]);
      }
      setNewTrigger(""); setNewAction(""); setNewDesc("");
      setAddingRule(false);
  };

  const visible = comments.filter((c) => {
    const matchFilter = filter === "all" || c.type === filter;
    const matchSearch = c.comment.toLowerCase().includes(search.toLowerCase()) ||
      c.user.toLowerCase().includes(search.toLowerCase());
    return matchFilter && matchSearch;
  });

  // FIXED: counts derived from real state
  const keywordCount = comments.filter((c) => c.type === "keyword").length;
  const purchaseCount = comments.filter((c) => c.type === "purchase_intent").length;
  const spamCount = comments.filter((c) => c.type === "spam").length;

  return (
    <DashboardLayout title="Comments" subtitle="Unified inbox with rule-based routing">
      <UpgradeGate
        feature="commentManagement"
        mode="replace"
        message="The unified comment inbox is exclusive to Creator Pro and Agency plans."
      >

      {/* ADD — preview banner */}
      {!isIgConnected && (
        <div className="mb-4 flex items-center gap-2.5 px-4 py-2.5 rounded-[var(--radius)] bg-[var(--accent-dim)] border border-[var(--accent)]40 text-[12px] text-[var(--accent-hover)]">
          <span>👁️</span>
          <span><strong>Preview mode</strong> — sample comments shown. Connect Instagram to manage your real comment inbox.</span>
        </div>
      )}
      {/* Summary — derived from real state */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
        {[
          { label: "Total today", value: comments.length, color: "var(--text-primary)" },
          { label: "Keywords triggered", value: keywordCount, color: "var(--accent)" },
          { label: "Purchase intent", value: purchaseCount, color: "var(--green)" },
          { label: "Spam detected", value: spamCount, color: "var(--orange)" },
        ].map((s) => (
          <Card key={s.label} className="text-center py-4">
            <p className="text-[22px] font-bold" style={{ color: s.color }}>{s.value}</p>
            <p className="text-[12px] text-[var(--text-muted)] mt-0.5">{s.label}</p>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Comment Feed</CardTitle>
              <div className="flex items-center gap-2">
                <Badge variant="success" dot>Live</Badge>
                {/* FIXED: Rules button toggles rules panel */}
                <Button
                  size="sm"
                  variant={showRulesPanel ? "primary" : "secondary"}
                  icon={<Filter size={13} />}
                  onClick={() => setShowRulesPanel((v) => !v)}
                >
                  Rules
                </Button>
              </div>
            </CardHeader>

            <div className="flex flex-col sm:flex-row gap-2 mb-4">
              <Input
                placeholder="Search comments..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                icon={<Search size={14} />}
              />
              <div className="flex items-center gap-1 bg-[var(--surface-2)] rounded-[var(--radius-sm)] p-1 flex-shrink-0">
                {["all", "keyword", "purchase_intent", "spam"].map((f) => (
                  <button
                    key={f}
                    onClick={() => setFilter(f)}
                    className={`px-2.5 py-1.5 rounded-[6px] text-[11px] font-medium capitalize transition-all whitespace-nowrap ${
                      filter === f
                        ? "bg-[var(--surface-3)] text-[var(--text-primary)]"
                        : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {f.replace("_", " ")}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              {visible.length === 0 && (
                <p className="text-center py-8 text-[13px] text-[var(--text-muted)]">No comments match your filter</p>
              )}
              {visible.map((comment) => {
                const tc = typeConfig[comment.type] || typeConfig.neutral;
                return (
                  <div key={comment.id} className="flex items-start gap-3 p-3 rounded-[var(--radius-sm)] border border-[var(--border)] hover:bg-[var(--surface-2)] transition-colors group">
                    <Avatar name={comment.user.replace("@", "")} size="sm" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-[13px] font-medium text-[var(--text-primary)]">{comment.user}</span>
                        <Badge variant={tc.variant} className="text-[10px]">{tc.label}</Badge>
                        <span className="text-[11px] text-[var(--text-muted)] ml-auto">{comment.time}</span>
                      </div>
                      <p className="text-[13px] text-[var(--text-secondary)]">{comment.comment}</p>
                      <p className="text-[11px] text-[var(--text-muted)] mt-0.5">on: {comment.post}</p>
                    </div>
                    {/* FIXED: all action buttons wired */}
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                      <button
                        title="Like comment"
                        onClick={() => likeComment(comment.id)}
                        className={`w-7 h-7 flex items-center justify-center rounded transition-colors ${
                          comment.liked
                            ? "bg-[var(--green-dim)] text-[var(--green)]"
                            : "hover:bg-[var(--green-dim)] text-[var(--text-muted)] hover:text-[var(--green)]"
                        }`}
                      >
                        <ThumbsUp size={13} />
                      </button>
                      <button
                        title="Trigger AutoDM"
                        onClick={() => triggerDM(comment)}
                        className="w-7 h-7 flex items-center justify-center rounded hover:bg-[var(--accent-dim)] text-[var(--text-muted)] hover:text-[var(--accent)] transition-colors"
                      >
                        <Zap size={13} />
                      </button>
                      <button
                        title="Hide comment"
                        onClick={() => hideComment(comment.id)}
                        className="w-7 h-7 flex items-center justify-center rounded hover:bg-[#FF4D4D20] text-[var(--text-muted)] hover:text-[#FF4D4D] transition-colors"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>

        {/* Rules panel */}
        <div>
          <Card>
            <CardHeader>
              <CardTitle>Auto-Rules</CardTitle>
              {/* FIXED: Add Rule opens inline form */}
              <Button size="sm" icon={<Plus size={13} />} onClick={() => setAddingRule(true)}>
                Add Rule
              </Button>
            </CardHeader>

            {/* FIXED: Add rule inline form */}
            {addingRule && (
              <div className="mb-3 p-3 bg-[var(--surface-2)] border border-[var(--accent)]30 rounded-[var(--radius-sm)] space-y-2 animate-fade-in">
                <p className="text-[12px] font-semibold text-[var(--text-primary)]">New rule</p>
                <Input placeholder="Trigger (e.g. Contains keyword)" value={newTrigger} onChange={(e) => setNewTrigger(e.target.value)} />
                <Input placeholder="Action (e.g. Send DM)" value={newAction} onChange={(e) => setNewAction(e.target.value)} />
                <Input placeholder="Description (optional)" value={newDesc} onChange={(e) => setNewDesc(e.target.value)} />
                <div className="flex gap-2">
                  <Button size="sm" icon={<Check size={12} />} onClick={addRule}>Add</Button>
                  <Button size="sm" variant="ghost" icon={<X size={12} />} onClick={() => setAddingRule(false)}>Cancel</Button>
                </div>
              </div>
            )}

            <div className="space-y-3">
              {rules.map((rule) => (
                <div key={rule.id} className={`p-3 bg-[var(--surface-2)] rounded-[var(--radius-sm)] border border-[var(--border)] transition-opacity ${!rule.active ? "opacity-50" : ""}`}>
                  <div className="flex items-center gap-1.5 mb-1">
                    <Zap size={11} className="text-[var(--accent)]" />
                    <span className="text-[12px] font-medium text-[var(--text-primary)] flex-1">{rule.trigger}</span>
                    <span className="text-[11px] text-[var(--text-muted)] mx-1">→</span>
                    <span className="text-[12px] font-medium text-[var(--green)]">{rule.action}</span>
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] mb-2">{rule.desc}</p>
                  {/* FIXED: toggle active + delete each rule */}
                  <div className="flex items-center justify-between">
                    <Toggle checked={rule.active} onChange={() => toggleRule(rule.id)} size="sm" label={rule.active ? "Active" : "Paused"} />
                    <button
                      onClick={() => deleteRule(rule.id)}
                      className="w-6 h-6 flex items-center justify-center rounded hover:bg-[#FF4D4D20] text-[var(--text-muted)] hover:text-[#FF4D4D] transition-colors"
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
      </UpgradeGate>
    </DashboardLayout>
  );
}