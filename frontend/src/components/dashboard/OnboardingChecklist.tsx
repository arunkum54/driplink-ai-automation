"use client";
import React, { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2, Circle, ChevronDown, ChevronUp, X,
  AtSign, Zap, Link2, Brain, Sparkles, ArrowRight
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/lib/auth-store";
import { useAppStore } from "@/lib/store";
import { planHasFeature } from "@/lib/plans";

interface ChecklistStep {
  id: string;
  label: string;
  description: string;
  href: string;
  cta: string;
  icon: React.ReactNode;
  done: boolean;
  locked?: boolean;   // grayed out — needs a higher plan
}

const STORAGE_KEY = "driplink_onboarding_dismissed";

export function OnboardingChecklist() {
  const { igAccounts, profile } = useAuthStore();
  const { plan } = useAppStore();

  // Load dismiss state from localStorage
  const [dismissed, setDismissed] = useState(() => {
    if (typeof window === "undefined") return false;
    return localStorage.getItem(STORAGE_KEY) === "1";
  });
  const [collapsed, setCollapsed] = useState(false);

  if (dismissed) return null;

  const igConnected = igAccounts.length > 0;
  const hasAutomation = plan !== "free" || false; // will be upgraded once they create one
  // We track automation creation via localStorage flag set on the automations page
  const automationCreated =
    typeof window !== "undefined" &&
    localStorage.getItem("driplink_first_automation") === "1";
  const bioSaved =
    typeof window !== "undefined" &&
    localStorage.getItem("driplink_bio_saved") === "1";
  const dripIQVisited =
    typeof window !== "undefined" &&
    localStorage.getItem("driplink_dripiq_visited") === "1";

  const steps: ChecklistStep[] = [
    {
      id: "connect_ig",
      label: "Connect your Instagram account",
      description: "Required to send AutoDMs, read comments, and track analytics.",
      href: "/dashboard",
      cta: "Connect now",
      icon: <AtSign size={15} />,
      done: igConnected,
    },
    {
      id: "first_automation",
      label: "Create your first AutoDM rule",
      description: "Pick a keyword trigger and a DM message. Takes 60 seconds.",
      href: "/dashboard/automations",
      cta: "Create rule",
      icon: <Zap size={15} />,
      done: automationCreated,
      locked: !planHasFeature(plan, "automations"),
    },
    {
      id: "bio_page",
      label: "Set up your Bio Page",
      description: "Add your links, lead form, and custom domain.",
      href: "/dashboard/bio",
      cta: "Build bio page",
      icon: <Link2 size={15} />,
      done: bioSaved,
      locked: !planHasFeature(plan, "linkInBio"),
    },
    {
      id: "drip_iq",
      label: "Try DripIQ lead qualification",
      description: "Let AI qualify your followers into hot / warm / cold leads automatically.",
      href: "/dashboard/drip-iq",
      cta: "Explore DripIQ",
      icon: <Brain size={15} />,
      done: dripIQVisited,
    },
  ];

  const completedCount = steps.filter((s) => s.done).length;
  const allDone = completedCount === steps.length;
  const progressPct = Math.round((completedCount / steps.length) * 100);

  const handleDismiss = () => {
    localStorage.setItem(STORAGE_KEY, "1");
    setDismissed(true);
  };

  return (
    <div className="mb-5 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--border)]">
        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[var(--accent)] to-[var(--pink)] flex items-center justify-center flex-shrink-0">
          <Sparkles size={15} className="text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <p className="text-[14px] font-semibold text-[var(--text-primary)]">
              {allDone ? "You're all set! 🎉" : "Get started with DripLink"}
            </p>
            <span className="text-[11px] font-medium text-[var(--text-muted)] bg-[var(--surface-2)] px-2 py-0.5 rounded-full">
              {completedCount}/{steps.length}
            </span>
          </div>
          {/* Progress bar */}
          <div className="mt-1.5 h-1.5 w-full bg-[var(--surface-2)] rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[var(--accent)] to-[var(--pink)] rounded-full transition-all duration-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          <button
            onClick={() => setCollapsed((v) => !v)}
            className="w-7 h-7 flex items-center justify-center rounded-[var(--radius-sm)] hover:bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
            aria-label={collapsed ? "Expand" : "Collapse"}
          >
            {collapsed ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
          </button>
          <button
            onClick={handleDismiss}
            className="w-7 h-7 flex items-center justify-center rounded-[var(--radius-sm)] hover:bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
            aria-label="Dismiss checklist"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      {/* Steps */}
      {!collapsed && (
        <div className="divide-y divide-[var(--border-subtle)]">
          {steps.map((step) => (
            <div
              key={step.id}
              className={cn(
                "flex items-center gap-3 px-4 py-3 transition-colors",
                step.done
                  ? "opacity-60"
                  : step.locked
                  ? "opacity-40"
                  : "hover:bg-[var(--surface-2)]"
              )}
            >
              {/* Check icon */}
              <div className="flex-shrink-0">
                {step.done ? (
                  <CheckCircle2 size={18} className="text-[var(--green)]" />
                ) : (
                  <Circle size={18} className="text-[var(--border)]" />
                )}
              </div>

              {/* Icon + text */}
              <div className="w-7 h-7 rounded-[var(--radius-sm)] bg-[var(--surface-2)] flex items-center justify-center flex-shrink-0 text-[var(--text-secondary)]">
                {step.icon}
              </div>
              <div className="flex-1 min-w-0">
                <p
                  className={cn(
                    "text-[13px] font-medium leading-tight",
                    step.done
                      ? "line-through text-[var(--text-muted)]"
                      : "text-[var(--text-primary)]"
                  )}
                >
                  {step.label}
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">
                  {step.locked ? "Upgrade your plan to unlock this step." : step.description}
                </p>
              </div>

              {/* CTA */}
              {!step.done && !step.locked && (
                <Link href={step.href} className="flex-shrink-0">
                  <button className="flex items-center gap-1 text-[12px] font-medium text-[var(--accent-hover)] hover:text-[var(--accent)] transition-colors whitespace-nowrap">
                    {step.cta}
                    <ArrowRight size={12} />
                  </button>
                </Link>
              )}
              {step.locked && (
                <Link href="/dashboard/settings?tab=billing" className="flex-shrink-0">
                  <button className="flex items-center gap-1 text-[12px] font-medium text-[var(--text-muted)] hover:text-[var(--accent-hover)] transition-colors whitespace-nowrap">
                    Upgrade
                    <ArrowRight size={12} />
                  </button>
                </Link>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}