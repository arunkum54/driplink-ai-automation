"use client";
import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Zap, Users, Bot, Settings, Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/lib/store";
import { planHasFeature, type FeatureKey } from "@/lib/plans";

const bottomNavItems: { label: string; href: string; icon: typeof LayoutDashboard; feature?: FeatureKey }[] = [
  { label: "Home", href: "/dashboard", icon: LayoutDashboard },
  { label: "Automate", href: "/dashboard/automations", icon: Zap, feature: "automations" },
  { label: "Leads", href: "/dashboard/leads", icon: Users, feature: "leadCapture" },
  { label: "AI", href: "/dashboard/ai", icon: Bot, feature: "aiConcierge" },
  { label: "Settings", href: "/dashboard/settings", icon: Settings },
];

export function BottomNav() {
  const pathname = usePathname();
  const plan = useAppStore((s) => s.plan);

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-30 lg:hidden safe-bottom">
      <div className="glass border-t border-[var(--border)] px-2 py-2">
        <div className="flex items-center justify-around">
          {bottomNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            const isLocked = item.feature ? !planHasFeature(plan, item.feature) : false;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "relative flex flex-col items-center gap-1 px-3 py-1.5 rounded-[10px] transition-all duration-150 min-w-[52px]",
                  isActive
                    ? "text-[var(--accent)]"
                    : "text-[var(--text-muted)]"
                )}
              >
                <div className={cn(
                  "relative w-10 h-7 flex items-center justify-center rounded-full transition-all duration-150",
                  isActive && "bg-[var(--accent-dim)]"
                )}>
                  <Icon size={20} strokeWidth={isActive ? 2.5 : 1.75} />
                  {isLocked && (
                    <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[var(--surface-3)] border border-[var(--surface)] flex items-center justify-center">
                      <Lock size={8} className="text-[var(--text-muted)]" />
                    </span>
                  )}
                </div>
                <span className={cn(
                  "text-[10px] font-medium transition-colors",
                  isActive ? "text-[var(--accent)]" : "text-[var(--text-muted)]"
                )}>
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
