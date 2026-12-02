/**
 * src/lib/api.ts
 *
 * Typed fetch wrapper for the DripLink backend API.
 * Uses the Supabase session token for authentication.
 *
 * Place at: src/lib/api.ts
 */

import { createClient } from "@/lib/supabase/client";

const BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/v1";

// Proxy base for admin calls — goes through Next.js API route
// which reads the HttpOnly cookie server-side
const ADMIN_PROXY_BASE = "/api/admin/proxy";

async function getToken(): Promise<string | null> {
  const supabase = createClient();
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

type FetchOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  admin?: boolean;
  signal?: AbortSignal;
};

let redirecting2FA = false;

export async function apiFetch<T = unknown>(
  path: string,
  opts: FetchOptions = {}
): Promise<{ data: T | null; error: string | null; status: number }> {

  let url: string;
  let headers: Record<string, string> = { "Content-Type": "application/json" };

  if (opts.admin) {
    // Admin calls go through the Next.js proxy — no token in JS at all.
    // The proxy reads the HttpOnly cookie and adds Authorization server-side.
    url = `${ADMIN_PROXY_BASE}${path}`;
    // credentials: "include" ensures cookies are sent to the proxy route
  } else {
    // Regular user calls go directly to the backend with Supabase token
    const token = await getToken();
    url = `${BASE}${path}`;
    if (token) headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(url, {
    method: opts.method ?? "GET",
    headers,
    credentials: opts.admin ? "include" : "same-origin",
    ...(opts.body !== undefined ? { body: JSON.stringify(opts.body) } : {}),
    signal: opts.signal,
  });

  const json = await res.json().catch(() => ({}));

  if (!res.ok) {
    if (
      !opts.admin &&
      res.status === 401 &&
      json?.code === "TWO_FACTOR_REQUIRED"
    ) {
      if (typeof window !== "undefined" && !redirecting2FA) {
        redirecting2FA = true;
        const current = window.location.pathname + window.location.search;
        window.location.href = `/login?mode=2fa&redirectedFrom=${encodeURIComponent(current)}`;
      }
      return { data: null, error: "2FA verification required", status: 401 };
    }

    const msg =
      json?.error?.message ?? json?.message ?? `Request failed (${res.status})`;
    return { data: null, error: msg, status: res.status };
  }

  return { data: (json.data ?? json) as T, error: null, status: res.status };
}

// ── Typed API helpers ─────────────────────────────────────────────────────────

export const api = {

    // Analytics
  analyticsOverview: () => apiFetch<any>("/analytics/overview"),
  analyticsTimeline: (range: string) => apiFetch<any>(`/analytics/timeline?range=${range}`),
  analyticsTopPosts: () => apiFetch<any[]>("/analytics/top-posts"),
  analyticsTrafficSources: () => apiFetch<any[]>("/analytics/traffic-sources"),

  // Automations
  automationsList: () => apiFetch<any>("/automations"),
  automationCreate: (body: any) => apiFetch<any>("/automations", { method: "POST", body }),
  automationUpdate: (id: string, body: any) => apiFetch<any>(`/automations/${id}`, { method: "PATCH", body }),
  automationToggle: (id: string) => apiFetch<any>(`/automations/${id}/toggle`, { method: "POST" }),
  automationDuplicate: (id: string) => apiFetch<any>(`/automations/${id}/duplicate`, { method: "POST" }),
  automationDelete: (id: string) => apiFetch(`/automations/${id}`, { method: "DELETE" }),

  // AI Concierge
  aiKnowledgeBase: () => apiFetch<any>("/ai/knowledge-base"),
  aiSaveKnowledgeBase: (body: any) => apiFetch<any>("/ai/knowledge-base", { method: "PUT", body }),
  aiUpdateSettings: (body: any) => apiFetch<any>("/ai/settings", { method: "PATCH", body }),
  aiTestReply: (body: { question: string }) => apiFetch<any>("/ai/test-reply", { method: "POST", body }),
  aiConversations: (params?: string) => apiFetch<any>(`/ai/conversations${params ? `?${params}` : ""}`),
  aiSendReply: (id: string, body: { message: string }) => apiFetch<any>(`/ai/conversations/${id}/reply`, { method: "POST", body }),
  aiUsage: () => apiFetch<any>("/ai/usage"),

  // Leads
  leadsList: (params?: string) => apiFetch<any>(`/leads${params ? `?${params}` : ""}`),
  leadsUpdateStatus: (id: string, body: any) => apiFetch<any>(`/leads/${id}`, { method: "PATCH", body }),
  leadsExport: () => apiFetch<string>("/leads/export"),

  // Bio
  bioGet: () => apiFetch<any>("/bio"),
  bioSave: (body: any) => apiFetch<any>("/bio", { method: "PUT", body }),
  bioAddLink: (body: any) => apiFetch<any>("/bio/links", { method: "POST", body }),
  bioUpdateLink: (linkId: string, body: any) => apiFetch<any>(`/bio/links/${linkId}`, { method: "PATCH", body }),
  bioReorderLinks: (body: { ordered_ids: string[] }) => apiFetch<any>("/bio/links/reorder", { method: "POST", body }),
  bioDeleteLink: (linkId: string) => apiFetch(`/bio/links/${linkId}`, { method: "DELETE" }),
  bioDomainRequestToken: (domain: string) => apiFetch<{ token: string; txtRecord: string }>("/bio/domain/verify-token", { method: "POST", body: { domain } }),
  bioDomainCheck: () => apiFetch<{ verified: boolean; domain: string }>("/bio/domain/check"),

  // Comments
  commentsList: (params?: string) => apiFetch<any>(`/comments${params ? `?${params}` : ""}`),
  commentsSummary: () => apiFetch<any>("/comments/summary"),
  commentsLike: (id: string) => apiFetch<any>(`/comments/${id}/like`, { method: "POST" }),
  commentsHide: (id: string) => apiFetch(`/comments/${id}/hide`, { method: "POST" }),
  commentsTriggerDM: (id: string) => apiFetch<any>(`/comments/${id}/trigger-dm`, { method: "POST" }),
  commentsRulesList: () => apiFetch<any>("/comments/rules"),
  commentsRulesCreate: (body: any) => apiFetch<any>("/comments/rules", { method: "POST", body }),
  commentsRulesUpdate: (ruleId: string, body: any) => apiFetch<any>(`/comments/rules/${ruleId}`, { method: "PATCH", body }),
  commentsRulesDelete: (ruleId: string) => apiFetch(`/comments/rules/${ruleId}`, { method: "DELETE" }),

  // Reports
  reportsList: () => apiFetch<any>("/reports"),
  reportsCreate: (body: any) => apiFetch<any>("/reports", { method: "POST", body }),
  reportsShare: (id: string) => apiFetch<any>(`/reports/${id}/share`, { method: "POST" }),
  reportsDelete: (id: string) => apiFetch(`/reports/${id}`, { method: "DELETE" }),

  // Payments
  detectProvider: () => apiFetch<{ country: string; provider: "razorpay" | "stripe" }>("/payments/detect-provider"),
  createOrder: (body: { plan: string; coupon_code?: string; billing_country?: string; billing_cycle?: "monthly" | "annual"; referral_coins_to_use?: number }) =>
    apiFetch<any>("/payments/create-order", { method: "POST", body }),
  verifyRazorpay: (body: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) =>
    apiFetch<{ activated: boolean }>("/payments/verify-razorpay", { method: "POST", body }),
  pauseSubscription: (reason?: string) =>
    apiFetch("/payments/subscription/pause", { method: "PATCH", body: { reason } }),
  resumeSubscription: () => apiFetch("/payments/subscription/resume", { method: "PATCH" }),
  cancelSubscription: (reason?: string) =>
    apiFetch("/payments/subscription", { method: "DELETE", body: { reason } }),
  subscriptionHistory: () => apiFetch<any[]>("/payments/subscription/history"),

  // Coupons
  validateCoupon: (body: { code: string; plan: string; amount: number; country: string }) =>
    apiFetch<any>("/coupons/validate", { method: "POST", body }),
  availableCoupons: () => apiFetch<any[]>("/coupons/available"),
  couponHistory: () => apiFetch<any>("/coupons/history"),

  // Referrals
  myReferrals: () => apiFetch<any>("/referrals/me"),
  referralWallet: () => apiFetch<any>("/referrals/wallet"),
  trackReferralClick: (code: string) =>
    apiFetch("/referrals/track-click", { method: "POST", body: { code } }),
  linkReferred: (referral_code: string) =>
    apiFetch("/referrals/link-referred", { method: "POST", body: { referral_code } }),

  // Team
  teamMembers: () => apiFetch<any[]>("/team"),
  inviteTeamMember: (body: { email: string; role: string }) =>
    apiFetch("/team/invite", { method: "POST", body }),
  acceptTeamInvite: (token: string) =>
    apiFetch("/team/accept", { method: "POST", body: { token } }),
  removeTeamMember: (id: string) => apiFetch(`/team/${id}`, { method: "DELETE" }),
  updateMemberRole: (id: string, role: string) =>
    apiFetch(`/team/${id}/role`, { method: "PATCH", body: { role } }),

  // Security
  loginHistory: () => apiFetch<any>("/security/login-history"),
  activeSessions: () => apiFetch<any[]>("/security/sessions"),
  revokeAllSessions: () => apiFetch("/security/sessions/all", { method: "DELETE" }),
  setup2FA: () => apiFetch<{ secret: string; uri: string; qr_code_data: string }>("/security/2fa/setup"),
  enable2FA: (code: string) => apiFetch("/security/2fa/enable", { method: "POST", body: { code } }),
  disable2FA: (code: string) => apiFetch("/security/2fa", { method: "DELETE", body: { code } }),
  twoFAStatus: () => apiFetch<{ enabled: boolean }>("/security/2fa/status"),
  verify2FA: (code: string) => apiFetch<{ verified: boolean }>("/security/2fa/verify", { method: "POST", body: { code } }),
  clearSession: () => apiFetch("/security/signout", { method: "POST" }),

  // Support
  supportTickets: () => apiFetch<any>("/support"),
  getTicketDetail: (id: string) => apiFetch<any>(`/support/${id}`),
  replyToTicket: (id: string, body: { body: string }) =>
    apiFetch(`/support/${id}/reply`, { method: "POST", body }),
  createTicket: (body: { type: string; subject: string; description: string; priority?: string }) =>
    apiFetch("/support", { method: "POST", body }),

  // Billing history
  invoices: () => apiFetch<any>("/billing/invoices"),
  
  //notification
  notificationPreferences: () => apiFetch<any>("/notifications/preferences"),
  updateNotificationPreferences: (body: Partial<Record<string, boolean>>) =>
    apiFetch("/notifications/preferences", { method: "PATCH", body }),

  // Profile
  usage: () => apiFetch<any>("/profile/usage"),
  updateProfile: (body: { display_name?: string; website?: string | null; avatar_url?: string | null }) =>
    apiFetch("/profile/me", { method: "PATCH", body }),
  deleteAccount: () => apiFetch("/profile/me", { method: "DELETE" }),
  changePassword: (current_password: string, new_password: string) =>
    apiFetch("/profile/change-password", { method: "POST", body: { current_password, new_password } }),

  // Instagram
  instagramAccounts: () => apiFetch<any[]>("/instagram/accounts"),
  instagramConnect: (body: { ig_username: string; follower_count?: number; ig_user_id?: string }) =>
    apiFetch("/instagram/accounts", { method: "POST", body }),
  instagramDisconnect: (accountId: string) =>
    apiFetch(`/instagram/accounts/${accountId}`, { method: "DELETE" }),
  instagramUpdate: (accountId: string, body: { follower_count?: number; is_primary?: boolean }) =>
    apiFetch(`/instagram/accounts/${accountId}`, { method: "PATCH", body }),
  instagramOAuthUrl: () => apiFetch<{ url: string }>("/instagram/oauth/url"),

 // language
  updateLanguage: (language: string) =>
  apiFetch("/profile/language", { method: "PATCH", body: { language } }),

  // Admin
  admin: {
      // Login and logout go to Next.js API routes (not the proxy)
      // because login sets the HttpOnly cookie and logout clears it
      login: async (email: string, password: string) => {
        const res = await fetch("/api/admin/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ email, password }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          return { data: null, error: json?.error?.message ?? "Login failed", status: res.status };
        }
        return { data: json as { token: string; expiresAt: string; admin: any; adminName: string }, error: null, status: res.status };
      },
      logout: async () => {
        const res = await fetch("/api/admin/logout", {
          method: "POST",
          credentials: "include",
        });
        const json = await res.json().catch(() => ({}));
        return { data: json, error: null, status: res.status };
      },
    config: () => apiFetch<any>("/admin/config", { admin: true }),
    updateConfig: (key: string, value: unknown) =>
      apiFetch(`/admin/config/${key}`, { method: "PUT", body: { value }, admin: true }),
    users: (params?: string) => apiFetch<any>(`/admin/users${params ? `?${params}` : ""}`, { admin: true }),
    userDetail: (id: string) => apiFetch<any>(`/admin/users/${id}`, { admin: true }),
    updateUser: (id: string, body: any) =>
      apiFetch(`/admin/users/${id}`, { method: "PATCH", body, admin: true }),
    suspendUser: (id: string, reason: string) =>
      apiFetch(`/admin/users/${id}/suspend`, { method: "POST", body: { reason }, admin: true }),
    unsuspendUser: (id: string) =>
      apiFetch(`/admin/users/${id}/unsuspend`, { method: "POST", admin: true }),
    coupons: (params?: string) => apiFetch<any>(`/admin/coupons${params ? `?${params}` : ""}`, { admin: true }),
    createCoupon: (body: any) => apiFetch("/admin/coupons", { method: "POST", body, admin: true }),
    updateCoupon: (id: string, body: any) =>
      apiFetch(`/admin/coupons/${id}`, { method: "PATCH", body, admin: true }),
    deleteCoupon: (id: string) => apiFetch(`/admin/coupons/${id}`, { method: "DELETE", admin: true }),
    bulkCreateCoupons: (body: { count: number; template: { type: string; discount_value: number; expires_at?: string } }) =>
      apiFetch("/admin/coupons/bulk", { method: "POST", body, admin: true }),
    couponAnalytics: () => apiFetch<any>("/admin/coupons/analytics", { admin: true }),
    referrals: (params?: string) => apiFetch<any>(`/admin/referrals${params ? `?${params}` : ""}`, { admin: true }),
    flagFraud: (id: string, reason: string) =>
      apiFetch(`/admin/referrals/${id}/flag-fraud`, { method: "POST", body: { reason }, admin: true }),
    finance: () => apiFetch<any>("/admin/finance/overview", { admin: true }),
    churn: () => apiFetch<any>("/admin/finance/churn", { admin: true }),
    costs: (month?: string) =>
      apiFetch<any>(`/admin/costs/overview${month ? `?month=${month}` : ""}`, { admin: true }),
    costHistory: () => apiFetch<any[]>("/admin/costs/history", { admin: true }),
    reports: (period: "daily" | "weekly" | "monthly") =>
      apiFetch<any>(`/admin/reports/${period}`, { admin: true }),
    createAlert: (body: { level: string; category: string; title: string; message: string }) =>
      apiFetch("/admin/live-ops/alerts", { method: "POST", body, admin: true }),
    infraHealth: () => apiFetch<any>("/admin/infra/health", { admin: true }),
    infraLive: () => apiFetch<any>("/admin/infra/live", { admin: true }),
    infraScheduler: () => apiFetch<any>("/admin/infra/scheduler", { admin: true }),
    liveOps: () => apiFetch<any>("/admin/live-ops/dashboard", { admin: true }),
    alerts: () => apiFetch<any>("/admin/live-ops/alerts", { admin: true }),
    resolveAlert: (id: string) =>
      apiFetch(`/admin/live-ops/alerts/${id}/resolve`, { method: "PATCH", admin: true }),
    recentErrors: () => apiFetch<any>("/admin/live-ops/errors", { admin: true }),
    failedJobs: () => apiFetch<any[]>("/admin/queue/failed", { admin: true }),
    retryJob: (id: string) => apiFetch(`/admin/queue/retry/${id}`, { method: "POST", admin: true }),
    aiPrompts: () => apiFetch<any[]>("/admin/ai/prompts", { admin: true }),
    upsertPrompt: (body: any) => apiFetch("/admin/ai/prompts", { method: "PUT", body, admin: true }),
    auditLogs: () => apiFetch<any>("/admin/audit", { admin: true }),
    security: () => apiFetch<any>("/admin/security/overview", { admin: true }),
    updateIPBlacklist: (ips: string[]) =>
      apiFetch("/admin/security/ip-blacklist", { method: "PUT", body: { ips }, admin: true }),
    updateBlockedCountries: (countries: string[]) =>
      apiFetch("/admin/security/blocked-countries", { method: "PUT", body: { countries }, admin: true }),
    dbStats: () => apiFetch<any>("/admin/backup/db-stats", { admin: true }),
    exportUser: (id: string) => apiFetch<string>(`/admin/backup/export-user/${id}`, { admin: true }),
    automationRules: () => apiFetch<any[]>("/admin/automation-rules", { admin: true }),
    upsertRule: (body: any) =>
      apiFetch("/admin/automation-rules", { method: "PUT", body, admin: true }),
    deleteRule: (id: string) =>
      apiFetch(`/admin/automation-rules/${id}`, { method: "DELETE", admin: true }),
 
    // support tickets 
    supportStats: () =>
      apiFetch<any>("/admin/support/tickets/stats", { admin: true }),
    supportTickets: (params?: string) =>
      apiFetch<any>(`/admin/support/tickets${params ? `?${params}` : ""}`, { admin: true }),
    supportTicketDetail: (id: string) =>
      apiFetch<any>(`/admin/support/tickets/${id}`, { admin: true }),
    updateTicketStatus: (id: string, body: { status: string; admin_notes?: string }) =>
      apiFetch(`/admin/support/tickets/${id}/status`, { method: "PATCH", body, admin: true }),
    replyToTicket: (id: string, body: { body: string; is_resolution: boolean }) =>
      apiFetch(`/admin/support/tickets/${id}/reply`, { method: "POST", body, admin: true }),

    // ── Admin Team Management ───────────────────────────────────────────────
    // teamMembers() at top level calls /team (user-facing). These call /admin/team (admin-only).
    adminTeam: () =>
      apiFetch<any[]>("/admin/team", { admin: true }),
    createAdminUser: (body: { email: string; password: string; display_name: string; role: "super_admin" | "support_admin" | "finance_admin" }) =>
      apiFetch("/admin/team", { method: "POST", body, admin: true }),
    updateAdminUser: (id: string, body: { role?: "super_admin" | "support_admin" | "finance_admin"; is_active?: boolean }) =>
      apiFetch(`/admin/team/${id}`, { method: "PATCH", body, admin: true }),
    deleteAdminUser: (id: string) =>
      apiFetch(`/admin/team/${id}`, { method: "DELETE", admin: true }),

    // DripIQ
    dripiqStats: () => apiFetch<any>("/admin/dripiq/stats", { admin: true }),
    dripiqFinance: () => apiFetch<any>("/admin/dripiq/finance", { admin: true }),
    dripiqUserDetail: (userId: string) =>
      apiFetch<any>(`/admin/dripiq/users/${userId}`, { admin: true }),
    dripiqGrantCoins: (userId: string, body: { grant_drip_iq_coins?: number; grant_campaign_coins?: number }) =>
      apiFetch(`/admin/dripiq/users/${userId}/grant-coins`, { method: "POST", body, admin: true }),
    dripiqAICosts: () => apiFetch<any>("/admin/dripiq/ai-costs", { admin: true }),
    dripiqUsers: (filter: string, search?: string) =>
      apiFetch<any>(`/admin/dripiq/users?filter=${filter}${search ? `&search=${encodeURIComponent(search)}` : ""}`, { admin: true }),
  },

    // ── DripIQ ────────────────────────────────────────────────────────────────────
  dripIQ: {
    settings: () => apiFetch<any>("/drip-iq/settings"),
    saveSettings: (body: any) => apiFetch("/drip-iq/settings", { method: "PUT", body }),
    dashboard: () => apiFetch<any>("/drip-iq/dashboard"),
    leads: (params?: string) => apiFetch<any>(`/drip-iq/leads${params ? `?${params}` : ""}`),
    coins: () => apiFetch<any>("/drip-iq/coins"),
    buyCoins: (body: { coins: number; billing_country?: string }) =>
      apiFetch<any>("/drip-iq/coins/buy", { method: "POST", body }),
    verifyRazorpay: (body: any) =>
      apiFetch<any>("/drip-iq/coins/verify-razorpay", { method: "POST", body }),
  },

  // ── Campaign Generator ────────────────────────────────────────────────────────
  campaigns: {
    generate: (body: { description: string; ig_account_id?: string }) =>
      apiFetch<any>("/campaigns/generate", { method: "POST", body }),
    apply: (id: string, body?: { ig_account_id?: string }) =>
      apiFetch<any>(`/campaigns/${id}/apply`, { method: "POST", body: body ?? {} }),
    list: (params?: string) => apiFetch<any>(`/campaigns${params ? `?${params}` : ""}`),
    get: (id: string) => apiFetch<any>(`/campaigns/${id}`),
    discard: (id: string) => apiFetch(`/campaigns/${id}`, { method: "DELETE" }),
    coins: () => apiFetch<any>("/campaigns/coins"),
    buyCoins: (body: { coins: number; billing_country?: string }) =>
      apiFetch<any>("/campaigns/coins/buy", { method: "POST", body }),
    verifyRazorpay: (body: any) =>
      apiFetch<any>("/campaigns/coins/verify-razorpay", { method: "POST", body }),
  },
};
