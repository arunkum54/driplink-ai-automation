"use client";
import React, { useEffect } from "react";
import { useAuthStore } from "@/lib/auth-store";

/**
 * Mount once near the root of the app. Kicks off the initial Supabase
 * session check and subscribes to auth state changes (sign in elsewhere,
 * token refresh, sign out) so useAuthStore stays in sync everywhere.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const initialize = useAuthStore((s) => s.initialize);

  useEffect(() => {
    initialize();
    // initialize() is stable (defined once in the zustand store creator),
    // intentionally run only on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <>{children}</>;
}
