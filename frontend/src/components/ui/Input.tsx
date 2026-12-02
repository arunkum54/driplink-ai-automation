"use client";
import React from "react";
import { cn } from "@/lib/utils";

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  icon?: React.ReactNode;
  iconRight?: React.ReactNode;
  fullWidth?: boolean;
}

export function Input({
  label,
  error,
  hint,
  icon,
  iconRight,
  fullWidth = true,
  className,
  id,
  ...props
}: InputProps) {
  const inputId = id || label?.toLowerCase().replace(/\s+/g, "-");

  return (
    <div className={cn("flex flex-col gap-1.5", fullWidth && "w-full")}>
      {label && (
        <label
          htmlFor={inputId}
          className="text-[13px] font-medium text-[var(--text-secondary)]"
        >
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        {icon && (
          <span className="absolute left-3 text-[var(--text-muted)] pointer-events-none flex-shrink-0">
            {icon}
          </span>
        )}
        <input
          id={inputId}
          className={cn(
            "w-full bg-[var(--surface-2)] border rounded-[var(--radius-sm)] text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none transition-all duration-200",
            "h-10 px-3",
            icon && "pl-9",
            iconRight && "pr-9",
            error
              ? "border-[var(--orange)] focus:border-[var(--orange)]"
              : "border-[var(--border)] focus:border-[var(--accent)]",
            "focus:bg-[var(--surface-3)] focus:shadow-[0_0_0_3px_var(--accent-dim)]",
            className
          )}
          {...props}
        />
        {iconRight && (
          <span className="absolute right-3 text-[var(--text-muted)] flex items-center">
            {iconRight}
          </span>
        )}
      </div>
      {error && <p className="text-[12px] text-[var(--orange)]">{error}</p>}
      {hint && !error && <p className="text-[12px] text-[var(--text-muted)]">{hint}</p>}
    </div>
  );
}

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export function Textarea({ label, error, hint, className, id, ...props }: TextareaProps) {
  const inputId = id || label?.toLowerCase().replace(/\s+/g, "-");

  return (
    <div className="flex flex-col gap-1.5 w-full">
      {label && (
        <label htmlFor={inputId} className="text-[13px] font-medium text-[var(--text-secondary)]">
          {label}
        </label>
      )}
      <textarea
        id={inputId}
        className={cn(
          "w-full bg-[var(--surface-2)] border rounded-[var(--radius-sm)] text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none transition-all duration-200 resize-none p-3",
          error
            ? "border-[var(--orange)] focus:border-[var(--orange)]"
            : "border-[var(--border)] focus:border-[var(--accent)]",
          "focus:bg-[var(--surface-3)] focus:shadow-[0_0_0_3px_var(--accent-dim)]",
          className
        )}
        {...props}
      />
      {error && <p className="text-[12px] text-[var(--orange)]">{error}</p>}
      {hint && !error && <p className="text-[12px] text-[var(--text-muted)]">{hint}</p>}
    </div>
  );
}
