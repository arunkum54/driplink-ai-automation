"use client";
import React from "react";
import { AlertTriangle } from "lucide-react";
import { useAuthStore } from "@/lib/auth-store";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function ExpiredBanner() {
  const { profile } = useAuthStore();
  const pathname = usePathname();

  if (profile?.subscription_status !== "expired") return null;
  if (pathname === "/dashboard/settings") return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--background)]">
      <div className="max-w-md w-full mx-4 bg-[var(--surface)] border border-amber-500/30 rounded-[var(--radius)] p-8 text-center shadow-xl">
        <div className="w-14 h-14 rounded-full bg-amber-500/10 flex items-center justify-center mx-auto mb-4">
          <AlertTriangle size={28} className="text-amber-500" />
        </div>
        <h2 className="text-[18px] font-bold text-[var(--text-primary)] mb-2">Your Plan Has Expired</h2>
        <p className="text-[14px] text-[var(--text-muted)] mb-3 leading-relaxed">
          Your subscription wasn't renewed so your account has been moved to the Free plan.
          Your automations, AI concierge, and analytics are paused.
        </p>
        <p className="text-[13px] text-[var(--text-secondary)] bg-[var(--surface-2)] rounded-[var(--radius-sm)] px-3 py-2 mb-6">
          All your data is safe — keywords, leads, bio links, and settings are preserved.
        </p>
        <Link
          href="/dashboard/settings?tab=billing&action=renew"
          className="inline-flex items-center justify-center px-6 py-2.5 bg-[var(--accent)] text-white rounded-[var(--radius-sm)] text-[14px] font-semibold hover:bg-[var(--accent-hover)] transition-colors"
        >
          Renew My Plan
        </Link>
        <p className="mt-4 text-[12px] text-[var(--text-muted)]">
          Or{" "}
          <Link href="/dashboard/settings?tab=billing" className="underline hover:text-[var(--text-secondary)]">
            continue on Free plan
          </Link>
        </p>
      </div>
    </div>
  );
}