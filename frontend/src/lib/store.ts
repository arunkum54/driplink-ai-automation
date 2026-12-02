"use client";
import { create } from "zustand";
import { mockUser, mockStats } from "@/lib/mock-data";
import type { Plan } from "@/types";

interface AppState {
  sidebarOpen: boolean;
  currency: "INR" | "USD";
  user: typeof mockUser;
  stats: typeof mockStats;
  /** The creator's active subscription plan — drives feature gating across the dashboard */
  plan: Plan;
  realPlan: Plan;           
  /** The billing interval of the active subscription — "monthly" or "annual" */
  billingInterval: "monthly" | "annual";
  /** Whether the "switch plan" demo panel is open (lets you preview any plan's locked dashboard) */
  isPreviewingPlan: boolean;
  planSwitcherOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  setCurrency: (currency: "INR" | "USD") => void;
  setPlan: (plan: Plan) => void;
  setRealPlan: (plan: Plan) => void;
  setBillingInterval: (interval: "monthly" | "annual") => void;
  setPlanSwitcherOpen: (open: boolean) => void;
}

export const useAppStore = create<AppState>((set) => ({
  sidebarOpen: false,
  currency: "INR",
  user: mockUser,
  stats: mockStats,
  plan: "free",
  realPlan: "free",
  billingInterval: "monthly",
  isPreviewingPlan: false,
  planSwitcherOpen: false,
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  setCurrency: (currency) => set({ currency }),
  setPlan: (plan) => set((s) => ({ plan, isPreviewingPlan: plan !== s.realPlan })),
  setRealPlan: (plan) => set({ realPlan: plan, plan, isPreviewingPlan: false }),
  setBillingInterval: (billingInterval) => set({ billingInterval }),
  setPlanSwitcherOpen: (open) => set({ planSwitcherOpen: open }),
}));
