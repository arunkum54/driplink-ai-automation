import dotenv from "dotenv";
dotenv.config();

function required(key: string): string {
  const value = process.env[key];
  if (!value) throw new Error(`Missing required environment variable: ${key}`);
  return value;
}

function optional(key: string, fallback: string): string {
  return process.env[key] ?? fallback;
}

export const config = {
  env: optional("NODE_ENV", "development") as "development" | "production" | "test",
  port: parseInt(optional("PORT", "3001"), 10),
  apiVersion: optional("API_VERSION", "v1"),
  frontendUrl: optional("FRONTEND_URL", "http://localhost:3000"),

  supabase: {
    url: required("SUPABASE_URL"),
    anonKey: required("SUPABASE_ANON_KEY"),
    serviceRoleKey: required("SUPABASE_SERVICE_ROLE_KEY"),
    jwtSecret: required("SUPABASE_JWT_SECRET"),
  },

  jwt: {
      secret: required("JWT_SECRET"),
      expiresIn: optional("JWT_EXPIRES_IN", "7d"),
    },
  adminJwt: {
  secret: required("ADMIN_JWT_SECRET"),
  expiresIn: optional("ADMIN_JWT_EXPIRES_IN", "8h"),
   },

  internal: {
    secret: required("INTERNAL_API_SECRET"),
  },

  cors: {
      origins: required("CORS_ORIGINS").split(",").map((o) => o.trim()),
  },

  meta: {
    appId: optional("META_APP_ID", ""),
    appSecret: optional("META_APP_SECRET", ""),

    webhookVerifyToken: required("META_WEBHOOK_VERIFY_TOKEN"),
    redirectUri: optional("META_REDIRECT_URI", "http://localhost:3001/v1/instagram/oauth/callback"),
  },

  anthropic: {
    apiKey: optional("ANTHROPIC_API_KEY", ""),
    model: optional("ANTHROPIC_MODEL", "claude-sonnet-4-6"),
  },

  // Keep OpenAI key optional for backwards compat
  openai: {
    apiKey: optional("OPENAI_API_KEY", ""),
  },

  razorpay: {
    keyId: optional("RAZORPAY_KEY_ID", ""),
    keySecret: optional("RAZORPAY_KEY_SECRET", ""),
    webhookSecret: optional("RAZORPAY_WEBHOOK_SECRET", ""),
  },

  stripe: {
    secretKey: optional("STRIPE_SECRET_KEY", ""),
    webhookSecret: optional("STRIPE_WEBHOOK_SECRET", ""),
    publishableKey: optional("STRIPE_PUBLISHABLE_KEY", ""),
  },

  email: {
    host: optional("SMTP_HOST", "smtp.resend.com"),
    port: parseInt(optional("SMTP_PORT", "465"), 10),
    secure: optional("SMTP_SECURE", "true") === "true",
    user: optional("SMTP_USER", "resend"),
    pass: optional("SMTP_PASS", ""),
    from: optional("EMAIL_FROM", "noreply@driplink.in"),
    fromName: optional("EMAIL_FROM_NAME", "DripLink"),
  },

  whatsapp: {
    // Meta Cloud API / any WABA provider
    apiUrl: optional("WHATSAPP_API_URL", "https://graph.facebook.com/v20.0"),
    phoneNumberId: optional("WHATSAPP_PHONE_NUMBER_ID", ""),
    accessToken: optional("WHATSAPP_ACCESS_TOKEN", ""),
    // Twilio WhatsApp alternative
    twilioAccountSid: optional("TWILIO_ACCOUNT_SID", ""),
    twilioAuthToken: optional("TWILIO_AUTH_TOKEN", ""),
    twilioWhatsappFrom: optional("TWILIO_WHATSAPP_FROM", ""),
    provider: optional("WHATSAPP_PROVIDER", "meta") as "meta" | "twilio",
  },

  redis: {
    url: optional("REDIS_URL", "redis://localhost:6379"),
    ttl: {
      short: parseInt(optional("REDIS_TTL_SHORT", "300"), 10),   // 5 min
      medium: parseInt(optional("REDIS_TTL_MEDIUM", "1800"), 10), // 30 min
      long: parseInt(optional("REDIS_TTL_LONG", "86400"), 10),   // 24 hr
    },
  },

  rateLimit: {
    windowMs: parseInt(optional("RATE_LIMIT_WINDOW_MS", "900000"), 10),
    maxRequests: parseInt(optional("RATE_LIMIT_MAX_REQUESTS", "100"), 10),
    authMax: parseInt(optional("AUTH_RATE_LIMIT_MAX", "10"), 10),
  },

  upload: {
    maxFileSizeMb: parseInt(optional("MAX_FILE_SIZE_MB", "5"), 10),
    dest: optional("UPLOAD_DEST", "uploads/"),
  },

  log: {
    level: optional("LOG_LEVEL", "info") as "fatal" | "error" | "warn" | "info" | "debug" | "trace",
  },

  isProd: () => config.env === "production",
  isDev: () => config.env === "development",
};

/**
 * Call this once at server startup (in server.ts).
 * Validates that every key required for production is present.
 * Throws immediately with a clear message — better to crash at boot
 * than to silently fail mid-request for a real paying user.
 *
 * Keys that have their own runtime guards (Anthropic, Email, WhatsApp)
 * are intentionally excluded — they degrade gracefully, not fatally.
 */
export function validateProductionEnv(): void {
  if (!config.isProd()) return; // Only enforce in production

  const missing: string[] = [];

  function need(key: string): void {
    if (!process.env[key]) missing.push(key);
  }

  // ── Payments ─────────────────────────────────────────────────────────────
  // India users → Razorpay. International users → Stripe.
  // Both must be present — you can't predict which provider a user will hit.
  need("RAZORPAY_KEY_ID");
  need("RAZORPAY_KEY_SECRET");
  need("RAZORPAY_WEBHOOK_SECRET");
  need("STRIPE_SECRET_KEY");
  need("STRIPE_WEBHOOK_SECRET");
  need("STRIPE_PUBLISHABLE_KEY");

  // ── Instagram / Meta ─────────────────────────────────────────────────────
  // Required for OAuth connect flow and webhook verification.
  need("META_APP_ID");
  need("META_APP_SECRET");

  // ── Frontend URL ─────────────────────────────────────────────────────────
  // Used in referral links, email CTAs, CORS. Defaults to localhost which
  // would silently send users to the wrong place in production.
  need("FRONTEND_URL");

  if (missing.length > 0) {
    throw new Error(
      `\n\n🚨 Server refused to start — missing production environment variables:\n` +
      missing.map((k) => `   ✗ ${k}`).join("\n") +
      `\n\nSet these in your .env or deployment secrets and restart.\n`
    );
  }
}