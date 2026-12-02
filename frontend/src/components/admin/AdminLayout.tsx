"use client";
import React, { useState, useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import {
  Users, Tag, GitBranch, DollarSign,
  Activity, Shield, Database, Cpu, MessageSquare,
   LogOut, Menu, X, Sparkles,
  AlertTriangle,  Settings2,  Workflow,  Radio, Brain
} from "lucide-react";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api";

const NAV_ITEMS = [
  { href: "/admin/dashboard",  label: "Overview",         icon: Activity,       group: "Operations" },
  { href: "/admin/live-ops",   label: "Live Ops",         icon: Radio,          group: "Operations" },
  { href: "/admin/users",      label: "Customers",        icon: Users,          group: "Operations" },
  { href: "/admin/finance",    label: "Finance",          icon: DollarSign,     group: "Operations" },
  { href: "/admin/support",    label: "Support",          icon: MessageSquare,  group: "Operations" },
  { href: "/admin/dripiq",     label: "DripIQ",           icon: Brain,          group: "Operations" },
  { href: "/admin/coupons",    label: "Coupons",          icon: Tag,            group: "Marketing" },
  { href: "/admin/referrals",  label: "Referrals",        icon: GitBranch,      group: "Marketing" },
  { href: "/admin/team",       label: "Team",             icon: Users,          group: "Platform" },
  { href: "/admin/ai",         label: "AI & Prompts",     icon: Cpu,            group: "Platform" },
  { href: "/admin/security",   label: "Security",         icon: Shield,         group: "Platform" },
  { href: "/admin/infra",      label: "Infrastructure",   icon: Database,       group: "Platform" },
  { href: "/admin/config",      label: "Configure",   icon: Settings2,       group: "Platform" },
  { href: "/admin/automation-rules", label: "Automation rules",   icon: Workflow,       group: "Platform" },
];


interface AdminLayoutProps {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
}

export function AdminLayout({ children, title, subtitle }: AdminLayoutProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [adminName, setAdminName] = useState("Founder");
  const [adminRole, setAdminRole] = useState("support_admin");
  const [alertCount, setAlertCount] = useState(0);

  useEffect(() => {
      const name = localStorage.getItem("driplink_admin_name");
      const role = localStorage.getItem("driplink_admin_role");
      if (name) setAdminName(name);
      if (role) setAdminRole(role);
      // Fetch alert count — proxy reads token from HttpOnly cookie automatically
      api.admin.alerts()
        .then(({ data }) => { if (data?.counts?.total) setAlertCount(data.counts.total); })
        .catch(() => {});
    }, [router]);

    const handleLogout = async () => {
      try {
        await api.admin.logout();
      } catch {}
      localStorage.removeItem("driplink_admin_name");
      localStorage.removeItem("driplink_admin_role");
      router.replace("/admin/login");
    };

  const groups = [...new Set(NAV_ITEMS.map((n) => n.group))];

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="flex items-center gap-2.5 px-5 py-4 border-b border-[var(--border)]">
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[var(--accent)] to-[var(--pink)] flex items-center justify-center flex-shrink-0">
          <Sparkles size={15} className="text-white" />
        </div>
        <div>
          <p className="text-[13px] font-bold text-[var(--text-primary)]">DripLink Admin</p>
          <p className="text-[10px] text-[var(--text-muted)]">Founder Dashboard</p>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-3 px-3 space-y-4">
        {groups.map((group) => (
          <div key={group}>
            <p className="text-[10px] font-semibold text-[var(--text-muted)] uppercase tracking-widest mb-1.5 px-2">
              {group}
            </p>
            <div className="space-y-0.5">
              {NAV_ITEMS.filter((n) => n.group === group).map((item) => {
                const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
                const Icon = item.icon;
                return (
                  <button
                    key={item.href}
                    onClick={() => { router.push(item.href); setMobileOpen(false); }}
                    className={cn(
                      "w-full flex items-center gap-2.5 px-3 py-2.5 rounded-[10px] text-[13px] font-medium transition-all",
                      isActive
                        ? "bg-[var(--accent-dim)] text-[var(--accent-hover)] border border-[var(--accent)]30"
                        : "text-[var(--text-secondary)] hover:bg-[var(--surface-2)] hover:text-[var(--text-primary)]"
                    )}
                  >
                    <Icon size={15} className="flex-shrink-0" />
                    {item.label}
                    {item.href === "/admin/dashboard" && alertCount > 0 && (
                      <span className="ml-auto text-[10px] font-bold bg-[var(--orange)] text-white px-1.5 py-0.5 rounded-full">
                        {alertCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div className="border-t border-[var(--border)] p-3">
        <div className="flex items-center gap-2.5 px-2 py-2 mb-1">
          <div className="w-7 h-7 rounded-full bg-[var(--accent-dim)] flex items-center justify-center text-[11px] font-bold text-[var(--accent)]">
            {adminName.charAt(0).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[12px] font-semibold text-[var(--text-primary)] truncate">{adminName}</p>
            <p className="text-[10px] text-[var(--text-muted)]">
              {{ super_admin: "Super Admin", support_admin: "Support Admin", finance_admin: "Finance Admin" }[adminRole] ?? "Admin"}
            </p>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[10px] text-[12px] font-medium text-[var(--text-muted)] hover:bg-[var(--orange-dim)] hover:text-[var(--orange)] transition-all"
        >
          <LogOut size={14} />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[var(--background)] flex">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex flex-col w-56 border-r border-[var(--border)] bg-[var(--surface)] flex-shrink-0 fixed left-0 top-0 h-full z-30">
        <SidebarContent />
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-56 bg-[var(--surface)] border-r border-[var(--border)] h-full z-10 flex flex-col">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-3 p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface-2)] z-10"
            >
              <X size={16} />
            </button>
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main content */}
      <main className="flex-1 lg:ml-56 min-w-0">
        {/* Top bar */}
        <header className="sticky top-0 z-20 bg-[var(--surface)] border-b border-[var(--border)] px-4 lg:px-6 py-3 flex items-center gap-3">
          <button
            onClick={() => setMobileOpen(true)}
            className="lg:hidden p-2 rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface-2)]"
          >
            <Menu size={18} />
          </button>
          <div className="flex-1 min-w-0">
            <h1 className="text-[16px] font-bold text-[var(--text-primary)] truncate">{title}</h1>
            {subtitle && <p className="text-[12px] text-[var(--text-muted)] hidden sm:block truncate">{subtitle}</p>}
          </div>
          {alertCount > 0 && (
            <button
              onClick={() => router.push("/admin/dashboard")}
              className="flex items-center gap-1.5 px-2.5 py-1.5 bg-[var(--orange-dim)] border border-[var(--orange)]30 rounded-[8px] text-[11px] font-semibold text-[var(--orange)]"
            >
              <AlertTriangle size={12} />
              {alertCount} alert{alertCount !== 1 ? "s" : ""}
            </button>
          )}
        </header>

        {/* Page content */}
        <div className="p-4 lg:p-6 max-w-7xl mx-auto">
          {children}
        </div>
      </main>
    </div>
  );
}
