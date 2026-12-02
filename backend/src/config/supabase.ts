import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { config } from "./index";

/**
 * Service-role client — bypasses RLS. Used ONLY in:
 *   • Webhook handlers (no user session available)
 *   • Admin operations (usage tracking, plan enforcement)
 *   • Background jobs
 *
 * NEVER expose this client or its key to frontend code.
 */
export const supabaseAdmin: SupabaseClient = createClient(
  config.supabase.url,
  config.supabase.serviceRoleKey,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
);

/**
 * Anon-role client — respects RLS.
 */
export const supabaseAnon: SupabaseClient = createClient(
  config.supabase.url,
  config.supabase.anonKey,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
);

/**
 * Build a Supabase client authenticated as a specific user.
 */
export function createUserClient(accessToken: string): SupabaseClient {
  return createClient(config.supabase.url, config.supabase.anonKey, {
    global: {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
