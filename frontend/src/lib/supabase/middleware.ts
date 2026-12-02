import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";


/**
 * Decodes a JWT and checks whether it has expired.
 * Does NOT verify the signature — that happens on every backend API call
 * via adminAuthenticate. This is purely a UX guard to avoid rendering
 * the admin dashboard for a session that is already known to be expired.
 *
 * Uses only base64 decoding — no crypto library needed in Edge runtime.
 * Returns true (treat as expired) if the token is malformed.
 */
function isAdminTokenExpired(token: string): boolean {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return true;

    const payload = JSON.parse(
      atob(parts[1].replace(/-/g, "+").replace(/_/g, "/"))
    );

    if (!payload.exp || typeof payload.exp !== "number") return true;

    // Add a 10-second buffer to account for clock skew
    return Date.now() / 1000 > payload.exp - 10;
  } catch {
    return true;
  }
}

/**
 * Middleware — clean architecture v3.
 *
*/
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const pathname = request.nextUrl.pathname;

  // ── Admin route protection ────────────────────────────────────────────────
  // Must run BEFORE Supabase setup since admin auth is separate from
  // Supabase user auth. The admin token is stored in a cookie (set by
  // the admin login page) and checked here on every /admin/* request.
  //
  // /admin/login is excluded — it is the login page itself.
  if (
    pathname.startsWith("/admin") &&
    !pathname.startsWith("/admin/login")
  ) {
    const adminToken = request.cookies.get("driplink_admin_token")?.value;

    if (!adminToken || isAdminTokenExpired(adminToken)) {
      // No token, or token is expired → redirect to admin login
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = "/admin/login";
      redirectUrl.searchParams.set("redirectedFrom", pathname);
      return NextResponse.redirect(redirectUrl);
    }

    // Token exists — allow through.
    // The actual JWT verification happens on every API call to the backend
    // (adminAuthenticate middleware). The cookie check here prevents the
    // page from even loading for users with no token at all.
  }

  // ── Never intercept the OAuth callback ───────────────────────────────────
  if (pathname.startsWith("/auth/callback")) {
    return supabaseResponse;
  }

  // ── Supabase env check ────────────────────────────────────────────────────
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    return supabaseResponse;
  }

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  // IMPORTANT: use getUser() not getSession() — getUser() revalidates the
  // token with Supabase on every call, getSession() only reads the cookie.
  const { data: { user } } = await supabase.auth.getUser();

  const isLoginPage =
    pathname.startsWith("/login") ||
    pathname.startsWith("/forgot-password");

  const isProtectedRoute = pathname.startsWith("/dashboard");

  // Not logged in → send to login
  if (!user && isProtectedRoute) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/login";
    redirectUrl.searchParams.set("redirectedFrom", pathname);
    return NextResponse.redirect(redirectUrl);
  }

  // Logged in → send away from login pages
  // Exception: allow /login?mode=2fa through so the 2FA challenge can be shown
  const is2FAChallenge = pathname.startsWith("/login") &&
    request.nextUrl.searchParams.get("mode") === "2fa";

  if (user && isLoginPage && !is2FAChallenge) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/dashboard";
    redirectUrl.search = "";
    return NextResponse.redirect(redirectUrl);
  }

  return supabaseResponse;
}