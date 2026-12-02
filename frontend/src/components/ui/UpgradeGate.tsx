"use client";
import React from "react";
import Link from "next/link";
import { Lock, Sparkles, ArrowRight } from "lucide-react";
import { Button } from "./Button";
import { Badge } from "./Badge";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/lib/store";
import { planHasFeature, cheapestPlanFor, getPlanDefinition, type FeatureKey, FEATURE_LABELS } from "@/lib/plans";

interface UpgradeGateProps {
  feature: FeatureKey;
  children: React.ReactNode;
  mode?: "blur" | "replace";
  size?: "sm" | "lg"; // NEW — sm for small cards (StatCard), lg for charts/tables/lists
  message?: string;
  className?: string;
}

/**
 * Wraps any dashboard feature. If the active plan doesn't include `feature`,
 * renders a locked state with an "Unlock" CTA pointing to the cheapest plan
 * that includes it. If the plan does include it, renders children normally.
 */
export function UpgradeGate({ feature, children, mode = "blur", size = "lg", message, className }: UpgradeGateProps) {
  const plan = useAppStore((s) => s.plan);
  const unlocked = planHasFeature(plan, feature);

  if (unlocked) return <>{children}</>;

  const targetPlanId = cheapestPlanFor(feature);
  const targetPlan = targetPlanId ? getPlanDefinition(targetPlanId) : null;
  const label = FEATURE_LABELS[feature];

  if (mode === "replace") {
    return (
      <div className={cn("relative rounded-[var(--radius-lg)] border border-dashed border-[var(--border)] bg-[var(--surface-2)] p-8 flex flex-col items-center justify-center text-center", className)}>
        <div className="w-12 h-12 rounded-full bg-[var(--accent-dim)] flex items-center justify-center mb-3">
          <Lock size={20} className="text-[var(--accent)]" />
        </div>
        <h3 className="text-[15px] font-semibold text-[var(--text-primary)] mb-1">
          {label} is locked
        </h3>
        <p className="text-[13px] text-[var(--text-muted)] max-w-xs mb-4">
          {message || `Available from the ${targetPlan?.name ?? "next"} plan onward.`}
        </p>
        <Link href="/dashboard/settings?tab=billing">
          <Button size="sm" icon={<Sparkles size={14} />} iconRight={<ArrowRight size={13} />}>
            Unlock with {targetPlan?.name ?? "an upgrade"}
          </Button>
        </Link>
      </div>
    );
  }

  // mode === "blur"
  return (
    <div className={cn("relative rounded-[var(--radius)] overflow-hidden", className)}>
      {/* Blurred real content underneath */}
      <div className="pointer-events-none select-none blur-[5px] opacity-50 brightness-75">
        {children}
      </div>

      {size === "sm" ? (
        <div className="absolute inset-0 rounded-[var(--radius)] border border-[var(--accent)]/20 bg-[var(--surface-2)]/70 backdrop-blur-md flex flex-col items-center justify-center text-center px-3 py-3 gap-1.5 overflow-hidden">
          {/* corner glow */}
          <div
            className="absolute -top-6 -right-6 w-16 h-16 rounded-full opacity-40 blur-xl pointer-events-none"
            style={{ background: "var(--accent)" }}
          />

          <div className="relative w-8 h-8 rounded-full bg-gradient-to-br from-[var(--accent)] to-[var(--pink)] flex items-center justify-center ring-1 ring-white/15 shadow-[0_2px_10px_-2px_var(--accent)]">
            <Lock size={13} className="text-white" strokeWidth={2.5} />
          </div>

          <p className="relative text-[10.5px] font-semibold text-[var(--text-primary)] leading-tight max-w-[110px]">
            {message || `Unlock from ${targetPlan?.name ?? "a higher plan"}`}
          </p>

          <Link href="/dashboard/settings?tab=billing" className="relative">
            <Button size="sm" className="text-[10px] px-2.5 py-1 h-auto gap-1 hover:scale-105 transition-transform">
              <Sparkles size={11} />
              Unlock
            </Button>
          </Link>
        </div>
      ) : (
        // existing lg overlay — unchanged
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-4 bg-[var(--background)]/30">
          <div className="glass rounded-[var(--radius-lg)] px-6 py-5 flex flex-col items-center max-w-xs">
            <div className="w-10 h-10 rounded-full bg-[var(--accent-dim)] flex items-center justify-center mb-2.5">
              <Lock size={17} className="text-[var(--accent)]" />
            </div>
            <p className="text-[13px] font-semibold text-[var(--text-primary)] mb-1">{label}</p>
            <p className="text-[11px] text-[var(--text-muted)] mb-3.5">
              {message || `Unlock from ${targetPlan?.name ?? "a higher plan"}`}
            </p>
            <Link href="/dashboard/settings?tab=billing">
              <Button size="sm" icon={<Sparkles size={13} />}>
                Unlock
              </Button>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
/**
 * Small inline lock badge — for nav items, table columns, or buttons that
 * need a compact "this is locked" signal without a full overlay.
 */
export function LockBadge({ feature }: { feature: FeatureKey }) {
  const plan = useAppStore((s) => s.plan);
  const unlocked = planHasFeature(plan, feature);
  if (unlocked) return null;

  const targetPlanId = cheapestPlanFor(feature);
  const targetPlan = targetPlanId ? getPlanDefinition(targetPlanId) : null;

  return (
    <Badge variant="default" className="gap-1">
      <Lock size={10} />
      {targetPlan?.name ?? "Upgrade"}
    </Badge>
  );
}

/** Returns whether the active plan has the given feature — for conditional logic in JSX */
export function useFeature(feature: FeatureKey): boolean {
  const plan = useAppStore((s) => s.plan);
  return planHasFeature(plan, feature);
}
