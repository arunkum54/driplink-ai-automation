import { createBrowserClient } from "@supabase/ssr";

/**
 * Supabase client for use inside Client Components ("use client").
 * Reads from NEXT_PUBLIC_* env vars, which are safe to expose to the browser
 * since RLS policies (see supabase/schema.sql) protect the actual data.
 *
 * Returns null if env vars aren't configured yet, so the app shell can keep
 * rendering (e.g. the public marketing pages) before you've set up Supabase.
 * Any code that actually needs auth (sign in, sign up) should check for null
 * and show a clear "not configured" message rather than crashing.
 *
 * Usage:
 *   import { createClient } from "@/lib/supabase/client";
 *   const supabase = createClient();
 *   if (!supabase) return; // not configured yet
 *   const { data, error } = await supabase.auth.signInWithPassword({ email, password });
 */
export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    if (process.env.NODE_ENV === "development") {
      console.warn(
        "[Supabase] Missing env vars — copy .env.local.example to .env.local and fill in NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY from your Supabase project settings. Auth features are disabled until then."
      );
    }
    return null;
  }

  return createBrowserClient(url, anonKey);
}
