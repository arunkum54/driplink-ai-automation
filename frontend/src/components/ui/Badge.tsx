"use client";
import React from "react";
import { cn } from "@/lib/utils";

type BadgeVariant = "default" | "success" | "warning" | "danger" | "info" | "purple";

interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
  dot?: boolean;
}

const variants: Record<BadgeVariant, string> = {
  default: "bg-[var(--surface-3)] text-[var(--text-secondary)]",
  success: "bg-[var(--green-dim)] text-[var(--green)]",
  warning: "bg-[var(--yellow-dim)] text-[var(--yellow)]",
  danger: "bg-[var(--orange-dim)] text-[var(--orange)]",
  info: "bg-[var(--accent-dim)] text-[var(--accent-hover)]",
  purple: "bg-[var(--pink-dim)] text-[var(--pink)]",
};

const dotColors: Record<BadgeVariant, string> = {
  default: "bg-[var(--text-muted)]",
  success: "bg-[var(--green)]",
  warning: "bg-[var(--yellow)]",
  danger: "bg-[var(--orange)]",
  info: "bg-[var(--accent)]",
  purple: "bg-[var(--pink)]",
};

export function Badge({ children, variant = "default", className, dot = false }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-[12px] font-medium px-2 py-0.5 rounded-full",
        variants[variant],
        className
      )}
    >
      {dot && (
        <span className={cn("w-1.5 h-1.5 rounded-full flex-shrink-0", dotColors[variant])} />
      )}
      {children}
    </span>
  );
}
