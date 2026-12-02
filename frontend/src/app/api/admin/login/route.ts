import { NextRequest, NextResponse } from "next/server";

const BACKEND = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/v1";

/**
 * POST /api/admin/login
 *
 * Proxies the login request to the backend.
 * On success, stores the admin JWT in an HttpOnly cookie so
 * JavaScript can never read or steal it.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    const backendRes = await fetch(`${BACKEND}/admin/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    const data = await backendRes.json();

    if (!backendRes.ok) {
      return NextResponse.json(data, { status: backendRes.status });
    }

    const token: string = data?.data?.token ?? data?.token;
    const adminName: string =
      data?.data?.admin?.display_name ?? data?.admin?.display_name ?? "Admin";

    if (!token) {
      return NextResponse.json(
        { error: { message: "No token returned from backend" } },
        { status: 500 }
      );
    }

    const isProd = process.env.NODE_ENV === "production";

    const response = NextResponse.json({
      success: true,
      admin: data?.data?.admin ?? data?.admin,
      adminName,
    });

    // Set HttpOnly cookie — JavaScript can NEVER read this
    response.cookies.set("driplink_admin_token", token, {
      httpOnly: true,        // not accessible via JS
      secure: isProd,        // HTTPS only in production
      sameSite: "strict",    // no cross-site requests
      path: "/",             // needed for both /admin and /api/admin/proxy
      maxAge: 8 * 60 * 60,  // 8 hours — matches backend JWT expiry
    });

    // Store admin name separately (non-sensitive, JS can read this for display)
    response.cookies.set("driplink_admin_name", adminName, {
      httpOnly: false,       // JS can read this — it's just a display name
      secure: isProd,
      sameSite: "strict",
      path: "/admin",
      maxAge: 8 * 60 * 60,
    });

    return response;
  } catch {
    return NextResponse.json(
      { error: { message: "Login request failed" } },
      { status: 500 }
    );
  }
}