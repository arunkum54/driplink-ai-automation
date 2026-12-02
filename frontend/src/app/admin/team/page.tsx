"use client";
import React, { useState, useEffect, useCallback } from "react";
import {
  UserPlus, RefreshCw, Shield, ShieldOff, Trash2,
  Eye, EyeOff, ChevronDown, User, Crown, Headphones,
  DollarSign, Check, X, AlertTriangle,
} from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn, formatDate, formatRelative } from "@/lib/utils";
import { api } from "@/lib/api";

// ── Types ─────────────────────────────────────────────────────────────────────

type AdminRole = "super_admin" | "support_admin" | "finance_admin";

interface AdminMember {
  id: string;
  email: string;
  display_name: string;
  role: AdminRole;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
}

// ── Role config ───────────────────────────────────────────────────────────────

const ROLE_META: Record<AdminRole, { label: string; badge: string; Icon: React.ElementType; desc: string }> = {
  super_admin:   { label: "Super Admin",    badge: "success",  Icon: Crown,      desc: "Full access to all admin features" },
  support_admin: { label: "Support Admin",  badge: "info",     Icon: Headphones, desc: "Can view users, handle support tickets" },
  finance_admin: { label: "Finance Admin",  badge: "warning",  Icon: DollarSign, desc: "Access to finance & billing data only" },
};

const ROLES: AdminRole[] = ["super_admin", "support_admin", "finance_admin"];

// ── Sub-components ────────────────────────────────────────────────────────────

function RoleBadge({ role }: { role: AdminRole }) {
  const meta = ROLE_META[role];
  const Icon = meta.Icon;
  return (
    <Badge variant={meta.badge as any}>
      <Icon size={10} className="inline mr-1" />
      {meta.label}
    </Badge>
  );
}

function StatusDot({ active }: { active: boolean }) {
  return (
    <span className={cn(
      "inline-flex items-center gap-1.5 text-[11px] font-medium",
      active ? "text-[var(--green)]" : "text-[var(--text-muted)]"
    )}>
      <span className={cn("w-1.5 h-1.5 rounded-full", active ? "bg-[var(--green)]" : "bg-[var(--text-muted)]")} />
      {active ? "Active" : "Deactivated"}
    </span>
  );
}

function RoleDropdown({ member, actionLoading, onChangeRole }: {
  member: AdminMember;
  actionLoading: string | null;
  onChangeRole: (m: AdminMember, r: AdminRole) => void;
}) {
  const [open, setOpen] = useState(false);
  const closeTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleMouseEnter = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setOpen(true);
  };

  const handleMouseLeave = () => {
    closeTimer.current = setTimeout(() => setOpen(false), 300);
  };

  return (
    <div
      className="relative inline-block"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <button className="flex items-center gap-1">
        <RoleBadge role={member.role} />
        <ChevronDown size={10} className={cn(
          "transition-transform duration-200 text-[var(--text-muted)]",
          open && "rotate-180"
        )} />
      </button>

      {open && (
        <div className="absolute left-0 top-full mt-1 z-20 w-48 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius-sm)] shadow-lg">
          {ROLES.map((r) => (
            <button
              key={r}
              onClick={() => {
                if (member.role !== r) onChangeRole(member, r);
                setOpen(false);
              }}
              disabled={member.role === r || actionLoading === member.id + "-role"}
              className={cn(
                "w-full text-left px-3 py-2 text-[12px] flex items-center gap-2 transition-colors first:rounded-t-[var(--radius-sm)] last:rounded-b-[var(--radius-sm)]",
                member.role === r
                  ? "text-[var(--accent)] bg-[var(--accent-dim)] font-medium"
                  : "text-[var(--text-secondary)] hover:bg-[var(--surface-2)]"
              )}
            >
              {React.createElement(ROLE_META[r].Icon, { size: 11 })}
              {ROLE_META[r].label}
              {member.role === r && <Check size={10} className="ml-auto" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Invite Modal ──────────────────────────────────────────────────────────────

function InviteModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: () => void;
}) {
  const [form, setForm] = useState({ email: "", display_name: "", password: "", role: "support_admin" as AdminRole });
  const [showPw, setShowPw] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!form.email || !form.display_name || !form.password) {
      setError("All fields are required.");
      return;
    }
    if (form.password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setSaving(true);
    setError(null);
    const { error: apiErr } = await api.admin.createAdminUser(form);
    setSaving(false);
    if (apiErr) { setError(apiErr); return; }
    onCreated();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-full max-w-md bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)] p-6 z-10 mx-4">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-[16px] font-bold text-[var(--text-primary)]">Add Team Member</h2>
            <p className="text-[12px] text-[var(--text-muted)] mt-0.5">Create a new admin account</p>
          </div>
          <button onClick={onClose} className="text-[var(--text-muted)] hover:text-[var(--text-primary)] p-1">
            <X size={16} />
          </button>
        </div>

        <div className="space-y-4">
          {/* Display name */}
          <div>
            <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1.5">Full Name</label>
            <Input
              placeholder="e.g. Sarah Connor"
              value={form.display_name}
              onChange={(e) => setForm({ ...form, display_name: e.target.value })}
            />
          </div>

          {/* Email */}
          <div>
            <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1.5">Email</label>
            <Input
              type="email"
              placeholder="admin@yourcompany.com"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>

          {/* Password */}
          <div>
            <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1.5">Temporary Password</label>
            <div className="relative">
              <Input
                type={showPw ? "text" : "password"}
                placeholder="Min. 8 characters"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
              <button
                type="button"
                onClick={() => setShowPw(!showPw)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                {showPw ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
          </div>

          {/* Role */}
          <div>
            <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1.5">Role</label>
            <div className="space-y-2">
              {ROLES.map((r) => {
                const meta = ROLE_META[r];
                const Icon = meta.Icon;
                const selected = form.role === r;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setForm({ ...form, role: r })}
                    className={cn(
                      "w-full flex items-center gap-3 p-3 rounded-[var(--radius-sm)] border text-left transition-all",
                      selected
                        ? "border-[var(--accent)] bg-[var(--accent-dim)]"
                        : "border-[var(--border)] bg-[var(--surface-2)] hover:border-[var(--border-hover)]"
                    )}
                  >
                    <Icon size={14} className={selected ? "text-[var(--accent)]" : "text-[var(--text-muted)]"} />
                    <div className="flex-1 min-w-0">
                      <p className={cn("text-[13px] font-medium", selected ? "text-[var(--accent-hover)]" : "text-[var(--text-primary)]")}>
                        {meta.label}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">{meta.desc}</p>
                    </div>
                    {selected && <Check size={13} className="text-[var(--accent)] flex-shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 p-3 bg-[var(--orange-dim)] border border-[var(--orange)]30 rounded-[var(--radius-sm)] text-[12px] text-[var(--orange)]">
              <AlertTriangle size={13} />
              {error}
            </div>
          )}
        </div>

        <div className="flex gap-2 mt-5">
          <Button variant="secondary" fullWidth onClick={onClose}>Cancel</Button>
          <Button variant="primary" fullWidth onClick={handleSubmit} loading={saving} icon={<UserPlus size={13} />}>
            Create Admin
          </Button>
        </div>
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function AdminTeamPage() {
  const [members, setMembers] = useState<AdminMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [showInvite, setShowInvite] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);

  const showToast = (msg: string, type: "success" | "error" = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await api.admin.adminTeam();
    if (Array.isArray(data)) setMembers(data);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleToggleActive = async (member: AdminMember) => {
    setActionLoading(member.id);
    const { error } = await api.admin.updateAdminUser(member.id, { is_active: !member.is_active });
    setActionLoading(null);
    if (error) { showToast(error, "error"); return; }
    showToast(`${member.display_name} ${member.is_active ? "deactivated" : "reactivated"}.`);
    await load();
  };

  const handleChangeRole = async (member: AdminMember, role: AdminRole) => {
    setActionLoading(member.id + "-role");
    const { error } = await api.admin.updateAdminUser(member.id, { role });
    setActionLoading(null);
    if (error) { showToast(error, "error"); return; }
    showToast(`Role updated to ${ROLE_META[role].label}.`);
    await load();
  };

  const handleDelete = async (member: AdminMember) => {
    if (!confirm(`Permanently delete ${member.display_name}? This cannot be undone.`)) return;
    setActionLoading(member.id + "-del");
    const { error } = await api.admin.deleteAdminUser(member.id);
    setActionLoading(null);
    if (error) { showToast(error, "error"); return; }
    showToast(`${member.display_name} removed.`);
    await load();
  };

  const activeCount = members.filter((m) => m.is_active).length;

  return (
    <AdminLayout
      title="Admin Team"
      subtitle={`${activeCount} active member${activeCount !== 1 ? "s" : ""} · ${members.length} total`}
    >
      {/* Toast */}
      {toast && (
        <div className={cn(
          "fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-3 rounded-[var(--radius)] text-[13px] font-medium shadow-lg border",
          toast.type === "success"
            ? "bg-[var(--green-dim)] border-[var(--green)]30 text-[var(--green)]"
            : "bg-[var(--orange-dim)] border-[var(--orange)]30 text-[var(--orange)]"
        )}>
          {toast.type === "success" ? <Check size={14} /> : <AlertTriangle size={14} />}
          {toast.msg}
        </div>
      )}

      {/* Header row */}
      <div className="flex items-center justify-between mb-5">
        <div className="flex gap-2">
          {/* Role summary pills */}
          {ROLES.map((r) => {
            const count = members.filter((m) => m.role === r && m.is_active).length;
            const meta = ROLE_META[r];
            if (count === 0) return null;
            return (
              <span
                key={r}
                className="px-2.5 py-1 bg-[var(--surface-2)] border border-[var(--border)] rounded-full text-[11px] font-medium text-[var(--text-secondary)]"
              >
                {count} {meta.label}
              </span>
            );
          })}
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" icon={<RefreshCw size={13} />} onClick={load} size="sm">Refresh</Button>
          <Button variant="primary" icon={<UserPlus size={13} />} onClick={() => setShowInvite(true)} size="sm">
            Add Member
          </Button>
        </div>
      </div>

      {/* Role permission legend */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
        {ROLES.map((r) => {
          const meta = ROLE_META[r];
          const Icon = meta.Icon;
          return (
            <div key={r} className="flex items-start gap-2.5 p-3 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius-sm)]">
              <div className="w-7 h-7 rounded-lg bg-[var(--surface-2)] flex items-center justify-center flex-shrink-0">
                <Icon size={13} className="text-[var(--text-muted)]" />
              </div>
              <div>
                <p className="text-[12px] font-semibold text-[var(--text-primary)]">{meta.label}</p>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{meta.desc}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Table */}
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[650px]">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--surface-2)]">
                {["Member", "Role", "Status", "Last Login", "Joined", "Actions"].map((h) => (
                  <th key={h} className="text-left px-4 py-3 text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wide">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                [...Array(4)].map((_, i) => (
                  <tr key={i} className="border-b border-[var(--border-subtle)]">
                    {[...Array(6)].map((_, j) => (
                      <td key={j} className="px-4 py-3"><Skeleton className="h-5 rounded" /></td>
                    ))}
                  </tr>
                ))
              ) : members.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center">
                    <User size={28} className="text-[var(--text-muted)] mx-auto mb-2 opacity-40" />
                    <p className="text-[13px] text-[var(--text-muted)]">No admin team members yet.</p>
                    <button
                      onClick={() => setShowInvite(true)}
                      className="mt-2 text-[12px] text-[var(--accent)] hover:text-[var(--accent-hover)] font-medium"
                    >
                      Add your first member →
                    </button>
                  </td>
                </tr>
              ) : (
                members.map((m) => (
                  <tr
                    key={m.id}
                    className={cn(
                      "border-b border-[var(--border-subtle)] transition-colors",
                      !m.is_active ? "opacity-50" : "hover:bg-[var(--surface-2)]"
                    )}
                  >
                    {/* Member */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-[var(--accent-dim)] flex items-center justify-center text-[12px] font-bold text-[var(--accent)] flex-shrink-0">
                          {m.display_name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="text-[13px] font-medium text-[var(--text-primary)]">{m.display_name}</p>
                          <p className="text-[11px] text-[var(--text-muted)]">{m.email}</p>
                        </div>
                      </div>
                    </td>
                    
                    {/* Role — inline dropdown */}
                    <td className="px-4 py-3">
                    <RoleDropdown
                        member={m}
                        actionLoading={actionLoading}
                        onChangeRole={handleChangeRole}
                    />
                    </td>

                    {/* Status */}
                    <td className="px-4 py-3">
                      <StatusDot active={m.is_active} />
                    </td>

                    {/* Last Login */}
                    <td className="px-4 py-3 text-[12px] text-[var(--text-muted)]">
                      {m.last_login_at ? formatRelative(m.last_login_at) : "Never"}
                    </td>

                    {/* Joined */}
                    <td className="px-4 py-3 text-[12px] text-[var(--text-muted)]">
                      {formatDate(m.created_at)}
                    </td>

                    {/* Actions */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        {/* Toggle active */}
                        <button
                          onClick={() => handleToggleActive(m)}
                          disabled={actionLoading === m.id}
                          title={m.is_active ? "Deactivate" : "Reactivate"}
                          className={cn(
                            "p-1.5 rounded-[6px] transition-colors",
                            m.is_active
                              ? "text-[var(--text-muted)] hover:bg-[var(--orange-dim)] hover:text-[var(--orange)]"
                              : "text-[var(--text-muted)] hover:bg-[var(--green-dim)] hover:text-[var(--green)]"
                          )}
                        >
                          {m.is_active ? <ShieldOff size={13} /> : <Shield size={13} />}
                        </button>

                        {/* Delete */}
                        <button
                          onClick={() => handleDelete(m)}
                          disabled={actionLoading === m.id + "-del"}
                          title="Delete permanently"
                          className="p-1.5 rounded-[6px] text-[var(--text-muted)] hover:bg-[var(--orange-dim)] hover:text-[var(--orange)] transition-colors"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Footer count */}
        {!loading && members.length > 0 && (
          <div className="px-4 py-3 border-t border-[var(--border)] text-[12px] text-[var(--text-muted)]">
            {activeCount} active · {members.length - activeCount} deactivated · {members.length} total
          </div>
        )}
      </div>

      {/* Invite modal */}
      {showInvite && (
        <InviteModal
          onClose={() => setShowInvite(false)}
          onCreated={load}
        />
      )}
    </AdminLayout>
  );
}