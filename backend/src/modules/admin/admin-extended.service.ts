import { supabaseAdmin } from "../../config/supabase";
import { AppError } from "../../common/utils/errors";
import { logger } from "../../config/logger";
import { cache } from "../../config/redis";
import { emailService } from "../../common/services/email.service";
import { config } from "../../config/index";
import { buildRange, buildPagination } from "../../common/utils/pagination";

// ── Cost Analytics ──────────────────────────────────────────────────────────
// Tracks per-service costs for profit calculation

// Approximate costs — update these based on your actual contracts
const COST_CONSTANTS = {
  claude_per_1k_input_tokens: 0.003,   // $0.003 per 1K input tokens (Sonnet)
  claude_per_1k_output_tokens: 0.015,  // $0.015 per 1K output tokens
  email_per_send: 0.000015,            // $0.015 per 1000 (Resend pricing)
  whatsapp_per_message: 0.005,         // $0.005 per message (Meta Cloud API)
  razorpay_fee_pct: 0.02,              // 2% + GST
  stripe_fee_pct: 0.029,               // 2.9% + $0.30
  stripe_fee_fixed: 0.30,
};

export async function getCostAnalytics(month?: string) {
  const targetMonth = month ?? new Date().toISOString().slice(0, 7);
  const monthStart = `${targetMonth}-01T00:00:00.000Z`;
  const monthEnd = new Date(new Date(monthStart).setMonth(new Date(monthStart).getMonth() + 1)).toISOString();

  // AI usage from usage_counters (ai_replies_sent)
  const { data: usage } = await supabaseAdmin
    .from("usage_counters")
    .select("ai_replies_sent")
    .gte("month", targetMonth)
    .lte("month", targetMonth);

  const totalAiReplies = (usage ?? []).reduce((s, r) => s + r.ai_replies_sent, 0);
  // Estimate: avg 200 input + 200 output tokens per reply
  const claudeCostUSD = totalAiReplies * ((200 * COST_CONSTANTS.claude_per_1k_input_tokens / 1000) + (200 * COST_CONSTANTS.claude_per_1k_output_tokens / 1000));

  // Payment gateway fees from invoices
  const { data: invoices } = await supabaseAdmin
    .from("invoices")
    .select("amount, currency, provider")
    .eq("status", "paid")
    .gte("created_at", monthStart)
    .lt("created_at", monthEnd);

  let razorpayFees = 0;
  let stripeFees = 0;

  for (const inv of invoices ?? []) {
    const amountUSD = inv.currency === "INR" ? inv.amount / 100 / 83 : inv.amount / 100;
    if (inv.provider === "razorpay") {
      razorpayFees += (inv.amount / 100) * COST_CONSTANTS.razorpay_fee_pct; // INR
    } else if (inv.provider === "stripe") {
      stripeFees += amountUSD * COST_CONSTANTS.stripe_fee_pct + COST_CONSTANTS.stripe_fee_fixed; // USD
    }
  }

  // Email cost estimate from payment_reminders + support tickets
  const { count: emailsSent } = await supabaseAdmin
    .from("payment_reminders")
    .select("*", { count: "exact", head: true })
    .eq("status", "sent")
    .in("channel", ["email", "both"])
    .gte("created_at", monthStart)
    .lt("created_at", monthEnd);

  const emailCostUSD = (emailsSent ?? 0) * COST_CONSTANTS.email_per_send;

  // WhatsApp cost estimate
  const { count: waSent } = await supabaseAdmin
    .from("payment_reminders")
    .select("*", { count: "exact", head: true })
    .eq("status", "sent")
    .in("channel", ["whatsapp", "both"])
    .gte("created_at", monthStart)
    .lt("created_at", monthEnd);

  const whatsappCostUSD = (waSent ?? 0) * COST_CONSTANTS.whatsapp_per_message;

  // Total revenue (for profit calculation)
  const totalRevenueINR = (invoices ?? [])
    .filter((i) => i.currency === "INR")
    .reduce((s, i) => s + i.amount / 100, 0);
  const totalRevenueUSD = (invoices ?? [])
    .filter((i) => i.currency !== "INR")
    .reduce((s, i) => s + i.amount / 100, 0);

  const totalRevenueUSDEquiv = totalRevenueINR / 83 + totalRevenueUSD;
  const totalCostsUSD = claudeCostUSD + emailCostUSD + whatsappCostUSD + razorpayFees / 83 + stripeFees;
  const grossProfitUSD = totalRevenueUSDEquiv - totalCostsUSD;

  return {
    month: targetMonth,
    revenue: {
      inr: Math.round(totalRevenueINR),
      usd: Math.round(totalRevenueUSD * 100) / 100,
      usd_equivalent: Math.round(totalRevenueUSDEquiv * 100) / 100,
    },
    costs: {
      claude_ai_usd: Math.round(claudeCostUSD * 100) / 100,
      email_usd: Math.round(emailCostUSD * 100) / 100,
      whatsapp_usd: Math.round(whatsappCostUSD * 100) / 100,
      razorpay_fees_inr: Math.round(razorpayFees * 100) / 100,
      stripe_fees_usd: Math.round(stripeFees * 100) / 100,
      total_usd: Math.round(totalCostsUSD * 100) / 100,
    },
    profit: {
      gross_usd: Math.round(grossProfitUSD * 100) / 100,
      margin_pct: totalRevenueUSDEquiv > 0 ? Math.round((grossProfitUSD / totalRevenueUSDEquiv) * 100) : 0,
    },
    ai_usage: {
      replies_sent: totalAiReplies,
      estimated_tokens: totalAiReplies * 400,
    },
    reminders: {
      emails_sent: emailsSent ?? 0,
      whatsapp_sent: waSent ?? 0,
    },
  };
}

// ── Founder Reports ─────────────────────────────────────────────────────────

export async function generateFounderReport(period: "daily" | "weekly" | "monthly"): Promise<object> {
  const now = new Date();
  let startDate: Date;

  if (period === "daily") startDate = new Date(now.getTime() - 24 * 3600 * 1000);
  else if (period === "weekly") startDate = new Date(now.getTime() - 7 * 24 * 3600 * 1000);
  else startDate = new Date(now.getFullYear(), now.getMonth(), 1);

  const since = startDate.toISOString();
  const month = now.toISOString().slice(0, 7);

  const [
    newUsers, paidUsers, cancelledSubs, invoicesResult,
    failedPayments, aiReplies, dmsResult, leadsResult,
    infraHealth, costData,
  ] = await Promise.all([
    supabaseAdmin.from("profiles").select("id", { count: "exact", head: true }).gte("created_at", since),
    supabaseAdmin.from("profiles").select("id", { count: "exact", head: true }).neq("plan", "free").eq("subscription_status", "active"),
    supabaseAdmin.from("subscription_events").select("id", { count: "exact", head: true }).eq("event_type", "cancelled").gte("created_at", since),
    supabaseAdmin.from("invoices").select("amount, currency").eq("status", "paid").gte("created_at", since),
    supabaseAdmin.from("payment_orders").select("id", { count: "exact", head: true }).eq("status", "failed").gte("created_at", since),
    supabaseAdmin.from("usage_counters").select("ai_replies_sent").eq("month", month),
    supabaseAdmin.from("analytics_events").select("id", { count: "exact", head: true }).eq("event_type", "dm_sent").gte("created_at", since),
    supabaseAdmin.from("analytics_events").select("id", { count: "exact", head: true }).eq("event_type", "lead_captured").gte("created_at", since),
    getInfraHealthSummary(),
    getCostAnalytics(month),
  ]);

  const revenue = (invoicesResult.data ?? []).reduce((s, inv) => s + (inv.currency === "INR" ? inv.amount / 100 / 83 : inv.amount / 100), 0);
  const aiRepliesTotal = (aiReplies.data ?? []).reduce((s, u) => s + u.ai_replies_sent, 0);

  const report = {
    period,
    generated_at: now.toISOString(),
    date_range: { from: since, to: now.toISOString() },
    growth: {
      new_signups: newUsers.count ?? 0,
      total_paid_subscribers: paidUsers.count ?? 0,
      cancellations: cancelledSubs.count ?? 0,
    },
    revenue: {
      period_usd: Math.round(revenue * 100) / 100,
      failed_payments: failedPayments.count ?? 0,
    },
    product: {
      dms_sent: dmsResult.count ?? 0,
      leads_captured: leadsResult.count ?? 0,
      ai_replies: aiRepliesTotal,
    },
    costs: (costData as any).costs,
    profit: (costData as any).profit,
    infrastructure: infraHealth,
    recommendations: generateRecommendations({
      newUsers: newUsers.count ?? 0,
      cancellations: cancelledSubs.count ?? 0,
      failedPayments: failedPayments.count ?? 0,
      infraStatus: infraHealth.overall,
    }),
  };

  return report;
}

function generateRecommendations(data: {
  newUsers: number;
  cancellations: number;
  failedPayments: number;
  infraStatus: string;
}): string[] {
  const recs: string[] = [];

  if (data.failedPayments > 5) {
    recs.push(`⚠️ ${data.failedPayments} failed payments detected — check Razorpay/Stripe dashboard for patterns`);
  }
  if (data.cancellations > 3) {
    recs.push(`📉 ${data.cancellations} cancellations — consider exit survey or retention discount`);
  }
  if (data.newUsers > 50) {
    recs.push(`🚀 Strong signup momentum (${data.newUsers} new users) — consider upsell campaigns`);
  }
  if (data.infraStatus !== "ok") {
    recs.push("🔴 Infrastructure health degraded — check logs immediately");
  }
  if (recs.length === 0) {
    recs.push("✅ All metrics look healthy — no immediate action required");
  }

  return recs;
}

async function getInfraHealthSummary(): Promise<{ overall: string; database: string; redis: string }> {
  try {
    const dbStart = Date.now();
    await supabaseAdmin.from("profiles").select("id", { count: "exact", head: true }).limit(1);
    const dbOk = Date.now() - dbStart < 2000;

    let redisOk = false;
    try {
      const { getRedis } = await import("../../config/redis.js");
      await getRedis().ping();
      redisOk = true;
    } catch {}

    const overall = dbOk && redisOk ? "ok" : "degraded";
    return { overall, database: dbOk ? "ok" : "down", redis: redisOk ? "ok" : "down" };
  } catch {
    return { overall: "unknown", database: "unknown", redis: "unknown" };
  }
}

// ── Security Center ─────────────────────────────────────────────────────────

export async function getSecurityCenter() {
  // IP blacklist from platform_config
  const { data: blacklistConfig } = await supabaseAdmin
    .from("platform_config")
    .select("value")
    .eq("key", "ip_blacklist")
    .single();

  const { data: blockedCountries } = await supabaseAdmin
    .from("platform_config")
    .select("value")
    .eq("key", "blocked_countries")
    .single();

  // Recent suspicious login activity (multiple failed attempts)
  const { data: failedLogins } = await supabaseAdmin
    .from("login_history")
    .select("ip_address, user_id, country, created_at")
    .eq("success", false)
    .gte("created_at", new Date(Date.now() - 24 * 3600 * 1000).toISOString())
    .order("created_at", { ascending: false })
    .limit(100);

  // Group by IP to find brute-force attempts
  const ipCounts: Record<string, number> = {};
  for (const log of failedLogins ?? []) {
    if (log.ip_address) ipCounts[log.ip_address] = (ipCounts[log.ip_address] ?? 0) + 1;
  }
  const suspiciousIPs = Object.entries(ipCounts)
    .filter(([, count]) => count >= 3)
    .sort((a, b) => b[1] - a[1])
    .map(([ip, attempts]) => ({ ip, attempts }));

  // Trial abuse detection: same IP registered multiple accounts
  const { data: recentSignups } = await supabaseAdmin
    .from("login_history")
    .select("ip_address, user_id")
    .eq("success", true)
    .gte("created_at", new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString());

  const ipUserMap: Record<string, Set<string>> = {};
  for (const s of recentSignups ?? []) {
    if (s.ip_address) {
      if (!ipUserMap[s.ip_address]) ipUserMap[s.ip_address] = new Set();
      ipUserMap[s.ip_address].add(s.user_id);
    }
  }
  const potentialAbuse = Object.entries(ipUserMap)
    .filter(([, users]) => users.size >= 3)
    .map(([ip, users]) => ({ ip, account_count: users.size }));

  return {
    ip_blacklist: blacklistConfig?.value ?? [],
    blocked_countries: blockedCountries?.value ?? [],
    suspicious_ips_last_24h: suspiciousIPs,
    potential_trial_abuse: potentialAbuse,
    summary: {
      suspicious_ips: suspiciousIPs.length,
      potential_abuse_ips: potentialAbuse.length,
      failed_logins_24h: (failedLogins ?? []).length,
    },
  };
}

export async function updateIPBlacklist(ips: string[], adminId: string): Promise<void> {
  await supabaseAdmin.from("platform_config").upsert({
    key: "ip_blacklist",
    value: ips,
    updated_by: adminId,
  });
}

export async function updateBlockedCountries(countries: string[], adminId: string): Promise<void> {
  await supabaseAdmin.from("platform_config").upsert({
    key: "blocked_countries",
    value: countries,
    updated_by: adminId,
  });
}

// ── Backup & Recovery ───────────────────────────────────────────────────────

export async function exportUserData(userId: string): Promise<object> {
  const [profile, automations, leads, analytics, bio, invoices, referrals] = await Promise.all([
    supabaseAdmin.from("profiles").select("*").eq("id", userId).single(),
    supabaseAdmin.from("automations").select("*").eq("user_id", userId),
    supabaseAdmin.from("leads").select("*").eq("user_id", userId),
    supabaseAdmin.from("analytics_events").select("*").eq("user_id", userId).limit(1000),
    supabaseAdmin.from("bio_pages").select("*, bio_links(*)").eq("user_id", userId).single(),
    supabaseAdmin.from("invoices").select("*").eq("user_id", userId),
    supabaseAdmin.from("referrals").select("*").eq("referrer_id", userId),
  ]);

  return {
    exported_at: new Date().toISOString(),
    user_id: userId,
    profile: profile.data,
    automations: automations.data ?? [],
    leads: leads.data ?? [],
    analytics_sample: analytics.data ?? [],
    bio_page: bio.data,
    invoices: invoices.data ?? [],
    referrals: referrals.data ?? [],
  };
}

export async function getDatabaseStats(): Promise<object> {
  const tables = [
    "profiles", "instagram_accounts", "automations", "dm_queue",
    "leads", "analytics_events", "ai_conversations", "support_tickets", "invoices",
  ];

  const stats: Record<string, number> = {};
  for (const table of tables) {
    const { count } = await supabaseAdmin
      .from(table as any)
      .select("*", { count: "exact", head: true });
    stats[table] = count ?? 0;
  }

  return {
    table_counts: stats,
    total_rows: Object.values(stats).reduce((s, n) => s + n, 0),
    snapshot_at: new Date().toISOString(),
  };
}

// ── Platform Automation Center ──────────────────────────────────────────────

export interface AutomationRule {
  id: string;
  name: string;
  trigger: string;
  condition?: string;
  action: string;
  is_active: boolean;
  last_triggered?: string;
}

// Stored in platform_config as JSON
export async function listAutomationRules(): Promise<AutomationRule[]> {
  const { data } = await supabaseAdmin
    .from("platform_config")
    .select("value")
    .eq("key", "automation_rules")
    .single();

  return (data?.value as AutomationRule[]) ?? [];
}

export async function upsertAutomationRule(rule: Omit<AutomationRule, "last_triggered">, adminId: string): Promise<void> {
  const existing = await listAutomationRules();
  const idx = existing.findIndex((r) => r.id === rule.id);
  if (idx >= 0) existing[idx] = { ...existing[idx], ...rule };
  else existing.push({ ...rule, last_triggered: undefined });

  await supabaseAdmin.from("platform_config").upsert({
    key: "automation_rules",
    value: existing,
    updated_by: adminId,
  });
}

export async function deleteAutomationRule(ruleId: string, adminId: string): Promise<void> {
  const existing = await listAutomationRules();
  const filtered = existing.filter((r) => r.id !== ruleId);
  await supabaseAdmin.from("platform_config").upsert({
    key: "automation_rules",
    value: filtered,
    updated_by: adminId,
  });
}

// ── Admin User Management ───────────────────────────────────────────────────
import bcrypt from "bcryptjs";

export async function listAdminUsers() {
  const { data, error } = await supabaseAdmin
    .from("admin_users")
    .select("id, email, display_name, role, is_active, last_login_at, created_at");
  if (error) throw new AppError(error.message, 500);
  return data ?? [];
}

export async function createAdminUser(
  email: string,
  password: string,
  displayName: string,
  role: "super_admin" | "support_admin" | "finance_admin",
  createdByAdminId: string
): Promise<object> {
  const passwordHash = await bcrypt.hash(password, 12);
  const { data, error } = await supabaseAdmin
    .from("admin_users")
    .insert({ email: email.toLowerCase(), password_hash: passwordHash, display_name: displayName, role, is_active: true })
    .select("id, email, display_name, role, created_at")
    .single();

  if (error) throw new AppError(error.message, 500);

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: createdByAdminId,
    action: "create_admin_user",
    entity_type: "admin_users",
    entity_id: data.id,
    after_state: { email, role },
  });

  return data;
}

export async function updateAdminUser(
  id: string,
  updates: { role?: "super_admin" | "support_admin" | "finance_admin"; is_active?: boolean }
) {
  const { data, error } = await supabaseAdmin
    .from("admin_users")
    .update(updates)
    .eq("id", id)
    .select("id, email, display_name, role, is_active, last_login_at, created_at")
    .single();
  if (error) throw new AppError(error.message, 500);
  return data;
}

export async function deleteAdminUser(id: string, deletedByAdminId: string) {
  const { error } = await supabaseAdmin
    .from("admin_users")
    .delete()
    .eq("id", id);
  if (error) throw new AppError(error.message, 500);

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: deletedByAdminId,
    action: "delete_admin_user",
    entity_type: "admin_users",
    entity_id: id,
  });

  return { deleted: true };
}