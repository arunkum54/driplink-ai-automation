"use client";
import React from "react";
import { cn } from "@/lib/utils";

interface CardProps {
  children: React.ReactNode;
  className?: string;
  hover?: boolean;
  glow?: boolean;
  onClick?: () => void;
}

export function Card({ children, className, hover = false, glow = false, onClick }: CardProps) {
  return (
    <div
      onClick={onClick}
      className={cn(
        "bg-[var(--surface)] border border-[var(--border)] rounded-[var(--radius)] p-5",
        hover && "hover:border-[var(--accent)] hover:bg-[var(--surface-2)] transition-all duration-200 cursor-pointer",
        glow && "shadow-[0_0_40px_var(--accent-dim)]",
        onClick && "cursor-pointer",
        className
      )}
    >
      {children}
    </div>
  );
}

export function CardHeader({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-center justify-between mb-4", className)}>
      {children}
    </div>
  );
}

export function CardTitle({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <h3 className={cn("text-[15px] font-semibold text-[var(--text-primary)]", className)}>
      {children}
    </h3>
  );
}
