"use client";
import React from "react";
import { cn } from "@/lib/utils";

interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  size?: "sm" | "md";
  disabled?: boolean;
}

export function Toggle({ checked, onChange, label, size = "md", disabled }: ToggleProps) {
  const sizes = {
    sm: { track: "w-8 h-4", thumb: "w-3 h-3", translate: "translate-x-4" },
    md: { track: "w-10 h-5", thumb: "w-4 h-4", translate: "translate-x-5" },
  };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "inline-flex items-center gap-2.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] rounded-full"
      )}
    >
      <span
        className={cn(
          sizes[size].track,
          "relative rounded-full transition-colors duration-200 flex-shrink-0",
          checked ? "bg-[var(--accent)]" : "bg-[var(--surface-3)]"
        )}
      >
        <span
          className={cn(
            sizes[size].thumb,
            "absolute top-0.5 left-0.5 bg-white rounded-full shadow-sm transition-transform duration-200",
            checked && sizes[size].translate
          )}
        />
      </span>
      {label && (
        <span className="text-[14px] text-[var(--text-secondary)]">{label}</span>
      )}
    </button>
  );
}
