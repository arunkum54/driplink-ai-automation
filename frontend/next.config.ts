import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

// Supabase project URL — used in connect-src so the browser can reach the API
// Supabase project URL — used in connect-src so the browser can reach the API
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "";

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        // Apply to every route
        source: "/(.*)",
        headers: [
          // ── Clickjacking protection ──────────────────────────────────────
          // Prevents your pages from being embedded in iframes on other sites.
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          // ── MIME sniffing protection ─────────────────────────────────────
          // Stops the browser from guessing content types (e.g. treating a
          // text file as executable JavaScript).
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          // ── Referrer policy ──────────────────────────────────────────────
          // Sends full URL to same-origin requests, only the origin to
          // cross-origin HTTPS, and nothing to HTTP. Protects user paths
          // from leaking to third-party analytics on external sites.
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          // ── Permissions policy ───────────────────────────────────────────
          // Disables browser features DripLink never uses. Prevents a
          // compromised dependency from silently accessing camera/mic/location.
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=(self)",
          },
          // ── Content Security Policy ──────────────────────────────────────
          // Allowlist for every type of resource the browser can load.
          // Anything not listed here is blocked.
          {
            key: "Content-Security-Policy",
            value: [
              // Default: block everything not explicitly allowed below
              "default-src 'self'",

              // Scripts: self + Next.js inline scripts (needed for hydration)
              // + Razorpay checkout (loaded dynamically in payments page)
              isDev
                ? "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://checkout.razorpay.com"
                : "script-src 'self' 'unsafe-inline' https://checkout.razorpay.com",

              // Styles: self + inline styles (Tailwind/CSS-in-JS generates these)
              "style-src 'self' 'unsafe-inline'",

              // Images: self + data URIs (avatars, inline SVGs)
              // + Supabase storage (user avatar_url images)
              `img-src 'self' data: blob: ${SUPABASE_URL}`,

              // Fonts: self only (no Google Fonts — you're using system/local fonts)
              "font-src 'self'",

              // Fetch / XHR / WebSocket targets
              // self          → Next.js API routes (/api/admin/proxy etc.)
              // SUPABASE_URL  → Auth, DB, realtime websocket
              // localhost     → local backend in dev
              `connect-src 'self' ${SUPABASE_URL} ${API_URL} ${
                isDev ? "http://localhost:3001 ws://localhost:3001" : ""
              }`.trim(),

              // Iframes: Razorpay opens its payment modal in an iframe
              "frame-src https://api.razorpay.com https://checkout.razorpay.com",

              // Workers: Next.js service workers (used internally)
              "worker-src 'self' blob:",
            ]
              .join("; "),
          },
        ],
      },
    ];
  },
};

export default nextConfig;