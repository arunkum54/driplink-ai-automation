"use client";
import React from "react";
import { cn } from "@/lib/utils";
import { formatLimit } from "@/lib/plans";

interface UsageMeterProps {
  label: string;
  used: number;
  limit: number | "unlimited";
  className?: string;
}

export function UsageMeter({ label, used, limit, className }: UsageMeterProps) {
  const isUnlimited = limit === "unlimited";
  const pct = isUnlimited ? 0 : Math.min((used / (limit || 1)) * 100, 100);
  const isNearLimit = !isUnlimited && pct >= 80;

  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-center justify-between text-[12px]">
        <span className="text-[var(--text-muted)]">{label}</span>
        <span className="font-semibold text-[var(--text-primary)]">
          {used.toLocaleString()}
          {!isUnlimited && <span className="text-[var(--text-muted)]"> / {formatLimit(limit)}</span>}
          {isUnlimited && <span className="text-[var(--green)]"> / Unlimited</span>}
        </span>
      </div>
      {!isUnlimited && (
        <div className="h-1.5 rounded-full bg-[var(--surface-3)] overflow-hidden">
          <div
            className={cn(
              "h-full rounded-full transition-all duration-500",
              isNearLimit ? "bg-[var(--yellow)]" : "bg-gradient-to-r from-[var(--accent)] to-[var(--pink)]"
            )}
            style={{ width: `${pct}%` }}
          />
        </div>
      )}
    </div>
  );
}
