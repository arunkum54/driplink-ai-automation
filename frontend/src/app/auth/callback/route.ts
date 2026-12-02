import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/v1";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);

  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/dashboard";

  if (code) {
    const cookieStore = await cookies();

    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll();
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options);
            });
          },
        },
      }
    );

    const { data: sessionData, error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      const ref = searchParams.get("ref");
      const accessToken = sessionData?.session?.access_token;

      let needs2FA = false;

        if (accessToken) {
          try {
            const statusRes = await fetch(`${API_BASE}/security/2fa/status`, {
              headers: { Authorization: `Bearer ${accessToken}` },
            });
            if (statusRes.ok) {
              const statusJson = await statusRes.json();
              needs2FA = statusJson?.data?.enabled === true;
            }
          } catch {
            // fetch failed — don't block login, just skip 2FA check
          }
        }

        if (needs2FA) {
          const params = new URLSearchParams({ mode: "2fa" });
          if (ref) params.set("ref", ref);
          if (next !== "/dashboard") params.set("redirectedFrom", next);
          return NextResponse.redirect(`${origin}/login?${params.toString()}`);
        }

      const redirectUrl = ref
        ? `${origin}${next}?ref=${ref}`
        : `${origin}${next}`;
      return NextResponse.redirect(redirectUrl);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=callback_failed`);
}