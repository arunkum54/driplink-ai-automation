import { NextRequest, NextResponse } from "next/server";

const BACKEND = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/v1";

/**
 * Proxy all admin API calls to the backend.
 * Reads the HttpOnly cookie and adds it as Authorization header.
 * The browser JS never touches the token.
 *
 * Example:
 *   Frontend calls: GET /api/admin/proxy/admin/users
 *   This proxy calls: GET <BACKEND>/admin/users
 *   With header: Authorization: Bearer <token from HttpOnly cookie>
 */
async function handler(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {

  const origin = req.headers.get("origin");
  const allowedOrigin = process.env.NEXT_PUBLIC_APP_URL ?? "";

  if (origin && allowedOrigin && origin !== allowedOrigin) {
    return NextResponse.json(
      { error: { message: "Forbidden" } },
      { status: 403 }
    );
  }

  const token = req.cookies.get("driplink_admin_token")?.value;

  if (!token) {
    return NextResponse.json(
      { error: { message: "Not authenticated" } },
      { status: 401 }
    );
  }

  // Build the backend URL from the path segments
  const { path } = await params;
  const backendPath = path.join("/");
  const search = req.nextUrl.search;
  const backendUrl = `${BACKEND}/${backendPath}${search}`;

  // Forward the request body for non-GET methods
  let body: string | undefined;
  if (req.method !== "GET" && req.method !== "HEAD") {
    try {
      const json = await req.json();
      body = JSON.stringify(json);
    } catch {
      body = undefined;
    }
  }

  try {
    const backendRes = await fetch(backendUrl, {
      method: req.method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`, // token from HttpOnly cookie
      },
      ...(body !== undefined ? { body } : {}),
    });

    const data = await backendRes.json().catch(() => ({}));
    return NextResponse.json(data, { status: backendRes.status });
  } catch {
    return NextResponse.json(
      { error: { message: "Backend request failed" } },
      { status: 502 }
    );
  }
}

export const GET    = handler;
export const POST   = handler;
export const PUT    = handler;
export const PATCH  = handler;
export const DELETE = handler;