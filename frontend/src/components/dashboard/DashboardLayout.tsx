"use client";
import React, { useEffect } from "react";
import { Sidebar } from "@/components/dashboard/Sidebar";
import { BottomNav } from "@/components/dashboard/BottomNav";
import { TopBar } from "@/components/dashboard/TopBar";
import { IgConnectBanner } from "@/components/dashboard/IgConnectBanner";
import { SuspendedBanner } from "@/components/dashboard/SuspendedBanner";
import { ExpiredBanner } from "@/components/dashboard/ExpiredBanner";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useAuthStore } from "@/lib/auth-store";
import { useAppStore } from "@/lib/store";

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000 } },
});

interface DashboardLayoutProps {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
}

export function DashboardLayout({ children, title, subtitle }: DashboardLayoutProps) {
  const { profile } = useAuthStore();
  const setPlan = useAppStore((s) => s.setPlan);

  /**
   * Every time the profile loads (or changes — e.g. user upgrades plan in
   * another tab), sync the real DB plan into useAppStore so every
   * UpgradeGate and UsageMeter in the dashboard reflects the correct tier.
   *
   * This is the authoritative sync point: auth-store already calls
   * loadUserData (which calls setPlan) on initialize/onAuthStateChange,
   * but this effect catches the case where the component mounts after
   * initialize has already completed (e.g. navigating between dashboard pages).
   */
  useEffect(() => {
    if (profile?.plan) {
      setPlan(profile.plan);
    }
  }, [profile?.plan, setPlan]);

  return (
    <QueryClientProvider client={queryClient}>
      <div className="min-h-screen bg-[var(--background)]">
        <SuspendedBanner />
        <ExpiredBanner />
        <Sidebar />

        {/* Main content — offset by sidebar on desktop */}
        <div className="lg:pl-[var(--sidebar-width)] flex flex-col min-h-screen">
          <TopBar title={title} subtitle={subtitle} />

          <main className="flex-1 overflow-auto pb-[calc(var(--bottom-nav-height)+16px)] lg:pb-8 p-4 lg:p-6">
            {/* Instagram connect banner — visible when no IG account is linked */}
            <IgConnectBanner />

            {children}
          </main>
        </div>

        <BottomNav />
      </div>
    </QueryClientProvider>
  );
}