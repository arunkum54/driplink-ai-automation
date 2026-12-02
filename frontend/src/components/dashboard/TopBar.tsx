"use client";
import React from "react";
import { Menu, Bell, Search } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { useAuthStore } from "@/lib/auth-store";
import { Avatar } from "@/components/ui/Avatar";
import { PlanSwitcher } from "@/components/dashboard/PlanSwitcher";
import { mockPlans } from "@/lib/mock-data";

interface TopBarProps {
  title: string;
  subtitle?: string;
}

export function TopBar({ title, subtitle }: TopBarProps) {
  const { toggleSidebar, user, plan } = useAppStore();
  const { profile } = useAuthStore();
  const currentPlan = mockPlans.find((p) => p.id === plan)!;
  const displayName = profile?.display_name || user.name;

  return (
    <header className="h-16 flex items-center justify-between px-4 lg:px-6 border-b border-[var(--border)] bg-[var(--surface)] sticky top-0 z-20">
      {/* Left */}
      <div className="flex items-center gap-3">
        <button
          onClick={toggleSidebar}
          className="lg:hidden w-9 h-9 flex items-center justify-center rounded-[var(--radius-sm)] hover:bg-[var(--surface-2)] text-[var(--text-secondary)] transition-colors"
          aria-label="Open menu"
        >
          <Menu size={20} />
        </button>
        <div>
          <h1 className="text-[16px] font-semibold text-[var(--text-primary)] leading-tight">{title}</h1>
          {subtitle && (
            <p className="text-[12px] text-[var(--text-muted)] hidden sm:block">{subtitle}</p>
          )}
        </div>
      </div>

      {/* Right */}
      <div className="flex items-center gap-2">
        <PlanSwitcher compact />
        <button className="hidden sm:flex w-9 h-9 items-center justify-center rounded-[var(--radius-sm)] hover:bg-[var(--surface-2)] text-[var(--text-secondary)] transition-colors">
          <Search size={18} />
        </button>
        <button className="relative w-9 h-9 flex items-center justify-center rounded-[var(--radius-sm)] hover:bg-[var(--surface-2)] text-[var(--text-secondary)] transition-colors">
          <Bell size={18} />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[var(--accent)] border-2 border-[var(--surface)]" />
        </button>
        <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-[var(--border)]">
          <Avatar name={displayName} size="sm" />
          <div className="hidden md:block">
            <p className="text-[13px] font-medium text-[var(--text-primary)] leading-tight">{displayName}</p>
            <p className="text-[10px] text-[var(--text-muted)] leading-tight">{currentPlan.name}</p>
          </div>
        </div>
      </div>
    </header>
  );
}
