"use client";
import React from "react";
import { TrendingUp, TrendingDown } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { cn, formatNumber } from "@/lib/utils";

interface StatCardProps {
  label: string;
  value: number | string;
  change?: number;
  prefix?: string;
  suffix?: string;
  icon: React.ReactNode;
  color?: string;
  description?: string;
}

export function StatCard({ label, value, change, prefix, suffix, icon, color = "var(--accent)", description }: StatCardProps) {
  const isPositive = (change ?? 0) >= 0;

  return (
    <Card className="relative overflow-hidden group hover:border-[var(--border)] hover:shadow-lg transition-all duration-300 h-full">
      {/* Subtle glow bg */}
      <div
        className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 rounded-[var(--radius)] pointer-events-none"
        style={{ background: `radial-gradient(circle at top right, ${color}10, transparent 70%)` }}
      />

      <div className="flex items-start justify-between mb-3">
        <div
          className="w-9 h-9 rounded-[var(--radius-sm)] flex items-center justify-center"
          style={{ background: `${color}20`, color }}
        >
          {icon}
        </div>
        {change !== undefined && (
          <div
            className={cn(
              "flex items-center gap-1 text-[12px] font-medium px-2 py-0.5 rounded-full",
              isPositive
                ? "text-[var(--green)] bg-[var(--green-dim)]"
                : "text-[var(--orange)] bg-[var(--orange-dim)]"
            )}
          >
            {isPositive ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
            {Math.abs(change)}%
          </div>
        )}
      </div>

      <div>
        <div className="flex items-baseline gap-1 mb-0.5">
          {prefix && <span className="text-[14px] text-[var(--text-secondary)]">{prefix}</span>}
          <span className="text-[24px] font-bold text-[var(--text-primary)] tracking-tight">
            {typeof value === "number" ? formatNumber(value) : value}
          </span>
          {suffix && <span className="text-[13px] text-[var(--text-secondary)]">{suffix}</span>}
        </div>
        <p className="text-[13px] text-[var(--text-muted)]">{description || label}</p>
      </div>
    </Card>
  );
}
