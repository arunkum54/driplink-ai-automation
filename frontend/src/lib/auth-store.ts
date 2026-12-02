"use client";
import { create } from "zustand";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import type { Plan } from "@/types";

export interface Profile {
  id: string;
  display_name: string;
  email: string;
  avatar_url: string | null;
  plan: Plan;
  website: string | null; 
  plan_activated_at: string | null;
  plan_renews_at: string | null;
  language: string;
  subscription_status: string | null;
  suspension_reason: string | null;
  billing_cycle: "monthly" | "annual" | null;
}

export interface IgAccount {
  id: string;
  ig_user_id: string;
  ig_username: string;
  follower_count: number;
  is_primary: boolean;
  connected_at: string;
}

const NOT_CONFIGURED =
  "Supabase isn't configured yet — add NEXT_PUBLIC_SUPABASE_URL and " +
  "NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local (see .env.local.example).";

interface AuthState {
  user: User | null;
  profile: Profile | null;
  igAccounts: IgAccount[];
  loading: boolean;
  error: string | null;
  _unsubscribe: (() => void) | null;

  initialize: () => Promise<void>;
  signInWithPassword: (email: string, password: string) => Promise<{ error: string | null }>;
  signUpWithPassword: (email: string, password: string, displayName: string) => Promise<{ error: string | null }>;
  signInWithGoogle: () => Promise<{ error: string | null }>;
  sendPasswordReset: (email: string) => Promise<{ error: string | null }>;
  connectInstagram: (igUsername: string, followerCount: number) => Promise<{ error: string | null }>;
  disconnectInstagram: (igAccountId: string) => Promise<void>;
  signOut: () => Promise<void>;
  clearError: () => void;
}

/**
 * Load profile + IG accounts for a user and sync their plan into
 * the global useAppStore so every dashboard page gates correctly.
 *
 * Handles two failure modes:
 *
 * 1. RACE CONDITION: supabase.auth.signUp() returns → onAuthStateChange fires
 *    → loadUserData queries profiles → but the handle_new_user trigger
 *    hasn't completed yet. Fix: retry once after 600ms.
 *
 * 2. TRIGGER FAILURE: if handle_new_user fails for any reason (permissions,
 *    Supabase plan restrictions, etc.), profiles row doesn't exist at all.
 *    Fix: upsert the profile from the client as a fallback. The INSERT RLS
 *    policy ("Users can insert own profile") allows this.
 */
async function loadUserData(
  userId: string,
  userEmail?: string,
  displayName?: string,
  avatarUrl?: string | null
): Promise<{
  profile: Profile | null;
  igAccounts: IgAccount[];
}> {
  const supabase = createClient();
  if (!supabase) return { profile: null, igAccounts: [] };

  // First attempt
  let { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .single();

  // Retry after 600ms to handle trigger race condition
  if (!profile) {
    await new Promise((r) => setTimeout(r, 600));
    const retry = await supabase
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .single();
    profile = retry.data;
  }

  // Client-side upsert fallback — handles trigger failure completely.
  // Uses the INSERT RLS policy ("Users can insert own profile").
  // Client-side INSERT fallback — only for brand-new users where Supabase
  // trigger failed to create the profile row.
  // Uses plain INSERT (not upsert) so it NEVER overwrites an existing row.
  // A returning paid user's plan is never touched.
  if (!profile && userEmail) {
    const fallbackName =
      displayName ||
      (userEmail ? userEmail.split("@")[0] : "Creator");

    // INSERT only — if row already exists this fails silently (duplicate key)
    await supabase
      .from("profiles")
      .insert({
        id: userId,
        email: userEmail,
        display_name: fallbackName,
        avatar_url: avatarUrl ?? null,
        plan: "free",
        language: "en",
      });

    // Always re-fetch after insert attempt — gets the real row whether it
    // was just created now or already existed with a paid plan
    const { data: refetched } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .single();

    profile = refetched;
  }

  // Load IG accounts in parallel (we may have already fetched above but
  // run this separately to keep the code simple and always fresh)
  const { data: igAccounts } = await supabase
    .from("instagram_accounts")
    .select("*")
    .eq("user_id", userId)
    .order("connected_at");

  const typedProfile = (profile as Profile | null) ?? null;
  const typedIgAccounts = (igAccounts as IgAccount[] | null) ?? [];
  if (typedProfile?.plan) {
    const { useAppStore } = await import("@/lib/store");
    useAppStore.getState().setRealPlan(typedProfile.plan);
    if (typedProfile.billing_cycle) {
      useAppStore.getState().setBillingInterval(typedProfile.billing_cycle);
    }
  }

  return { profile: typedProfile, igAccounts: typedIgAccounts };
}

  export const useAuthStore = create<AuthState>((set, get) => ({
    user: null,
    profile: null,
    igAccounts: [],
    loading: true,
    error: null,
    _unsubscribe: null, // ✅ holds the active listener cleanup fn

    initialize: async () => {
      const supabase = createClient();
      if (!supabase) {
        set({ loading: false });
        return;
      }
      const existing = get()._unsubscribe;
      if (existing) {
        existing();
        set({ _unsubscribe: null });
      }

      // Check existing session
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        const u = session.user;
        const { profile, igAccounts } = await loadUserData(
          u.id,
          u.email,
          u.user_metadata?.full_name ?? u.user_metadata?.name,
          u.user_metadata?.avatar_url
        );
        set({ user: u, profile, igAccounts, loading: false });
      } else {
        set({ loading: false });
      }
      const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
        if (session?.user) {
          const u = session.user;
          const { profile, igAccounts } = await loadUserData(
            u.id,
            u.email,
            u.user_metadata?.full_name ?? u.user_metadata?.name,
            u.user_metadata?.avatar_url
          );
          set({ user: u, profile, igAccounts, loading: false });
        } else {
          set({ user: null, profile: null, igAccounts: [], loading: false });
        }
      });

      set({ _unsubscribe: () => subscription.unsubscribe() });
    },

  signInWithPassword: async (email, password) => {
    set({ error: null });
    const supabase = createClient();
    if (!supabase) {
      set({ error: NOT_CONFIGURED });
      return { error: NOT_CONFIGURED };
    }
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      set({ error: error.message });
      return { error: error.message };
    }
    // Explicitly load profile with email so fallback upsert works if trigger
    // never ran for this user (e.g. they signed up before schema was applied).
    if (data.user) {
      const u = data.user;
      const { profile, igAccounts } = await loadUserData(
        u.id,
        u.email,
        u.user_metadata?.full_name ?? u.user_metadata?.name,
        u.user_metadata?.avatar_url
      );
      set({ user: u, profile, igAccounts });
    }
    return { error: null };
  },

  signUpWithPassword: async (email, password, displayName) => {
    set({ error: null });
    const supabase = createClient();
    if (!supabase) {
      set({ error: NOT_CONFIGURED });
      return { error: NOT_CONFIGURED };
    }
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: displayName },
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    if (error) {
      set({ error: error.message });
      return { error: error.message };
    }
    // If email confirmation is OFF in Supabase, signUp returns a session
    // immediately. Load (or create) the profile right now so the dashboard
    // has real data without waiting for onAuthStateChange.
    if (data.session?.user) {
      const u = data.session.user;
      const { profile, igAccounts } = await loadUserData(
        u.id,
        email,
        displayName,
        null
      );
      set({ user: u, profile, igAccounts });
    }
    return { error: null };
  },

  signInWithGoogle: async () => {
    set({ error: null });
    const supabase = createClient();
    if (!supabase) {
      set({ error: NOT_CONFIGURED });
      return { error: NOT_CONFIGURED };
    }

    const ref = localStorage.getItem("driplink_ref");
    const redirectTo = ref
      ? `${window.location.origin}/auth/callback?ref=${ref}`
      : `${window.location.origin}/auth/callback`;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo },
    });
    if (error) {
      set({ error: error.message });
      return { error: error.message };
    }
    return { error: null };
  },

  sendPasswordReset: async (email) => {
    set({ error: null });
    const supabase = createClient();
    if (!supabase) {
      set({ error: NOT_CONFIGURED });
      return { error: NOT_CONFIGURED };
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?next=/dashboard/settings`,
    });
    if (error) {
      set({ error: error.message });
      return { error: error.message };
    }
    return { error: null };
  },

  /**
   * Save a connected Instagram account to Supabase.
   * In production this is called after a real Meta Business Login OAuth flow.
   * Currently called from the "Connect Instagram" banner with mock data so
   * the full flow is testable before Meta app approval.
   */
  connectInstagram: async (igUsername, followerCount) => {
    set({ error: null });
    const { api } = await import("@/lib/api");
    const { data, error } = await api.instagramConnect({
      ig_username: igUsername.replace("@", ""),
      follower_count: followerCount,
    });

    if (error) {
      set({ error });
      return { error };
    }

    set((s) => ({ igAccounts: [...s.igAccounts, data as IgAccount] }));
    return { error: null };
  },

  disconnectInstagram: async (igAccountId) => {
    const { api } = await import("@/lib/api");
    await api.instagramDisconnect(igAccountId);
    set((s) => ({ igAccounts: s.igAccounts.filter((a) => a.id !== igAccountId) }));
  },

  signOut: async () => {
    const unsubscribe = get()._unsubscribe;
    if (unsubscribe) {
      unsubscribe();
      set({ _unsubscribe: null });
    }
    const { api } = await import("@/lib/api");
    await api.clearSession().catch(() => {});
    const supabase = createClient();
    if (supabase) await supabase.auth.signOut();
    set({ user: null, profile: null, igAccounts: [], loading: false });
  },

  clearError: () => set({ error: null }),
}));