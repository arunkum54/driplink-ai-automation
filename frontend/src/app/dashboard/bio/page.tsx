"use client";
import React, { useState ,useEffect, useRef } from "react";
import { Plus, Trash2, GripVertical, ExternalLink, Edit3, Lock, Globe, Palette, CheckCircle, Check, AlertCircle, Link2 } from "lucide-react";
import { DashboardLayout } from "@/components/dashboard/DashboardLayout";
import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { Toggle } from "@/components/ui/Toggle";
import { UpgradeGate, useFeature } from "@/components/ui/UpgradeGate";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/lib/store";
import Link from "next/link"; 
import { useAuthStore } from "@/lib/auth-store"; 
import { api } from "@/lib/api";  

const themes = [
  { id: "minimal", label: "Minimal", bg: "#0A0A0F", accent: "#7C5CFC" },
  { id: "bold", label: "Bold", bg: "#0F0A1A", accent: "#FF4D8F" },
  { id: "dark", label: "Dark", bg: "#0A0F0F", accent: "#22D07A" },
  { id: "warm", label: "Warm", bg: "#0F0A00", accent: "#FFB547" },
];

interface BioLink {
  id: string;
  label: string;
  url: string;
  active: boolean;
  clicks: number;
}

const defaultLinks: BioLink[] = [
  { id: "1", label: "🌟 Free Skincare Guide", url: "https://driplink.in/priya/guide", active: true, clicks: 3410 },
  { id: "2", label: "📊 Budget Planner PDF", url: "https://driplink.in/priya/planner", active: true, clicks: 1820 },
  { id: "3", label: "🎓 My Instagram Course", url: "https://driplink.in/priya/course", active: false, clicks: 940 },
  { id: "4", label: "📱 Follow on YouTube", url: "https://youtube.com/@priya", active: true, clicks: 2100 },
];

const DOMAIN_REGEX = /^([a-zA-Z0-9]([a-zA-Z0-9\-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/;

function validateDomain(value: string): string {
  if (!value) return "";
  if (value.startsWith("http://") || value.startsWith("https://"))
    return "Enter a bare domain like yourname.com — no http://";
  if (value.includes("/"))
    return "No slashes — just the domain, e.g. yourname.com";
  if (value.toLowerCase().startsWith("driplink"))
    return "Cannot use DripLink's own domain";
  if (["localhost", "127.0.0.1", "0.0.0.0"].includes(value.toLowerCase()))
    return "Internal addresses are not allowed";
  if (!DOMAIN_REGEX.test(value))
    return "Invalid domain format — example: yourname.com";
  return "";
}

function LinkItem({
  link,
  onDelete,
  onUpdate,
  onDragStart,
  onDragOver,
  onDrop,
}: {
  link: BioLink;
  onDelete: () => void;
  onUpdate: (updated: Partial<BioLink>) => void;
  onDragStart: () => void;
  onDragOver: (e: React.DragEvent) => void;
  onDrop: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [editLabel, setEditLabel] = useState(link.label);
  const [editUrl, setEditUrl] = useState(link.url);
  const [urlError, setUrlError] = useState("");

  const saveEdit = () => {
    if (!editLabel.trim()) return;
    try {
      new URL(editUrl);
      setUrlError("");
    } catch {
      setUrlError("Enter a valid URL starting with https://");
      return;
    }
    onUpdate({ label: editLabel, url: editUrl });
    setEditing(false);
  };

  const cancelEdit = () => {
    setEditLabel(link.label);
    setEditUrl(link.url);
    setUrlError("");
    setEditing(false);
  };

  return (
    <div
      className={cn(
        "rounded-[var(--radius-sm)] border transition-all",
        link.active
          ? "border-[var(--border)] bg-[var(--surface-2)]"
          : "border-[var(--border)] bg-[var(--surface-2)] opacity-50"
      )}
      draggable
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      <div className="flex items-center gap-3 p-3.5">
        {/* Now a real drag handle, not a toggle button */}
        <div
          className="text-[var(--text-muted)] cursor-grab active:cursor-grabbing flex-shrink-0"
          title="Drag to reorder"
        >
          <GripVertical size={16} />
        </div>

        <div className="flex-1 min-w-0">
          <p className="text-[13px] font-medium text-[var(--text-primary)] truncate">{link.label}</p>
          <p className="text-[11px] text-[var(--text-muted)] truncate">{link.url}</p>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <span className="text-[11px] text-[var(--text-muted)]">{link.clicks.toLocaleString()} clicks</span>
          {/* Separate toggle for active/inactive — was missing before */}
          <Toggle
            checked={link.active}
            onChange={(v) => onUpdate({ active: v })}
          />
          <button
            onClick={() => setEditing(!editing)}
            className="w-7 h-7 flex items-center justify-center rounded hover:bg-[var(--surface-3)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
          >
            <Edit3 size={13} />
          </button>
          <button
            onClick={onDelete}
            className="w-7 h-7 flex items-center justify-center rounded hover:bg-[#FF4D4D20] text-[var(--text-muted)] hover:text-[#FF4D4D] transition-colors"
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>

      {editing && (
        <div className="px-3.5 pb-3.5 space-y-2 animate-fade-in">
          <Input
            placeholder="Label"
            value={editLabel}
            onChange={(e) => setEditLabel(e.target.value)}
          />
          <Input
            placeholder="https://..."
            value={editUrl}
            onChange={(e) => { setEditUrl(e.target.value); setUrlError(""); }}
          />
          {urlError && (
            <p className="text-[11px] text-[#FF4D4D] flex items-center gap-1">
              <AlertCircle size={11} /> {urlError}
            </p>
          )}
          <div className="flex gap-2">
            <Button size="sm" onClick={saveEdit} icon={<Check size={12} />}>Save</Button>
            <Button size="sm" variant="ghost" onClick={cancelEdit}>Cancel</Button>
          </div>
        </div>
      )}
    </div>
  );
}

function BioPreview({ theme, links, leadGate, showBranding }: { theme: string; links: BioLink[]; leadGate: boolean; showBranding: boolean }) {
  const t = themes.find((t) => t.id === theme) || themes[0];
  const activeLinks = links.filter((l) => l.active);

  return (
    <div className="rounded-[var(--radius-lg)] overflow-hidden border border-[var(--border)] aspect-[9/18] max-h-[500px] flex flex-col" style={{ background: t.bg }}>
      <div className="flex-1 flex flex-col items-center justify-start pt-10 px-4 overflow-hidden">
        {/* Avatar */}
        <div className="w-16 h-16 rounded-full border-2 flex items-center justify-center text-2xl mb-3" style={{ borderColor: t.accent, background: `${t.accent}20` }}>
          🌸
        </div>
        <h3 className="text-white font-bold text-[15px]">Priya Sharma</h3>
        <p className="text-[11px] mb-1 mt-0.5" style={{ color: `${t.accent}CC` }}>@priyacreates</p>
        <p className="text-[11px] text-white/50 text-center mb-5 max-w-[180px]">
          Skincare · Budget · Instagram tips ✨
        </p>

        {/* Lead gate */}
        {leadGate && (
          <div className="w-full bg-white/10 border border-white/20 rounded-xl p-3 mb-3">
            <p className="text-white text-[10px] text-center mb-2 font-medium">Enter your email to unlock links 🔐</p>
            <div className="bg-white/10 rounded-lg h-7 w-full mb-1.5" />
            <div className="rounded-lg h-7 w-full flex items-center justify-center" style={{ background: t.accent }}>
              <span className="text-white text-[10px] font-semibold">Unlock Free Content</span>
            </div>
          </div>
        )}

        {/* Links */}
        <div className="w-full space-y-2">
          {activeLinks.slice(0, 4).map((link) => (
            <div
              key={link.id}
              className="rounded-xl p-2.5 flex items-center justify-center text-white text-[11px] font-medium border border-white/10"
              style={{ background: `${t.accent}30` }}
            >
              {link.label}
            </div>
          ))}
        </div>

        {showBranding && <p className="text-white/20 text-[9px] mt-4">Powered by DripLink</p>}
      </div>
    </div>
  );
}

export default function BioPage() {
  const [links, setLinks] = useState(defaultLinks);
  const [theme, setTheme] = useState("minimal");
  const [leadGate, setLeadGate] = useState(true);
  const [customDomain, setCustomDomain] = useState("");
  const [domainError, setDomainError] = useState("");
  const [slug, setSlug] = useState("");
  const [slugError, setSlugError] = useState("");
  const [domainVerifyStep, setDomainVerifyStep] = useState<"idle" | "pending" | "verified">("idle");
  const [verifyToken, setVerifyToken] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);
  const [newLabel, setNewLabel] = useState("");
  const [newUrl, setNewUrl] = useState("");
  const [newUrlError, setNewUrlError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [checkResult, setCheckResult] = useState<"idle" | "success" | "failed">("idle");
  const dragIndex = useRef<number | null>(null);

  const { igAccounts, profile } = useAuthStore();
  const { isPreviewingPlan } = useAppStore();
  const isIgConnected = igAccounts.length > 0 && !isPreviewingPlan;

  useEffect(() => {
    if (!isIgConnected) return;
    api.bioGet().then(({ data }) => {
      if (data?.links) setLinks(data.links);
      if (data?.page?.theme) setTheme(data.page.theme);
      if (data?.page?.lead_gate !== undefined) setLeadGate(data.page.lead_gate);
      if (data?.page?.slug) setSlug(data.page.slug);

      if (data?.page?.custom_domain) {
        setCustomDomain(data.page.custom_domain);

        if (data.page.domain_verified) {
          setDomainVerifyStep("verified");
        } else if (data.page.domain_verify_token) {
          setDomainVerifyStep("pending");
          setVerifyToken(data.page.domain_verify_token);
        }
      }
    });
  }, [isIgConnected]);

  const handleSave = async () => {
    const dErr = validateDomain(customDomain);
    if (dErr) { setDomainError(dErr); return; }

    if (slug && !/^[a-z0-9_-]{2,50}$/.test(slug)) {
      setSlugError("2–50 chars, lowercase letters, numbers, hyphens, underscores only");
      return;
    }

    setSaving(true);
    if (isIgConnected) {
      await api.bioSave({
        theme,
        lead_gate: leadGate,
        custom_domain: customDomain || null,
        slug: slug || undefined,
      });
    } else {
      await new Promise((r) => setTimeout(r, 700));
    }
    setSaving(false);
    setSaved(true);
    localStorage.setItem("driplink_bio_saved", "1");
    setTimeout(() => setSaved(false), 2500);
  };

  const handleRequestVerifyToken = async () => {
    const dErr = validateDomain(customDomain);
    if (dErr) { setDomainError(dErr); return; }
    setVerifying(true);
    const { data } = await api.bioDomainRequestToken(customDomain);
    setVerifying(false);
    if (data?.token) {
      setVerifyToken(data.token);
      setDomainVerifyStep("pending");
    }
  };

  const handleCheckVerification = async () => {
    setVerifying(true);
    setCheckResult("idle");
    const { data, error } = await api.bioDomainCheck();
    setVerifying(false);
    if (data?.verified) {
      setCheckResult("success");
      setDomainVerifyStep("verified");
    } else {
      setCheckResult("failed");
    }
  };

  const plan = useAppStore((s) => s.plan);
  const hasLeadCapture = useFeature("leadCapture");
  const hasCustomDomain = useFeature("customDomain");
  const hasRemoveBranding = plan !== "free"; // branding removal ships with every paid link-in-bio plan
  const linkLimit = plan === "free" ? 5 : Infinity;
  const atLinkLimit = links.length >= linkLimit;

  const addLink = async () => {
    if (!newLabel || atLinkLimit) return;
    try {
      new URL(newUrl);
      setNewUrlError("");
    } catch {
      setNewUrlError("Enter a valid URL starting with https://");
      return;
    }
    if (isIgConnected) {
      const { data } = await api.bioAddLink({ label: newLabel, url: newUrl });
      if (data) setLinks((prev) => [...prev, data]);
    } else {
      setLinks((prev) => [...prev, { id: Date.now().toString(), label: newLabel, url: newUrl, active: true, clicks: 0 }]);
    }
    setNewLabel("");
    setNewUrl("");
    setNewUrlError("");
    setShowAddForm(false);
  };

  const deleteLink = async (id: string) => {
      setLinks((prev) => prev.filter((l) => l.id !== id));
      if (isIgConnected) {
        await api.bioDeleteLink(id);
      }
    };

  // FIXED: update a link's fields (label, url, active)
  const updateLink = async (id: string, updated: Partial<BioLink>) => {
      setLinks((prev) => prev.map((l) => (l.id === id ? { ...l, ...updated } : l)));
      if (isIgConnected) {
        await api.bioUpdateLink(id, updated);
      }
  };

  const handleDrop = async (dropIndex: number) => {
    if (dragIndex.current === null || dragIndex.current === dropIndex) return;
    const reordered = [...links];
    const [moved] = reordered.splice(dragIndex.current, 1);
    reordered.splice(dropIndex, 0, moved);
    setLinks(reordered);
    dragIndex.current = null;
    if (isIgConnected) {
      await api.bioReorderLinks({ ordered_ids: reordered.map((l) => l.id) });
    }
  };

  return (
    <DashboardLayout title="Bio Page" subtitle="Your Smart Link-in-Bio">
      <UpgradeGate
        feature="linkInBio"
        mode="replace"
        message="The Link-in-Bio page builder isn't included on DM Starter. Switch to Link Pro, Creator, or above."
      > 
        {/* ADD — preview banner */}
        {!isIgConnected && (
          <div className="mb-4 flex items-center gap-2.5 px-4 py-2.5 rounded-[var(--radius)] bg-[var(--accent-dim)] border border-[var(--accent)]40 text-[12px] text-[var(--accent-hover)]">
            <span>👁️</span>
            <span><strong>Preview mode</strong> — sample links shown. Connect Instagram to manage your real bio page.</span>
          </div>
        )}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
          {/* Editor */}
          <div className="xl:col-span-2 space-y-4">
            {/* Links */}
            <Card>
              <CardHeader>
                <CardTitle>Links</CardTitle>
                {atLinkLimit ? (
                  <Link href="/dashboard/settings?tab=billing">
                    <Button size="sm" variant="secondary" icon={<Lock size={13} />}>5-link limit reached</Button>
                  </Link>
                ) : (
                  <Button size="sm" icon={<Plus size={14} />} onClick={() => setShowAddForm(true)}>Add Link</Button>
                )}
              </CardHeader>

              {plan === "free" && (
                <div className="mb-3">
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {links.length} / 5 links used on the Free plan
                  </p>
                  <div className="mt-1.5 h-1.5 rounded-full bg-[var(--surface-3)]">
                    <div
                      className={cn("h-full rounded-full transition-all", atLinkLimit ? "bg-[var(--yellow)]" : "bg-gradient-to-r from-[var(--accent)] to-[var(--pink)]")}
                      style={{ width: `${Math.min((links.length / 5) * 100, 100)}%` }}
                    />
                  </div>
                </div>
              )}

              {showAddForm && (
                <div className="mb-4 p-3.5 bg-[var(--surface-2)] rounded-[var(--radius-sm)] border border-[var(--accent)]30 space-y-3 animate-fade-in">
                  <Input label="Label" placeholder="🎁 Free Guide" value={newLabel} onChange={(e) => setNewLabel(e.target.value)} />
                  <Input
                    label="URL"
                    placeholder="https://..."
                    value={newUrl}
                    onChange={(e) => { setNewUrl(e.target.value); setNewUrlError(""); }}
                  />
                  {newUrlError && (
                    <p className="text-[11px] text-[#FF4D4D] flex items-center gap-1">
                      <AlertCircle size={11} /> {newUrlError}
                    </p>
                  )}
                  <div className="flex gap-2">
                    <Button size="sm" onClick={addLink}>Add</Button>
                    <Button size="sm" variant="ghost" onClick={() => { setShowAddForm(false); setNewUrlError(""); }}>Cancel</Button>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                {links.map((link, i) => (
                  <LinkItem
                    key={link.id}
                    link={link}
                    onDelete={() => deleteLink(link.id)}
                    onUpdate={(updated) => updateLink(link.id, updated)}
                    onDragStart={() => { dragIndex.current = i; }}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleDrop(i)}
                  />
                ))}
              </div>
            </Card>

            {/* Settings */}
            <Card>
              <CardHeader>
                <CardTitle>Page Settings</CardTitle>
              </CardHeader>
              <div className="space-y-4">
                {/* Lead gate */}
                <div className="flex items-center justify-between p-3.5 bg-[var(--surface-2)] rounded-[var(--radius-sm)] border border-[var(--border)]">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-[var(--radius-sm)] bg-[var(--accent-dim)] flex items-center justify-center">
                      <Lock size={16} className="text-[var(--accent)]" />
                    </div>
                    <div>
                      <p className="text-[13px] font-medium text-[var(--text-primary)] flex items-center gap-1.5">
                        Email gate
                        {!hasLeadCapture && <Badge variant="default" className="text-[10px]">Link Pro+</Badge>}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">Capture email before showing links</p>
                    </div>
                  </div>
                  <Toggle checked={hasLeadCapture && leadGate} onChange={setLeadGate} disabled={!hasLeadCapture} />
                </div>

                {/* Slug field — was missing entirely */}
                <Input
                  label="Custom URL slug"
                  placeholder={slug || "yourhandle"}
                  value={slug}
                  onChange={(e) => { setSlug(e.target.value.toLowerCase()); setSlugError(""); }}
                  icon={<Link2 size={15} />}
                  hint={slugError || `Your page will be at driplink.in/${slug || "yourhandle"}`}
                />
                {slugError && (
                  <p className="text-[11px] text-[#FF4D4D] flex items-center gap-1 -mt-2">
                    <AlertCircle size={11} /> {slugError}
                  </p>
                )}

                {/* Custom domain — now has validation + ownership verification UI */}
                <div className="space-y-2">
                  <Input
                    label="Custom domain"
                    placeholder={hasCustomDomain ? "yourname.com" : "Upgrade to unlock"}
                    value={customDomain}
                    onChange={(e) => {
                      setCustomDomain(e.target.value);
                      setDomainError("");
                      setDomainVerifyStep("idle");
                      setVerifyToken("");
                    }}
                    onBlur={() => setDomainError(validateDomain(customDomain))}
                    icon={hasCustomDomain ? <Globe size={15} /> : <Lock size={14} />}
                    disabled={!hasCustomDomain}
                    hint={hasCustomDomain ? undefined : "Available from Link Pro and above"}
                  />
                  {domainError && (
                    <p className="text-[11px] text-[#FF4D4D] flex items-center gap-1">
                      <AlertCircle size={11} /> {domainError}
                    </p>
                  )}

                  {hasCustomDomain && customDomain && !domainError && (
                    <div className="p-3 bg-[var(--surface-2)] rounded-[var(--radius-sm)] border border-[var(--border)] space-y-2">
                      {domainVerifyStep === "verified" && (
                        <p className="text-[12px] text-[var(--green)] flex items-center gap-1.5">
                          <CheckCircle size={13} /> Domain verified
                        </p>
                      )}
                      {domainVerifyStep === "idle" && (
                        <>
                          <p className="text-[11px] text-[var(--text-muted)]">
                            You must verify ownership before this domain goes live.
                          </p>
                          <Button size="sm" variant="secondary" loading={verifying} onClick={handleRequestVerifyToken}>
                            Get verification TXT record
                          </Button>
                        </>
                      )}
                      {domainVerifyStep === "pending" && (
                        <>
                          <p className="text-[11px] text-[var(--text-muted)]">
                            Add this TXT record to your DNS, then click Check:
                          </p>
                          <code className="block text-[11px] bg-[var(--surface-3)] rounded p-2 break-all select-all">
                            {verifyToken}
                          </code>
                          <p className="text-[10px] text-[var(--text-muted)]">
                            DNS changes can take up to 48 hours to propagate.
                          </p>
                          <Button size="sm" variant="secondary" loading={verifying} onClick={handleCheckVerification}>
                            {verifying ? "Checking DNS..." : "Check DNS now"}
                          </Button>

                          {/* Result feedback */}
                          {checkResult === "failed" && (
                            <div className="flex items-start gap-2 p-2.5 rounded-[var(--radius-sm)] bg-[#FF4D4D15] border border-[#FF4D4D30]">
                              <AlertCircle size={13} className="text-[#FF4D4D] flex-shrink-0 mt-0.5" />
                              <div>
                                <p className="text-[11px] font-medium text-[#FF4D4D]">TXT record not found</p>
                                <p className="text-[10px] text-[var(--text-muted)] mt-0.5">
                                  DNS changes can take up to 48 hours. Double-check the record is saved correctly and try again.
                                </p>
                              </div>
                            </div>
                          )}
                          {checkResult === "success" && (
                            <div className="flex items-center gap-2 p-2.5 rounded-[var(--radius-sm)] bg-[#22D07A15] border border-[#22D07A30]">
                              <CheckCircle size={13} className="text-[var(--green)]" />
                              <p className="text-[11px] font-medium text-[var(--green)]">Domain verified successfully!</p>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>

                {/* Theme */}
                <div>
                  <label className="text-[13px] font-medium text-[var(--text-secondary)] block mb-2.5">
                    <span className="flex items-center gap-1.5"><Palette size={14} />Theme</span>
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {themes.map((t) => (
                      <button
                        key={t.id}
                        onClick={() => setTheme(t.id)}
                        className={cn(
                          "relative h-16 rounded-[var(--radius-sm)] border-2 transition-all overflow-hidden",
                          theme === t.id ? "border-[var(--accent)]" : "border-[var(--border)]"
                        )}
                        style={{ background: t.bg }}
                      >
                        <div className="absolute bottom-1.5 left-1.5 right-1.5 h-4 rounded-md" style={{ background: t.accent }} />
                        {theme === t.id && (
                          <div className="absolute top-1 right-1">
                            <CheckCircle size={12} className="text-[var(--accent)]" />
                          </div>
                        )}
                        <span className="absolute bottom-[-18px] left-0 right-0 text-center text-[10px] text-[var(--text-muted)]">{t.label}</span>
                      </button>
                    ))}
                  </div>
                  <div className="h-5" />
                </div>

                {/* Branding */}
                <div className="flex items-center justify-between p-3.5 bg-[var(--surface-2)] rounded-[var(--radius-sm)] border border-[var(--border)]">
                  <div>
                    <p className="text-[13px] font-medium text-[var(--text-primary)] flex items-center gap-1.5">
                      Remove DripLink branding
                      {!hasRemoveBranding && <Badge variant="default" className="text-[10px]">Link Pro+</Badge>}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {hasRemoveBranding ? "No \"Powered by DripLink\" footer on your page" : "Free plan pages always show DripLink branding"}
                    </p>
                  </div>
                  <Toggle checked={hasRemoveBranding} onChange={() => {}} disabled={!hasRemoveBranding} />
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <Button icon={saved ? <Check size={14} /> : <CheckCircle size={14} />} loading={saving} onClick={handleSave}>
                  {saved ? "Saved!" : "Save Changes"}
                </Button>
                <Button variant="secondary" icon={<ExternalLink size={14} />}>
                  <a href="https://driplink.in/priya" target="_blank" rel="noopener noreferrer">Preview</a>
                </Button>
              </div>
            </Card>
          </div>

          {/* Preview */}
          <div className="xl:col-span-1">
            <div className="sticky top-24">
              <Card>
                <CardHeader>
                  <CardTitle>Live Preview</CardTitle>
                  <Badge variant="success" dot>Auto-updates</Badge>
                </CardHeader>
                <div className="flex justify-center">
                  <BioPreview theme={theme} links={links} leadGate={hasLeadCapture && leadGate} showBranding={!hasRemoveBranding} />
                </div>
                <div className="mt-3 pt-3 border-t border-[var(--border)]">
                  <p className="text-[12px] text-[var(--text-muted)] text-center">
                    {customDomain && domainVerifyStep === "verified"
                      ? customDomain
                      : <>driplink.in/<span className="text-[var(--accent)]">
                          {slug || (igAccounts[0]?.ig_username ?? profile?.display_name?.toLowerCase().replace(/\s+/g, "") ?? "yourhandle")}
                        </span></>
                    }
                  </p>
                </div>
              </Card>
            </div>
          </div>
        </div>
      </UpgradeGate>
    </DashboardLayout>
  );
}