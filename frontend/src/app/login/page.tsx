"use client";
import React, { Suspense } from "react";
import { AuthCard } from "@/components/auth/AuthCard";
import { AuthSidePanel } from "@/components/auth/AuthSidePanel";

export default function LoginPage() {
  return (
    /*
     * h-screen (not min-h-screen) so both children can use h-full reliably.
     * On mobile/tablet: single column, form takes full width.
     * On desktop (lg+): row, side panel takes fixed half width, form takes remaining half.
     */
    <div className="h-screen flex flex-col lg:flex-row bg-[var(--background)] overflow-hidden safe-top">
      {/* Branded side panel — visible only on lg+, fixed half-width */}
      <AuthSidePanel />

      {/* Form side — scrollable on mobile, centered on desktop */}
      <div className="flex-1 flex items-center justify-center px-5 py-10 sm:px-8 overflow-y-auto">
        <div className="w-full max-w-[420px] py-6">
          <Suspense fallback={null}>
            <AuthCard />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
