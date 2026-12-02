"use client";
import React from "react";
import { ShieldOff } from "lucide-react";
import { useAuthStore } from "@/lib/auth-store";
import Link from "next/link";
import { usePathname } from "next/navigation";


export function SuspendedBanner() {
  const { profile } = useAuthStore();
  const pathname = usePathname();


  if (profile?.subscription_status !== "suspended") return null;
  if (pathname === "/dashboard/settings") return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--background)]">
      <div className="max-w-md w-full mx-4 bg-[var(--surface)] border border-red-500/30 rounded-[var(--radius)] p-8 text-center shadow-xl">
        <div className="w-14 h-14 rounded-full bg-red-500/10 flex items-center justify-center mx-auto mb-4">
          <ShieldOff size={28} className="text-red-500" />
        </div>
        <h2 className="text-[18px] font-bold text-[var(--text-primary)] mb-2">
          Account Suspended
        </h2>
        <p className="text-[14px] text-[var(--text-muted)] mb-2 leading-relaxed">
          Your account has been suspended. You won't be able to access the dashboard until this is resolved.
        </p>
        {profile?.suspension_reason && (
          <p className="text-[13px] text-[var(--text-secondary)] bg-[var(--surface-2)] rounded-[var(--radius-sm)] px-3 py-2 mb-5 italic">
            Reason: {profile.suspension_reason}
          </p>
        )}
        <p className="text-[13px] text-[var(--text-muted)] mb-5">
          If you believe this is a mistake, please contact our support team and we'll look into it.
        </p>
        <Link
          href="/dashboard/settings?section=support"
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[var(--accent)] text-white rounded-[var(--radius-sm)] text-[14px] font-medium hover:bg-[var(--accent-hover)] transition-colors"
        >
          Contact Support
        </Link>
      </div>
    </div>
  );
}