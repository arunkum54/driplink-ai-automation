"use client";
import React from "react";
import { Check, ChevronDown, Sparkles } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { mockPlans } from "@/lib/mock-data";
import { cn } from "@/lib/utils";
import type { Plan } from "@/types";

/**
 * Demo-only plan switcher. Lets you preview the dashboard exactly as it
 * would appear for any subscription tier — every locked/unlocked state
 * updates live. In a real product this would come from the user's actual
 * subscription record instead of being user-selectable.
 */
export function PlanSwitcher({ compact = false }: { compact?: boolean }) {
  const { plan, setPlan, planSwitcherOpen, setPlanSwitcherOpen } = useAppStore();
  const current = mockPlans.find((p) => p.id === plan)!;

  return (
    <div className="relative">
      <button
        onClick={() => setPlanSwitcherOpen(!planSwitcherOpen)}
        className={cn(
          "flex items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-2)] hover:bg-[var(--surface-3)] transition-colors",
          compact ? "px-2.5 py-1.5 text-[12px]" : "px-3 py-2 text-[13px]"
        )}
      >
        <Sparkles size={compact ? 12 : 14} className="text-[var(--accent)] flex-shrink-0" />
        <span className="font-medium text-[var(--text-primary)]">{current.name}</span>
        <ChevronDown size={compact ? 12 : 14} className={cn("text-[var(--text-muted)] transition-transform flex-shrink-0", planSwitcherOpen && "rotate-180")} />
      </button>

      {planSwitcherOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setPlanSwitcherOpen(false)} />
          <div className="absolute top-full right-0 mt-2 w-72 bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)] shadow-2xl z-50 p-2 animate-fade-in">
            <p className="text-[11px] font-medium text-[var(--text-muted)] uppercase tracking-wider px-2 py-1.5">
              Preview as plan (demo)
            </p>
            <div className="space-y-0.5">
              {mockPlans.map((p) => (
                <button
                  key={p.id}
                  onClick={() => {
                    setPlan(p.id as Plan);
                    setPlanSwitcherOpen(false);
                  }}
                  className={cn(
                    "w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-[var(--radius-sm)] text-left transition-colors",
                    plan === p.id ? "bg-[var(--accent-dim)]" : "hover:bg-[var(--surface-2)]"
                  )}
                >
                  <div className="min-w-0">
                    <p className={cn("text-[13px] font-medium truncate", plan === p.id ? "text-[var(--accent-hover)]" : "text-[var(--text-primary)]")}>
                      {p.name}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {p.price === 0 ? "Free forever" : `₹${p.price}/month`}
                    </p>
                  </div>
                  {plan === p.id && <Check size={15} className="text-[var(--accent)] flex-shrink-0" />}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
