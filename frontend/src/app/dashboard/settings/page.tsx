"use client";
import React, { useState, useEffect, useCallback, Suspense } from "react";
import { useSearchParams, useRouter} from "next/navigation";
import {
  User, Bell, CreditCard, Globe, Shield, AtSign, Eye, EyeOff, QrCode, LifeBuoy, Send,
  ChevronRight, Sparkles, AlertCircle, LogOut, Trash2, Users, Plus,Tag, X, Pause, XCircle, Smartphone, Monitor, Clock,
  CheckCircle,
} from "lucide-react";
import { DashboardLayout } from "@/components/dashboard/DashboardLayout";
import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { Toggle } from "@/components/ui/Toggle";
import { Avatar } from "@/components/ui/Avatar";
import { UsageMeter } from "@/components/ui/UsageMeter";
import { SkeletonProfile } from "@/components/ui/SkeletonProfile";
import { Skeleton } from "@/components/ui/Skeleton";
import { BillingSection } from "@/components/dashboard/setting/BillingSection";
import { SupportSection } from "@/components/dashboard/setting/SupportSection";
import { DeleteAccountModal } from "@/components/dashboard/setting/DeleteAccountModal";
import { mockPlans } from "@/lib/mock-data";
import { useAppStore } from "@/lib/store";
import { useAuthStore } from "@/lib/auth-store";
import { PLAN_LIMITS } from "@/lib/plans";
import { api } from "@/lib/api";
import type { Plan } from "@/types";
import { cn, formatRelative, formatDate } from "@/lib/utils";
import { createPortal } from "react-dom";
import { IgConnectSuccessAnimation } from "@/components/dashboard/animation/IgConnectSuccessAnimation";

const SECTIONS = [
  { id: "profile", label: "Profile", icon: User },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "billing", label: "Billing", icon: CreditCard },
  { id: "instagram", label: "Instagram", icon: AtSign },
  { id: "language", label: "Language", icon: Globe },
  { id: "security", label: "Security", icon: Shield },
  { id: "support", label: "Support", icon: LifeBuoy },
];

interface TeamMember {
  id: string;
  email: string;
  display_name: string;
  role: string;
  status: string;
  joined_at: string | null;
  invited_at: string;
}

const ROLE_OPTIONS = ["admin", "member", "viewer"] as const;
type MemberRole = typeof ROLE_OPTIONS[number];

interface NotificationPrefs {
  weekly_digest: boolean;
  new_lead: boolean;
  queue_alert: boolean;
  ai_review_needed: boolean;
  payment_receipt: boolean;
}

const DEFAULT_PREFS: NotificationPrefs = {
  weekly_digest: true,
  new_lead: true,
  queue_alert: false,
  ai_review_needed: true,
  payment_receipt: true,
};

const NOTIFICATION_ITEMS: { key: keyof NotificationPrefs; label: string; desc: string }[] = [
  { key: "weekly_digest",    label: "Weekly digest",       desc: "Summary of DMs, leads, and top posts every Monday" },
  { key: "new_lead",         label: "New lead captured",   desc: "Instant notification when someone enters email/phone" },
  { key: "queue_alert",      label: "Queue status alerts", desc: "When DM queue falls behind by more than a day" },
  { key: "ai_review_needed", label: "AI needs review",     desc: "When AI can't answer and flags a DM for you" },
  { key: "payment_receipt",  label: "Payment receipts",    desc: "Billing confirmation emails" },
];

function ProfileSection() {
  const profile = useAuthStore((s) => s.profile);

  const [displayName, setDisplayName] = useState(profile?.display_name ?? "");
  const [website, setWebsite] = useState(profile?.website ?? "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sync state when profile loads
  useEffect(() => {
    if (profile) {
      setDisplayName(profile.display_name ?? "");
      setWebsite(profile.website ?? "");
    }
  }, [profile]);

  if (!profile) return <SkeletonProfile />;

  const email = profile.email ?? "";
  const isDirty =
    displayName.trim() !== (profile.display_name ?? "") ||
    website.trim() !== (profile.website ?? "");

  const handleSave = async () => {
    setSaving(true);
    setError(null);

    const body: { display_name?: string; website?: string | null } = {};
    if (displayName.trim() !== (profile.display_name ?? ""))
      body.display_name = displayName.trim();
    if (website.trim() !== (profile.website ?? ""))
      body.website = website.trim() || null;

    const { data, error: err } = await api.updateProfile(body); // PATCH /v1/profile/me

    if (err) {
      setError(err);
    } else {
      if (data) useAuthStore.setState({ profile: { ...profile, ...data } });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    }
    setSaving(false);
  };

  return (
    <div className="space-y-4">
      {/* Avatar + identity card */}
      <div className="flex items-center gap-4 p-4 bg-[var(--surface-2)] rounded-[var(--radius)] border border-[var(--border)]">
        <Avatar name={displayName || email || "U"} size="xl" />
        <div>
          <p className="text-[15px] font-semibold text-[var(--text-primary)]">{displayName || "—"}</p>
          <p className="text-[13px] text-[var(--text-muted)]">{email}</p>
        </div>
      </div>

      {/* Editable fields */}
      <Input
        label="Display name"
        placeholder="Your name"
        value={displayName}
        onChange={(e) => setDisplayName(e.target.value)}
      />
      <Input
        label="Email address"
        type="email"
        value={email}
        readOnly
        hint="Email cannot be changed here"
      />
      <Input
        label="Website"
        placeholder="https://yoursite.com"
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
      />

      {/* Error */}
      {error && (
        <div className="flex items-center gap-2 p-3 bg-[var(--red-dim)] border border-[var(--red)]20 rounded-[var(--radius-sm)]">
          <AlertCircle size={13} className="text-[var(--red)] flex-shrink-0" />
          <p className="text-[12px] text-[var(--red)]">{error}</p>
        </div>
      )}

      <Button loading={saving} onClick={handleSave} disabled={!isDirty || saving}>
        {saved ? "Saved!" : "Save Changes"}
      </Button>
    </div>
  );
}

function NotificationsSection() {
  const [prefs, setPrefs] = useState<NotificationPrefs>(DEFAULT_PREFS);
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<keyof NotificationPrefs | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedKey, setSavedKey] = useState<keyof NotificationPrefs | null>(null);

  useEffect(() => {
    (async () => {
      const { data, error: err } = await api.notificationPreferences(); // GET /v1/notifications/preferences
      if (err) {
        setError(err);
      } else if (data) {
        setPrefs(data);
      }
      setLoading(false);
    })();
  }, []);

  const handleToggle = async (key: keyof NotificationPrefs, value: boolean) => {
    setPrefs((prev) => ({ ...prev, [key]: value })); // optimistic update
    setSavingKey(key);
    setError(null);

    const { error: err } = await api.updateNotificationPreferences({ [key]: value }); // PATCH /v1/notifications/preferences

    if (err) {
      setPrefs((prev) => ({ ...prev, [key]: !value })); // revert on failure
      setError(err);
    } else {
      setSavedKey(key);
      setTimeout(() => setSavedKey(null), 2000);
    }
    setSavingKey(null);
  };

  if (loading) {
    return (
      <div className="space-y-3">
        {NOTIFICATION_ITEMS.map((item) => (
          <div key={item.key} className="flex items-center justify-between p-3.5 bg-[var(--surface-2)] rounded-[var(--radius-sm)] border border-[var(--border)] animate-pulse">
            <div className="space-y-1.5">
              <div className="h-3 w-32 bg-[var(--surface-3)] rounded" />
              <div className="h-2.5 w-52 bg-[var(--surface-3)] rounded" />
            </div>
            <div className="h-5 w-9 bg-[var(--surface-3)] rounded-full" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {error && (
        <div className="flex items-center gap-2 p-3 bg-[var(--red-dim)] border border-[var(--red)]20 rounded-[var(--radius-sm)]">
          <AlertCircle size={13} className="text-[var(--red)] flex-shrink-0" />
          <p className="text-[12px] text-[var(--red)]">{error}</p>
        </div>
      )}

      {NOTIFICATION_ITEMS.map((item) => (
        <div key={item.key} className="flex items-center justify-between p-3.5 bg-[var(--surface-2)] rounded-[var(--radius-sm)] border border-[var(--border)]">
          <div>
            <div className="flex items-center gap-2">
              <p className="text-[13px] font-medium text-[var(--text-primary)]">{item.label}</p>
              {savedKey === item.key && (
                <CheckCircle size={12} className="text-[var(--green)]" />
              )}
            </div>
            <p className="text-[12px] text-[var(--text-muted)]">{item.desc}</p>
          </div>
          <Toggle
            checked={prefs[item.key]}
            onChange={(v) => handleToggle(item.key, v)}
            size="sm"
            disabled={savingKey === item.key}
          />
        </div>
      ))}
    </div>
  );
}


function InstagramSection() {
  const plan = useAppStore((s) => s.plan);
  const limits = PLAN_LIMITS[plan];
  const { igAccounts, connectInstagram, disconnectInstagram } = useAuthStore();
  const [connecting, setConnecting] = useState(false);
  const [handle, setHandle] = useState("");
  const [followerCount, setFollowerCount] = useState("");
  const [saving, setSaving] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const slotsRemaining = limits.maxIgAccounts - igAccounts.length;

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await connectInstagram(handle, parseInt(followerCount) || 0);
    setSaving(false);
    setShowSuccess(true);
    setTimeout(() => {
      setConnecting(false);
      setHandle("");
      setFollowerCount("");
      setShowSuccess(false);
    }, 2200);
  };

  return (
    <div className="space-y-4">
      {/* Connected accounts */}
      {igAccounts.length === 0 ? (
        <div className="p-4 bg-[var(--surface-2)] border border-dashed border-[var(--border)] rounded-[var(--radius)] text-center">
          <p className="text-[13px] text-[var(--text-muted)]">No Instagram account connected yet.</p>
          <p className="text-[12px] text-[var(--text-muted)] mt-1">Connect one to enable AutoDM, analytics, and lead capture.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {igAccounts.map((acc) => (
            <div key={acc.id} className="p-4 bg-[var(--surface-2)] rounded-[var(--radius)] border border-[var(--border)]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#f09433] via-[#e6683c] to-[#bc1888] flex items-center justify-center text-white text-[15px] font-bold flex-shrink-0">
                  {acc.ig_username[0].toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[14px] font-semibold text-[var(--text-primary)]">@{acc.ig_username}</p>
                  <p className="text-[12px] text-[var(--text-muted)]">
                    {acc.follower_count.toLocaleString()} followers
                    {acc.is_primary && " · Primary"}
                  </p>
                </div>
                <Badge variant="success">
                  <CheckCircle size={11} className="mr-1" />Connected
                </Badge>
              </div>
              <div className="flex gap-2 mt-3">
                <Button size="sm" variant="danger" onClick={() => disconnectInstagram(acc.id)}>
                  Disconnect
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Connect new account */}
      {slotsRemaining > 0 && (
        !connecting ? (
          <Button
            size="sm"
            variant="secondary"
            icon={<Plus size={13} />}
            onClick={() => setConnecting(true)}
          >
            Connect Instagram account {igAccounts.length > 0 && `(${slotsRemaining} slots left)`}
          </Button>
        ) : (
          <form onSubmit={handleConnect} className="p-4 bg-[var(--surface-2)] border border-[var(--accent)]30 rounded-[var(--radius)] space-y-3">
            <p className="text-[13px] font-medium text-[var(--text-primary)]">Connect Instagram account</p>
            <div className="flex items-center gap-2.5 px-3 py-2 bg-[var(--accent-dim)] border border-[var(--accent)]30 rounded-[var(--radius-sm)]">
              <AlertCircle size={13} className="text-[var(--accent)] flex-shrink-0" />
              <p className="text-[11px] text-[var(--accent-hover)]">
                Dev mode: enter handle + follower count. Production uses Meta Business Login OAuth.
              </p>
            </div>
            <Input
              label="Instagram handle"
              placeholder="@yourhandle"
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              required
            />
            <Input
              label="Follower count"
              type="number"
              placeholder="50000"
              value={followerCount}
              onChange={(e) => setFollowerCount(e.target.value)}
            />
            <div className="flex gap-2">
              <Button type="submit" size="sm" loading={saving}>Save connection</Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setConnecting(false)}>Cancel</Button>
            </div>
          </form>
        )
      )}

      {/* Multi-account — Agency plan */}
      {limits.hasMultiAccount && igAccounts.length > 0 && (
        <Card className="p-4">
          <UsageMeter
            label="Instagram accounts connected"
            used={igAccounts.length}
            limit={limits.maxIgAccounts}
          />
        </Card>
      )}

      {!limits.hasMultiAccount && igAccounts.length >= 1 && (
        <div className="p-3.5 bg-[var(--surface-2)] border border-dashed border-[var(--border)] rounded-[var(--radius-sm)] flex items-center gap-3">
          <Users size={15} className="text-[var(--text-muted)] flex-shrink-0" />
          <div className="flex-1">
            <p className="text-[13px] font-medium text-[var(--text-primary)]">Manage up to 5 Instagram accounts</p>
            <p className="text-[12px] text-[var(--text-muted)]">Available on the Agency plan</p>
          </div>
          <Button size="sm" variant="outline" onClick={() => {}}>Upgrade</Button>
        </div>
      )}

      <div className="p-3.5 bg-[var(--surface-2)] rounded-[var(--radius-sm)] border border-[var(--border)] flex gap-3">
        <AlertCircle size={15} className="text-[var(--yellow)] flex-shrink-0 mt-0.5" />
        <div>
          <p className="text-[13px] font-medium text-[var(--text-primary)]">Meta Tech Provider status</p>
          <p className="text-[12px] text-[var(--text-muted)] mt-0.5">
            DripLink uses the official Instagram Graph API. Your account is safe from bans. We never use unofficial methods.
          </p>
        </div>
      </div>
      <IgConnectSuccessAnimation show={showSuccess} handle={handle} />
    </div>
  );
}

function TeamSection() {
  const plan = useAppStore((s) => s.plan);
  const limits = PLAN_LIMITS[plan];

  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Invite form state
  const [showInvite, setShowInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<MemberRole>("member");
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteSuccess, setInviteSuccess] = useState(false);

  // Per-member action state
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [updatingRoleId, setUpdatingRoleId] = useState<string | null>(null);

  const fetchMembers = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data, error: err } = await api.teamMembers();
    if (err) {
      setError(err);
    } else {
      setMembers((data as TeamMember[]) ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (limits.hasMultiAccount) fetchMembers();
  }, [limits.hasMultiAccount, fetchMembers]);

  const handleInvite = async () => {
    if (!inviteEmail.trim()) return;
    setInviting(true);
    setInviteError(null);
    const { error: err } = await api.inviteTeamMember({ email: inviteEmail.trim(), role: inviteRole });
    if (err) {
      setInviteError(err);
    } else {
      setInviteSuccess(true);
      setInviteEmail("");
      setInviteRole("member");
      setShowInvite(false);
      setTimeout(() => setInviteSuccess(false), 3000);
      fetchMembers();
    }
    setInviting(false);
  };

  const handleRemove = async (id: string) => {
    setRemovingId(id);
    const { error: err } = await api.removeTeamMember(id);
    if (!err) {
      setMembers((prev) => prev.filter((m) => m.id !== id));
    }
    setRemovingId(null);
  };

  const handleRoleChange = async (id: string, role: string) => {
    setUpdatingRoleId(id);
    const { error: err } = await api.updateMemberRole(id, role);
    if (!err) {
      setMembers((prev) => prev.map((m) => m.id === id ? { ...m, role } : m));
    }
    setUpdatingRoleId(null);
  };

  // Gate: non-agency sees upgrade prompt
  if (!limits.hasMultiAccount) {
    return (
      <div className="p-3.5 bg-[var(--surface-2)] border border-dashed border-[var(--border)] rounded-[var(--radius-sm)] flex items-center gap-3">
        <Users size={15} className="text-[var(--text-muted)] flex-shrink-0" />
        <div className="flex-1">
          <p className="text-[13px] font-medium text-[var(--text-primary)]">Add up to 3 team member seats</p>
          <p className="text-[12px] text-[var(--text-muted)]">Available on the Agency plan</p>
        </div>
        <a href="?tab=billing">
          <Button size="sm" variant="outline">Upgrade</Button>
        </a>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="space-y-2">
        {[1, 2].map((i) => (
          <div key={i} className="h-12 bg-[var(--surface-2)] rounded-[var(--radius-sm)] animate-pulse" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center gap-2 p-3 bg-[var(--red-dim)] border border-[var(--red)]20 rounded-[var(--radius-sm)]">
        <AlertCircle size={14} className="text-[var(--red)] flex-shrink-0" />
        <p className="text-[12px] text-[var(--red)]">{error}</p>
        <Button size="sm" variant="ghost" onClick={fetchMembers} className="ml-auto">Retry</Button>
      </div>
    );
  }

  const canInviteMore = members.length < limits.maxTeamSeats;

  return (
    <div className="space-y-3">
      {/* Header row */}
      <div className="flex items-center justify-between">
        <p className="text-[13px] font-semibold text-[var(--text-primary)]">Team members</p>
        <Badge variant="default">{members.length} / {limits.maxTeamSeats} seats</Badge>
      </div>

      {/* Success banner */}
      {inviteSuccess && (
        <div className="flex items-center gap-2 p-3 bg-[var(--green-dim)] border border-[var(--green)]20 rounded-[var(--radius-sm)]">
          <CheckCircle size={13} className="text-[var(--green)]" />
          <p className="text-[12px] text-[var(--green)]">Invite sent successfully.</p>
        </div>
      )}

      {/* Member list */}
      {members.length === 0 ? (
        <div className="p-4 text-center text-[13px] text-[var(--text-muted)] bg-[var(--surface-2)] rounded-[var(--radius-sm)] border border-dashed border-[var(--border)]">
          No team members yet. Invite someone to get started.
        </div>
      ) : (
        <div className="space-y-2">
          {members.map((m) => (
            <div key={m.id} className="flex items-center gap-3 p-2.5 bg-[var(--surface-2)] rounded-[var(--radius-sm)]">
              <Avatar name={m.display_name || m.email} size="sm" />
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-medium text-[var(--text-primary)] truncate">
                  {m.display_name || m.email}
                </p>
                <p className="text-[11px] text-[var(--text-muted)] truncate">{m.email}</p>
              </div>

              {/* Status badge for pending invites */}
              {m.status === "pending" && (
                <Badge variant="warning">Pending</Badge>
              )}

              {/* Role selector (not shown for owner) */}
              {m.role !== "owner" && (
                <select
                  value={m.role}
                  disabled={updatingRoleId === m.id}
                  onChange={(e) => handleRoleChange(m.id, e.target.value)}
                  className="text-[11px] bg-[var(--surface-3)] border border-[var(--border)] rounded-[var(--radius-sm)] px-1.5 py-1 text-[var(--text-secondary)] disabled:opacity-50 cursor-pointer"
                >
                  {ROLE_OPTIONS.map((r) => (
                    <option key={r} value={r}>{r.charAt(0).toUpperCase() + r.slice(1)}</option>
                  ))}
                </select>
              )}

              {m.role === "owner" && <Badge variant="info">Owner</Badge>}

              {/* Remove button (not for owner) */}
              {m.role !== "owner" && (
                <button
                  onClick={() => handleRemove(m.id)}
                  disabled={removingId === m.id}
                  className="p-1 text-[var(--text-muted)] hover:text-[var(--red)] transition-colors disabled:opacity-40"
                  title="Remove member"
                >
                  {removingId === m.id
                    ? <span className="text-[10px]">...</span>
                    : <X size={13} />}
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Invite form */}
      {showInvite ? (
        <div className="p-3 border border-[var(--border)] rounded-[var(--radius-sm)] space-y-2.5 bg-[var(--surface-2)]">
          <p className="text-[12px] font-semibold text-[var(--text-primary)]">Invite team member</p>
          <Input
            label="Email address"
            type="email"
            placeholder="teammate@example.com"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
          />
          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-medium text-[var(--text-secondary)]">Role</label>
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as MemberRole)}
              className="text-[12px] bg-[var(--surface-3)] border border-[var(--border)] rounded-[var(--radius-sm)] px-2 py-1.5 text-[var(--text-primary)]"
            >
              <option value="admin">Admin — full access except billing</option>
              <option value="member">Member — can manage automations & leads</option>
              <option value="viewer">Viewer — read-only access</option>
            </select>
          </div>
          {inviteError && (
            <p className="text-[11px] text-[var(--red)]">{inviteError}</p>
          )}
          <div className="flex gap-2">
            <Button size="sm" loading={inviting} onClick={handleInvite}>
              Send invite
            </Button>
            <Button size="sm" variant="ghost" onClick={() => { setShowInvite(false); setInviteError(null); setInviteEmail(""); }}>
              Cancel
            </Button>
          </div>
        </div>
      ) : canInviteMore ? (
        <Button size="sm" variant="secondary" icon={<Plus size={13} />} onClick={() => setShowInvite(true)}>
          Invite team member
        </Button>
      ) : (
        <p className="text-[12px] text-[var(--text-muted)]">All {limits.maxTeamSeats} seats are filled.</p>
      )}
    </div>
  );
}

function LanguageSection() {
  const profile = useAuthStore((s) => s.profile);
  const plan = useAppStore((s) => s.plan);
  const limits = PLAN_LIMITS[plan];

  const [lang, setLang] = useState(profile?.language ?? "en");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const langs = [
    { code: "en", label: "English", native: "English", locked: false },
    { code: "hi", label: "Hindi", native: "हिंदी", locked: !limits.hasVernacularTemplates },
    { code: "ta", label: "Tamil", native: "தமிழ்", locked: !limits.hasVernacularTemplates },
    { code: "te", label: "Telugu", native: "తెలుగు", locked: !limits.hasVernacularTemplates },
    { code: "bn", label: "Bengali", native: "বাংলা", locked: !limits.hasVernacularTemplates },
  ];

  const isDirty = lang !== (profile?.language ?? "en");

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    const { error: err } = await api.updateLanguage(lang); // PATCH /v1/profile/language
    if (err) {
      setError(err);
    } else {
      if (profile) useAuthStore.setState({ profile: { ...profile, language: lang } });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    }
    setSaving(false);
  };

  return (
    <div className="space-y-3">
      <p className="text-[13px] text-[var(--text-muted)]">
        Select your dashboard language. DM templates and AI replies will default to this language.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {langs.map((l) => (
          <button
            key={l.code}
            disabled={l.locked}
            onClick={() => !l.locked && setLang(l.code)}
            className={`flex items-center justify-between p-3.5 rounded-[var(--radius-sm)] border transition-all text-left disabled:opacity-50 disabled:cursor-not-allowed ${
              lang === l.code
                ? "border-[var(--accent)] bg-[var(--accent-dim)]"
                : "border-[var(--border)] bg-[var(--surface-2)] hover:border-[var(--border)]"
            }`}
          >
            <div>
              <p className="text-[13px] font-medium text-[var(--text-primary)] flex items-center gap-1.5">
                {l.label}
                {l.locked && <Badge variant="default" className="text-[10px]">Creator Pro+</Badge>}
              </p>
              <p className="text-[12px] text-[var(--text-muted)]">{l.native}</p>
            </div>
            {lang === l.code && <CheckCircle size={16} className="text-[var(--accent)]" />}
          </button>
        ))}
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 bg-[var(--red-dim)] border border-[var(--red)]20 rounded-[var(--radius-sm)]">
          <AlertCircle size={13} className="text-[var(--red)] flex-shrink-0" />
          <p className="text-[12px] text-[var(--red)]">{error}</p>
        </div>
      )}

      <Button onClick={handleSave} loading={saving} disabled={!isDirty || saving}>
        {saved ? "Saved!" : "Save Language"}
      </Button>
    </div>
  );
}

function SecuritySection() {
  const { signOut, user, profile } = useAuthStore();
  const router_push = (path: string) => { window.location.href = path; };

  const [showName, setShowName] = useState(false);
  const [showPwBlock, setShowPwBlock] = useState(false);

  // Password change
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [pwSaving, setPwSaving] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSaved, setPwSaved] = useState(false);
  const [showPw, setShowPw] = useState(false);

  //show delete confirmation

  const [showDeleteModal, setShowDeleteModal] = useState(false);

  // Display name
  const [name, setName] = useState(profile?.display_name ?? "");
  const [nameSaving, setNameSaving] = useState(false);
  const [nameSaved, setNameSaved] = useState(false);

  // 2FA
  const [twoFAEnabled, setTwoFAEnabled] = useState(false);
  const [twoFASetup, setTwoFASetup] = useState<{ secret: string; uri: string } | null>(null);
  const [twoFACode, setTwoFACode] = useState("");
  const [twoFALoading, setTwoFALoading] = useState(false);
  const [twoFAError, setTwoFAError] = useState<string | null>(null);
  const [showSetup, setShowSetup] = useState(false);
  const [disableCode, setDisableCode] = useState("");
  const [showDisable, setShowDisable] = useState(false);

  // Login history
  const [loginHistory, setLoginHistory] = useState<any[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);

  useEffect(() => {
    api.twoFAStatus().then(({ data }) => { if (data) setTwoFAEnabled(data.enabled); });
    api.loginHistory().then(({ data }) => {
      if (data?.data) setLoginHistory(data.data.slice(0, 5));
      setHistoryLoading(false);
    });
    api.activeSessions().then(({ data }) => { if (Array.isArray(data)) setSessions(data.slice(0, 5)); });
  }, []);

  const handleSaveName = async () => {
    setNameSaving(true);
    const { error } = await api.updateProfile({ display_name: name }); // PATCH /v1/profile/me
    if (!error) {
      useAuthStore.setState((s) => ({
        profile: s.profile ? { ...s.profile, display_name: name } : s.profile,
      }));
      setNameSaved(true);
      setTimeout(() => setNameSaved(false), 2500);
    }
    setNameSaving(false);
  };

  const handleUpdatePassword = async () => {
    if (!currentPw) { setPwError("Please enter your current password"); return; }
    if (newPw !== confirmPw) { setPwError("Passwords don't match"); return; }
    if (newPw.length < 8) { setPwError("Minimum 8 characters"); return; }
    if (!/[A-Z]/.test(newPw)) { setPwError("New password must contain at least one uppercase letter"); return; }
    if (!/[0-9]/.test(newPw)) { setPwError("New password must contain at least one number"); return; }
    if (!/[^A-Za-z0-9]/.test(newPw)) { setPwError("New password must contain at least one special character"); return; }
    setPwError(null); setPwSaving(true);
    const { error } = await api.changePassword(currentPw, newPw);
    if (error) {
      setPwError(error);
    } else {
      setPwSaved(true);
      setCurrentPw("");
      setNewPw("");
      setConfirmPw("");
      setTimeout(() => setPwSaved(false), 2500);
    }
    setPwSaving(false);
  };

  const handleSetup2FA = async () => {
    setTwoFALoading(true); setTwoFAError(null);
    const { data, error } = await api.setup2FA();
    if (error || !data) { setTwoFAError(error ?? "Setup failed"); setTwoFALoading(false); return; }
    setTwoFASetup(data); setShowSetup(true); setTwoFALoading(false);
  };

  const handleEnable2FA = async () => {
    if (twoFACode.length !== 6) return;
    setTwoFALoading(true); setTwoFAError(null);
    const { error } = await api.enable2FA(twoFACode);
    if (error) { setTwoFAError(error); setTwoFALoading(false); return; }
    setTwoFAEnabled(true); setShowSetup(false); setTwoFACode(""); setTwoFALoading(false);
  };

  const handleDisable2FA = async () => {
    if (disableCode.length !== 6) return;
    setTwoFALoading(true); setTwoFAError(null);
    const { error } = await api.disable2FA(disableCode);
    if (error) { setTwoFAError(error); setTwoFALoading(false); return; }
    setTwoFAEnabled(false); setShowDisable(false); setDisableCode(""); setTwoFALoading(false);
  };

  const handleRevokeAll = async () => {
    if (!confirm("Sign out of all other devices?")) return;
    await api.revokeAllSessions();
    await signOut();
    router_push("/login");
  };


  return (
    <div className="space-y-5">
      {/* Display Name */}
      <div className="border border-[var(--border)] rounded-[12px] overflow-hidden bg-[var(--surface-2)] mb-3">
        <button
          onClick={() => setShowName((v) => !v)}
          className="w-full flex items-center justify-between px-3 py-3 md:px-4 md:py-3.5 text-left hover:bg-[var(--surface-1)] transition-colors"
        >
          <span className="flex items-center gap-2 md:gap-3">
            <span className="w-7 h-7 md:w-8 md:h-8 rounded-[8px] bg-[var(--bg-accent)] flex items-center justify-center flex-shrink-0">
              <User size={13} className="text-[var(--text-accent)] md:hidden" />
              <User size={15} className="text-[var(--text-accent)] hidden md:block" />
            </span>
            <span>
              <p className="text-[12px] md:text-[14px] font-medium text-[var(--text-primary)]">Display name</p>
              <p className="text-[10px] md:text-[12px] text-[var(--text-muted)]">{name || "Tap to update"}</p>
            </span>
          </span>
          <ChevronRight size={13} className={`text-[var(--text-muted)] transition-transform duration-300 ${showName ? "rotate-90" : ""}`} />
        </button>

        <div className={`grid transition-all duration-300 ${showName ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
          <div className="overflow-hidden">
            <div className="border-t border-[var(--border)] px-3 pb-3 pt-3 md:px-4 md:pb-4 md:pt-3.5 space-y-2 md:space-y-3">
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                label="Display name"
                className="text-[12px] md:text-[13px]"
              />
              <Button size="sm" variant="secondary" loading={nameSaving} onClick={handleSaveName}>
                {nameSaved ? "Saved!" : "Save name"}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Password */}
      <div className="border border-[var(--border)] rounded-[12px] overflow-hidden bg-[var(--surface-2)]">
        <button
          onClick={() => setShowPwBlock((v) => !v)}
          className="w-full flex items-center justify-between px-3 py-3 md:px-4 md:py-3.5 text-left hover:bg-[var(--surface-1)] transition-colors"
        >
          <span className="flex items-center gap-2 md:gap-3">
            <span className="w-7 h-7 md:w-8 md:h-8 rounded-[8px] bg-[var(--bg-warning)] flex items-center justify-center flex-shrink-0">
              <Shield size={13} className="text-[var(--text-warning)] md:hidden" />
              <Shield size={15} className="text-[var(--text-warning)] hidden md:block" />
            </span>
            <span>
              <p className="text-[12px] md:text-[14px] font-medium text-[var(--text-primary)]">Password</p>
              <p className="text-[10px] md:text-[12px] text-[var(--text-muted)]">
                {showPwBlock ? "Enter new password below" : "Tap to change"}
              </p>
            </span>
          </span>
          <ChevronRight size={13} className={`text-[var(--text-muted)] transition-transform duration-300 ${showPwBlock ? "rotate-90" : ""}`} />
        </button>

        <div className={`grid transition-all duration-300 ${showPwBlock ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
          <div className="overflow-hidden">
            <div className="border-t border-[var(--border)] px-3 pb-3 pt-3 md:px-4 md:pb-4 md:pt-3.5 space-y-2 md:space-y-3">
              <Input
                label="Current password"
                type="password"
                placeholder="••••••••"
                value={currentPw}
                onChange={(e) => setCurrentPw(e.target.value)}
                className="text-[12px] md:text-[13px]"
              />
              <div className="relative">
                <Input
                  label="New password"
                  type={showPw ? "text" : "password"}
                  placeholder="••••••••"
                  value={newPw}
                  onChange={(e) => setNewPw(e.target.value)}
                  className="text-[12px] md:text-[13px]"
                />
                <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-9 text-[var(--text-muted)]">
                  {showPw ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
                <Input
                  label="Confirm password"
                  type="password"
                  placeholder="••••••••"
                  value={confirmPw}
                  onChange={(e) => setConfirmPw(e.target.value)}
                  error={pwError ?? undefined}
                  className="text-[12px] md:text-[13px]"
                />
              <Button size="sm" variant="secondary" loading={pwSaving} onClick={handleUpdatePassword}>
                {pwSaved ? "Password updated!" : "Update password"}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* 2FA */}
      <div className="pb-5 border-b border-[var(--border)]">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h4 className="text-[13px] font-semibold text-[var(--text-primary)]">Two-Factor Authentication</h4>
            <p className="text-[11px] text-[var(--text-muted)]">Authenticator app (TOTP)</p>
          </div>
          <Badge variant={twoFAEnabled ? "success" : "default"} dot>
            {twoFAEnabled ? "Enabled" : "Disabled"}
          </Badge>
        </div>

        {!twoFAEnabled && !showSetup && (
          <Button size="sm" variant="secondary" icon={<QrCode size={13} />} loading={twoFALoading} onClick={handleSetup2FA}>
            Set up 2FA
          </Button>
        )}

        {showSetup && twoFASetup && (
          <div className="space-y-3 p-4 bg-[var(--surface-2)] border border-[var(--border)] rounded-[var(--radius-sm)]">
            <p className="text-[12px] text-[var(--text-muted)]">
              Scan this QR code with your authenticator app (Google Authenticator, Authy, etc.)
            </p>
            {/* QR code rendered via data URI — use the URI on client */}
            <div className="p-3 bg-white rounded-[8px] w-fit">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?data=${encodeURIComponent(twoFASetup.uri)}&size=140x140`}
                alt="2FA QR Code"
                width={140}
                height={140}
                className="rounded"
              />
            </div>
            <p className="text-[11px] text-[var(--text-muted)]">
              Or enter manually: <code className="font-mono text-[var(--accent)] text-[11px]">{twoFASetup.secret}</code>
            </p>
            <Input
              label="Enter 6-digit code from app"
              placeholder="000000"
              maxLength={6}
              value={twoFACode}
              onChange={(e) => setTwoFACode(e.target.value.replace(/\D/g, ""))}
              error={twoFAError ?? undefined}
            />
            <div className="flex gap-2">
              <Button size="sm" loading={twoFALoading} onClick={handleEnable2FA} disabled={twoFACode.length !== 6}>Verify & Enable</Button>
              <Button size="sm" variant="ghost" onClick={() => { setShowSetup(false); setTwoFASetup(null); setTwoFACode(""); }}>Cancel</Button>
            </div>
          </div>
        )}

        {twoFAEnabled && !showDisable && (
          <Button size="sm" variant="danger" onClick={() => setShowDisable(true)}>Disable 2FA</Button>
        )}

        {showDisable && (
          <div className="space-y-3 p-4 bg-[var(--surface-2)] border border-[var(--border)] rounded-[var(--radius-sm)]">
            <p className="text-[12px] text-[var(--text-muted)]">Enter a code from your authenticator app to disable 2FA.</p>
            <Input placeholder="000000" maxLength={6} value={disableCode} onChange={(e) => setDisableCode(e.target.value.replace(/\D/g, ""))} error={twoFAError ?? undefined} />
            <div className="flex gap-2">
              <Button size="sm" variant="danger" loading={twoFALoading} onClick={handleDisable2FA} disabled={disableCode.length !== 6}>Disable</Button>
              <Button size="sm" variant="ghost" onClick={() => { setShowDisable(false); setDisableCode(""); }}>Cancel</Button>
            </div>
          </div>
        )}
      </div>

      {/* Active Sessions */}
      <div className="pb-5 border-b border-[var(--border)]">
        <h4 className="text-[13px] font-semibold text-[var(--text-secondary)] mb-3">Active Sessions</h4>
        <div className="space-y-2">
          {sessions.length === 0 ? (
            <p className="text-[12px] text-[var(--text-muted)]">No session data available.</p>
          ) : (
            sessions.map((s, i) => (
              <div key={i} className="flex items-center gap-3 p-2.5 bg-[var(--surface-2)] rounded-[var(--radius-sm)] border border-[var(--border)]">
                {s.device === "Mobile" ? <Smartphone size={14} className="text-[var(--text-muted)] flex-shrink-0" /> : <Monitor size={14} className="text-[var(--text-muted)] flex-shrink-0" />}
                <div className="flex-1 min-w-0">
                  <p className="text-[12px] font-medium text-[var(--text-primary)]">{s.browser ?? "Browser"} · {s.device ?? "Device"}</p>
                  <p className="text-[11px] text-[var(--text-muted)]">{s.country ?? "Unknown"} · {formatRelative(s.created_at)}</p>
                </div>
                {s.is_current && <Badge variant="success" dot>Current</Badge>}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Login History */}
      <div className="pb-5 border-b border-[var(--border)]">
        <h4 className="text-[13px] font-semibold text-[var(--text-secondary)] mb-3">Login History</h4>
        {historyLoading ? (
          <div className="space-y-2">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-10 rounded-[var(--radius-sm)]" />)}</div>
        ) : loginHistory.length === 0 ? (
          <p className="text-[12px] text-[var(--text-muted)]">No login history available.</p>
        ) : (
          <div className="space-y-2">
            {loginHistory.map((entry, i) => (
              <div key={i} className="flex items-center gap-3 p-2.5 bg-[var(--surface-2)] rounded-[var(--radius-sm)] border border-[var(--border)]">
                <Clock size={13} className={cn("flex-shrink-0", entry.success ? "text-[var(--green)]" : "text-[var(--orange)]")} />
                <div className="flex-1 min-w-0">
                  <p className="text-[12px] font-medium text-[var(--text-primary)]">
                    {entry.ip_address ?? "Unknown IP"} · {entry.city ?? ""} {entry.country ?? ""}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">{entry.browser} · {formatRelative(entry.created_at)}</p>
                </div>
                <Badge variant={entry.success ? "success" : "danger"}>{entry.success ? "Success" : "Failed"}</Badge>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Danger Zone */}
      <div className="space-y-3">
        <h4 className="text-[13px] font-semibold text-[var(--text-secondary)]">Danger Zone</h4>
        <Button variant="danger" icon={<LogOut size={14} />} fullWidth onClick={handleRevokeAll}>Sign out of all devices</Button>
        <Button variant="danger" icon={<Trash2 size={14} />} fullWidth onClick={() => setShowDeleteModal(true)}>Delete account permanently</Button>
      </div>

      <DeleteAccountModal
        open={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
      />
    </div>
  );
}

function SettingsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const tabParam = searchParams.get("tab");
  const validTab = tabParam && SECTIONS.some((s) => s.id === tabParam) ? tabParam : "profile";
  const [activeSection, setActiveSection] = useState(validTab);

  useEffect(() => {
    setActiveSection(validTab);
  }, [validTab]);

  const navigateTo = (sectionId: string) => {
    setActiveSection(sectionId);
    router.replace(`?tab=${sectionId}`, { scroll: false });
  };

  const plan = useAppStore((s) => s.plan);
  const showTeamSection = plan === "agency";

  const sectionComponents: Record<string, React.ReactNode> = {
    profile: <ProfileSection />,
    notifications: <NotificationsSection />,
    billing: <BillingSection />,
    instagram: <InstagramSection />,
    language: <LanguageSection />,
    security: <SecuritySection />,
    support: <SupportSection />
  };

  const sectionsToShow = showTeamSection
    ? [...SECTIONS.slice(0, 4), { id: "team", label: "Team", icon: Users }, ...SECTIONS.slice(4)]
    : SECTIONS;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
      {/* Nav */}
      <Card className="lg:col-span-1 h-fit">
        <nav className="space-y-0.5">
          {sectionsToShow.map((section) => {
            const Icon = section.icon;
            const isActive = activeSection === section.id;
            return (
              <button
                key={section.id}
                onClick={() => navigateTo(section.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-[var(--radius-sm)] text-[13px] font-medium transition-all ${
                  isActive
                    ? "bg-[var(--accent-dim)] text-[var(--accent-hover)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--surface-2)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Icon size={15} className={isActive ? "text-[var(--accent)]" : "text-current"} />
                <span className="flex-1 text-left">{section.label}</span>
                <ChevronRight size={13} className={`opacity-40 ${isActive ? "opacity-80" : ""}`} />
              </button>
            );
          })}
        </nav>
      </Card>

      {/* Content */}
      <div className="lg:col-span-3">
        <Card>
          <CardHeader>
            <CardTitle>{sectionsToShow.find((s) => s.id === activeSection)?.label ?? "Profile"}</CardTitle>
          </CardHeader>
          <div className="animate-fade-in" key={activeSection}>
            {activeSection === "team" ? <TeamSection /> : sectionComponents[activeSection]}
          </div>
        </Card>
      </div>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <DashboardLayout title="Settings" subtitle="Account, billing, and preferences">
      <Suspense fallback={null}>
        <SettingsContent />
      </Suspense>
    </DashboardLayout>
  );
}