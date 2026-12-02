"use client";
import React, { useState } from "react";
import { Bot, CheckCircle, AlertCircle, Send, Edit3, Sparkles, Info } from "lucide-react";
import { DashboardLayout } from "@/components/dashboard/DashboardLayout";
import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Textarea } from "@/components/ui/Input";
import { Avatar } from "@/components/ui/Avatar";
import { Toggle } from "@/components/ui/Toggle";
import { UpgradeGate } from "@/components/ui/UpgradeGate";
import { mockAIConversations, mockStats } from "@/lib/mock-data";
import { useAppStore } from "@/lib/store";
import { PLAN_LIMITS } from "@/lib/plans";
import { useEffect } from "react";           
import { useAuthStore } from "@/lib/auth-store";
import { api } from "@/lib/api"; 

const defaultFAQ = `Q: What's in the skincare guide?
A: The guide has 30 pages covering morning and night routines, 5 product picks under ₹500, and skin type-specific sections for oily, dry, and combination skin.

Q: Is the budget planner a physical product?
A: No, it's a digital PDF delivered instantly to your email. No shipping required!

Q: Do you ship to [city]?
A: All digital products are delivered online — no physical shipping involved.

Q: Is this free?
A: Yes, the guide is completely free! Just enter your email on the link page.

Q: How long will it take to see results?
A: Most followers see noticeable improvements in 2-3 weeks when following the routine consistently.`;

export default function AIConciergePage() {
  const [faq, setFaq] = useState(defaultFAQ);
  const [aiEnabled, setAiEnabled] = useState(true);
  const [tone, setTone] = useState("friendly");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [testInput, setTestInput] = useState("");
  const [testResult, setTestResult] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  // Track which conversation has an open reply box
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [conversations, setConversations] = useState(mockAIConversations);

  const { igAccounts } = useAuthStore();
  const { isPreviewingPlan } = useAppStore();
  const isIgConnected = igAccounts.length > 0 && !isPreviewingPlan;

  useEffect(() => {
    if (!isIgConnected) return;
    api.aiKnowledgeBase().then(({ data }) => {
      if (data?.content) setFaq(data.content);
      if (data?.ai_enabled !== undefined) setAiEnabled(data.ai_enabled);
      if (data?.tone) setTone(data.tone);
    });
    api.aiConversations().then(({ data }) => {
      if (data?.items) setConversations(data.items);
    });
    api.aiUsage().then(({ data }) => {
      if (data?.used !== undefined) setUsed(data.used);
    });
  }, [isIgConnected]);

  // FIXED: Save & Train shows success state
  const handleSave = async () => {
      setSaving(true);
      if (isIgConnected) {
        await api.aiSaveKnowledgeBase({ content: faq, ai_enabled: aiEnabled, tone });
      } else {
        await new Promise((r) => setTimeout(r, 1000)); // mock delay
      }
      setSaving(false);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
  };

  // FIXED: Test AI reply simulates a response based on FAQ keywords
  const handleTestReply = async () => {
      if (!testInput.trim()) return;
      setTesting(true);
      if (isIgConnected) {
        const { data } = await api.aiTestReply({ question: testInput });
        setTestResult(data?.reply ?? "No response from AI.");
      } else {
        // Mock simulation when not connected
        await new Promise((r) => setTimeout(r, 1200));
        const matched = faq.split("\n\n").find((block) => {
          const q = block.split("\n")[0].replace("Q: ", "").toLowerCase();
          return testInput.toLowerCase().split(" ").some((w) => w.length > 3 && q.includes(w));
        });
        setTestResult(matched
          ? matched.split("\n").slice(1).join(" ").replace("A: ", "")
          : "Sorry, that question isn't covered in your FAQ yet.");
      }
      setTesting(false);
  };

  // FIXED: Send reply marks the conversation as replied and clears the reply box
  const handleSendReply = async (convId: string) => {
      if (!replyText.trim()) return;
      setConversations((prev) =>
        prev.map((c) =>
          c.id === convId ? { ...c, aiReply: replyText, status: "replied" as const } : c
        )
      );
      if (isIgConnected) {
        await api.aiSendReply(convId, { message: replyText });
      }
      setReplyText("");
      setReplyingTo(null);
  };

  const [used, setUsed] = useState(mockStats.aiReplies); 
  const plan = useAppStore((s) => s.plan);
  const limit = PLAN_LIMITS[plan].maxAiRepliesPerMonth || 500;
  const pct = Math.min((used / limit) * 100, 100);

  return (
    <DashboardLayout title="AI Concierge" subtitle="Auto-answer DM follow-ups with AI">
      <UpgradeGate
        feature="aiConcierge"
        mode="replace"
        message="AI DM Concierge is exclusive to Creator Pro and Agency plans."
      >
      {/* ADD — preview banner */}
      {!isIgConnected && (
        <div className="mb-4 flex items-center gap-2.5 px-4 py-2.5 rounded-[var(--radius)] bg-[var(--accent-dim)] border border-[var(--accent)]40 text-[12px] text-[var(--accent-hover)]">
          <span>👁️</span>
          <span><strong>Preview mode</strong> — sample conversations shown. Connect Instagram to use real AI replies.</span>
        </div>
      )}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {/* Config panel */}
        <div className="xl:col-span-1 space-y-4">
          {/* Usage */}
          <Card>
            <CardHeader>
              <CardTitle>Monthly Usage</CardTitle>
              <Badge variant={used >= limit * 0.9 ? "warning" : "success"}>{Math.round(pct)}% used</Badge>
            </CardHeader>
            <div className="space-y-3">
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-[var(--text-muted)]">AI DM replies</span>
                <span className="font-semibold text-[var(--text-primary)]">{used} / {limit}</span>
              </div>
              <div className="h-2 rounded-full bg-[var(--surface-3)]">
                <div
                  className={`h-full rounded-full transition-all ${pct > 80 ? "bg-[var(--yellow)]" : "bg-gradient-to-r from-[var(--accent)] to-[var(--pink)]"}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <p className="text-[11px] text-[var(--text-muted)]">
                Extra replies at ₹0.10 each after limit
              </p>
            </div>
          </Card>

          {/* Settings */}
          <Card>
            <CardHeader>
              <CardTitle>Settings</CardTitle>
            </CardHeader>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[13px] font-medium text-[var(--text-primary)]">AI replies enabled</p>
                  <p className="text-[11px] text-[var(--text-muted)]">Auto-answer follow-up DMs</p>
                </div>
                <Toggle checked={aiEnabled} onChange={setAiEnabled} />
              </div>

              <div>
                <label className="text-[13px] font-medium text-[var(--text-secondary)] block mb-2">
                  Reply tone
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {["formal", "friendly", "regional"].map((t) => (
                    <button
                      key={t}
                      onClick={() => setTone(t)}
                      className={`py-2 px-3 rounded-[var(--radius-sm)] text-[12px] font-medium capitalize transition-all border ${
                        tone === t
                          ? "bg-[var(--accent-dim)] text-[var(--accent-hover)] border-[var(--accent)]50"
                          : "bg-[var(--surface-2)] text-[var(--text-muted)] border-[var(--border)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </Card>

          {/* Info */}
          <div className="p-4 bg-[var(--surface-2)] border border-[var(--border)] rounded-[var(--radius)] flex gap-3">
            <Info size={16} className="text-[var(--accent)] flex-shrink-0 mt-0.5" />
            <p className="text-[12px] text-[var(--text-muted)] leading-relaxed">
              AI answers in the same language your follower uses — Hindi or English. Questions outside your FAQ are flagged for manual reply.
            </p>
          </div>
        </div>

        {/* Right panel */}
        <div className="xl:col-span-2 space-y-4">
          {/* FAQ editor */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-[var(--radius-sm)] bg-[var(--accent-dim)] flex items-center justify-center">
                  <Bot size={16} className="text-[var(--accent)]" />
                </div>
                <CardTitle>Knowledge Base (FAQ)</CardTitle>
              </div>
              <Button size="sm" loading={saving} onClick={handleSave} icon={<Sparkles size={13} />}>
                {saved ? "Saved!" : "Save & Train"}
              </Button>
            </CardHeader>
            <p className="text-[12px] text-[var(--text-muted)] mb-3">
              Paste your FAQ in Q&amp;A format. The AI is trained on this to answer follower questions.
            </p>
            <Textarea
              value={faq}
              onChange={(e) => setFaq(e.target.value)}
              rows={10}
              placeholder="Q: What's included?&#10;A: ..."
              className="font-mono text-[12px]"
            />
            <div className="flex items-center justify-between mt-3">
              <p className="text-[11px] text-[var(--text-muted)]">
                {faq.split("\n").filter((l) => l.startsWith("Q:")).length} Q&amp;A pairs detected
              </p>
              {/* FIXED: Test AI reply uses its own input and simulates a response */}
              <Button size="sm" variant="secondary" icon={<Edit3 size={13} />} onClick={() => setTestInput(testInput ? "" : "Is this free?")}>
                Test AI reply
              </Button>
            </div>
            {/* Test input + result panel */}
            {testInput !== "" && (
              <div className="mt-3 space-y-2 animate-fade-in">
                <div className="flex gap-2">
                  <input
                    className="flex-1 h-9 px-3 bg-[var(--surface-2)] border border-[var(--border)] rounded-[var(--radius-sm)] text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--accent)] transition-colors"
                    placeholder="Type a test question..."
                    value={testInput}
                    onChange={(e) => { setTestInput(e.target.value); setTestResult(null); }}
                  />
                  <Button size="sm" loading={testing} onClick={handleTestReply} icon={<Send size={13} />}>
                    Test
                  </Button>
                </div>
                {testResult && (
                  <div className="p-3 bg-[var(--accent-dim)] border border-[var(--accent)]30 rounded-[var(--radius-sm)]">
                    <p className="text-[11px] text-[var(--text-muted)] mb-1">AI would reply:</p>
                    <p className="text-[13px] text-[var(--text-secondary)]">{testResult}</p>
                  </div>
                )}
              </div>
            )}
          </Card>

          {/* Conversations */}
          <Card>
            <CardHeader>
              <CardTitle>Recent Conversations</CardTitle>
              <div className="flex items-center gap-2">
                <Badge variant="warning" dot>
                  {conversations.filter((c) => c.status === "needs_review").length} need review
                </Badge>
              </div>
            </CardHeader>
            <div className="space-y-3">
              {conversations.map((conv) => (
                <div
                  key={conv.id}
                  className={`border rounded-[var(--radius-sm)] p-3.5 transition-colors ${
                    conv.status === "needs_review"
                      ? "border-[var(--yellow)]40 bg-[var(--yellow-dim)]"
                      : "border-[var(--border)] bg-[var(--surface-2)]"
                  }`}
                >
                  <div className="flex items-center gap-2 mb-2">
                    <Avatar name={conv.follower.replace("@", "")} size="xs" />
                    <span className="text-[13px] font-medium text-[var(--text-primary)]">{conv.follower}</span>
                    <span className="text-[11px] text-[var(--text-muted)] ml-auto">{conv.time}</span>
                    {conv.status === "needs_review" ? (
                      <Badge variant="warning"><AlertCircle size={10} className="mr-1" />Review needed</Badge>
                    ) : (
                      <Badge variant="success"><CheckCircle size={10} className="mr-1" />AI replied</Badge>
                    )}
                  </div>

                  {/* Message thread */}
                  <div className="space-y-2">
                    <div className="flex justify-end">
                      <div className="bg-[var(--surface-3)] rounded-[10px] rounded-tr-sm px-3 py-2 max-w-[85%]">
                        <p className="text-[12px] text-[var(--text-secondary)]">{conv.lastMessage}</p>
                      </div>
                    </div>
                    {conv.aiReply ? (
                      <div className="flex gap-2">
                        <div className="w-5 h-5 rounded-full bg-[var(--accent-dim)] flex items-center justify-center flex-shrink-0 mt-1">
                          <Bot size={11} className="text-[var(--accent)]" />
                        </div>
                        <div className="bg-[var(--accent-dim)] rounded-[10px] rounded-tl-sm px-3 py-2 flex-1">
                          <p className="text-[12px] text-[var(--text-secondary)]">{conv.aiReply}</p>
                        </div>
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        <div className="w-5 h-5 rounded-full bg-[var(--yellow-dim)] flex items-center justify-center flex-shrink-0 mt-1">
                          <AlertCircle size={11} className="text-[var(--yellow)]" />
                        </div>
                        <div className="border border-[var(--yellow)]40 rounded-[10px] rounded-tl-sm px-3 py-2 flex-1">
                          <p className="text-[12px] text-[var(--yellow)]">Outside FAQ — reply manually</p>
                          {/* FIXED: Reply opens inline textarea, Send saves to state */}
                          {replyingTo === conv.id ? (
                            <div className="mt-2 space-y-2">
                              <textarea
                                className="w-full p-2 bg-[var(--surface-2)] border border-[var(--border)] rounded-[var(--radius-sm)] text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--accent)] resize-none"
                                rows={2}
                                placeholder="Type your reply..."
                                value={replyText}
                                onChange={(e) => setReplyText(e.target.value)}
                                autoFocus
                              />
                              <div className="flex gap-1.5">
                                <Button size="sm" icon={<Send size={11} />} onClick={() => handleSendReply(conv.id)} className="text-[11px] h-7 px-2">Send</Button>
                                <Button size="sm" variant="ghost" onClick={() => { setReplyingTo(null); setReplyText(""); }} className="text-[11px] h-7 px-2">Cancel</Button>
                              </div>
                            </div>
                          ) : (
                            <Button size="sm" variant="ghost" icon={<Send size={11} />} onClick={() => setReplyingTo(conv.id)} className="mt-1.5 text-[11px] h-6 px-2">
                              Reply
                            </Button>
                          )}
                        </div>
                      </div>
                    )}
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