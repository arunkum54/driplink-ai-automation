import { NextRequest, NextResponse } from "next/server";

const BACKEND = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/v1";

/**
 * POST /api/admin/logout
 *
 * Reads the HttpOnly cookie, calls backend to blacklist the token,
 * then clears the cookie.
 */
export async function POST(req: NextRequest) {
  const token = req.cookies.get("driplink_admin_token")?.value;

  // Call backend to blacklist the token in Redis even if we clear the cookie
  if (token) {
    try {
      await fetch(`${BACKEND}/admin/auth/logout`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
    } catch {
      // Ignore — cookie will still be cleared below
    }
  }

  const response = NextResponse.json({ success: true });

  // Clear both cookies
  response.cookies.set("driplink_admin_token", "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 0, // delete immediately
  });

  response.cookies.set("driplink_admin_name", "", {
    httpOnly: false,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/admin",
    maxAge: 0,
  });

  return response;
}