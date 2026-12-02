"use client";
import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, Zap, Link2, BarChart3, Users, Bot, FileText,  Gift, CreditCard, UsersRound,
  MessageSquare, Settings, ChevronRight, Sparkles, X, LogOut, Lock, ArrowUpRight,  Brain
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/lib/store";
import { useAuthStore } from "@/lib/auth-store";
import { useRouter } from "next/navigation";
import { Avatar } from "@/components/ui/Avatar";
import { mockPlans } from "@/lib/mock-data";
import { planHasFeature, type FeatureKey } from "@/lib/plans";

const navItems: { label: string; href: string; icon: typeof LayoutDashboard; feature?: FeatureKey }[] = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { label: "Automations", href: "/dashboard/automations", icon: Zap, feature: "automations" },
  { label: "Bio Page", href: "/dashboard/bio", icon: Link2, feature: "linkInBio" },
  { label: "Analytics", href: "/dashboard/analytics", icon: BarChart3, feature: "analytics" },
  { label: "Leads", href: "/dashboard/leads", icon: Users, feature: "leadCapture" },
  { label: "AI Concierge", href: "/dashboard/ai", icon: Bot, feature: "aiConcierge" },
  { label: "Reports", href: "/dashboard/reports", icon: FileText, feature: "brandReports" },
  { label: "Comments", href: "/dashboard/comments", icon: MessageSquare, feature: "commentManagement" },
  { label: "Referrals", href: "/dashboard/referrals", icon: Gift },
  { label: "Team", href: "/team/accept", icon: UsersRound },
  { label: "DripIQ", href: "/dashboard/drip-iq", icon: Brain },
  { label: "Settings", href: "/dashboard/settings", icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { sidebarOpen, setSidebarOpen, user: mockUserFallback, plan } = useAppStore();
  const { profile, signOut } = useAuthStore();
  const currentPlan = mockPlans.find((p) => p.id === plan)!;
  const isTopTier = plan === "agency";

  const displayName = profile?.display_name || mockUserFallback.name;
  const displayHandle = profile?.email || mockUserFallback.handle;

  const handleSignOut = async () => {
    await signOut();
    router.push("/login");
  };

  return (
    <>
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed top-0 left-0 h-full z-50 flex flex-col transition-transform duration-300 ease-in-out",
          "w-[var(--sidebar-width)] bg-[var(--surface)] border-r border-[var(--border)]",
          "lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
      >
        {/* Logo */}
        <div className="flex items-center justify-between px-5 h-16 border-b border-[var(--border)] flex-shrink-0">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[var(--accent)] to-[var(--pink)] flex items-center justify-center">
              <Sparkles size={16} className="text-white" />
            </div>
            <span className="text-[16px] font-bold tracking-tight text-[var(--text-primary)]">
              DripLink
            </span>
          </Link>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto py-4 px-3">
          <div className="space-y-0.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              const isLocked = item.feature ? !planHasFeature(plan, item.feature) : false;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setSidebarOpen(false)}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2.5 rounded-[var(--radius-sm)] text-[14px] font-medium transition-all duration-150 group",
                    isActive
                      ? "bg-[var(--accent-dim)] text-[var(--accent-hover)]"
                      : isLocked
                      ? "text-[var(--text-muted)] hover:bg-[var(--surface-2)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--surface-2)] hover:text-[var(--text-primary)]"
                  )}
                >
                  <Icon
                    size={17}
                    className={cn(
                      "flex-shrink-0 transition-colors",
                      isActive ? "text-[var(--accent)]" : "text-current"
                    )}
                  />
                  <span className="flex-1">{item.label}</span>
                  {isLocked && (
                    <Lock size={12} className="text-[var(--text-muted)] flex-shrink-0" />
                  )}
                  {isActive && !isLocked && (
                    <ChevronRight size={14} className="text-[var(--accent)] opacity-60" />
                  )}
                </Link>
              );
            })}
          </div>
        </nav>

        {/* Plan badge */}
        <div className="px-3 pb-3">
          <div className="bg-gradient-to-br from-[var(--accent-dim)] to-[var(--pink-dim)] border border-[var(--accent)]20 rounded-[var(--radius)] p-3.5">
            <div className="flex items-center gap-2 mb-2">
              <Sparkles size={14} className="text-[var(--accent)]" />
              <span className="text-[12px] font-semibold text-[var(--accent-hover)]">{currentPlan.name}</span>
            </div>
            <p className="text-[11px] text-[var(--text-muted)] leading-relaxed mb-2.5 line-clamp-2">
              {currentPlan.features.slice(0, 2).join(" · ")}
            </p>
            {!isTopTier && (
              <Link
                href="/dashboard/settings?tab=billing"
                className="flex items-center justify-center gap-1.5 text-[12px] font-medium text-[var(--accent-hover)] bg-[var(--surface)] hover:bg-[var(--surface-2)] rounded-[var(--radius-sm)] py-1.5 transition-colors"
              >
                Upgrade plan
                <ArrowUpRight size={13} />
              </Link>
            )}
          </div>
        </div>

        {/* User */}
        <div className="px-3 pb-4 border-t border-[var(--border)] pt-3">
          <button
            onClick={handleSignOut}
            className="w-full flex items-center gap-3 px-2 py-2 rounded-[var(--radius-sm)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer group text-left"
          >
            <Avatar name={displayName} size="sm" />
            <div className="flex-1 min-w-0">
              <p className="text-[13px] font-medium text-[var(--text-primary)] truncate">{displayName}</p>
              <p className="text-[11px] text-[var(--text-muted)] truncate">{displayHandle}</p>
            </div>
            <LogOut size={15}className="text-[var(--text-secondary)] opacity-80 group-hover:opacity-100" />
          </button>
        </div>
      </aside>
    </>
  );
}
