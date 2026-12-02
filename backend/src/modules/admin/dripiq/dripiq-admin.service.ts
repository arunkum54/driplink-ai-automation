import { supabaseAdmin } from "../../../config/supabase";
import { AppError } from "../../../common/utils/errors";
import { logger } from "../../../config/logger";
import { buildRange, buildPagination } from "../../../common/utils/pagination";
import type { AdminGrantCoinsDto } from "./dripiq-admin.dto";

// ── Finance ────────────────────────────────────────────────────────────────────

export async function getCoinRevenueOverview(monthStart: string, prevMonthStart: string, prevMonthEnd: string) {
  const [coinRevenueCurrent, coinRevenuePrev] = await Promise.all([
    supabaseAdmin
      .from("coin_purchases")
      .select("amount, currency, product, provider")
      .eq("status", "paid")
      .gte("created_at", monthStart),
    supabaseAdmin
      .from("coin_purchases")
      .select("amount, currency")
      .eq("status", "paid")
      .gte("created_at", prevMonthStart)
      .lte("created_at", prevMonthEnd),
  ]);

  const toINR = (rows: any[]) =>
    (rows ?? []).reduce((s, r) => s + (r.currency === "INR" ? r.amount : r.amount * 83), 0) / 100;

  const coinCurrentINR = toINR(coinRevenueCurrent.data ?? []);
  const coinPrevINR = toINR(coinRevenuePrev.data ?? []);

  const coinByProduct = (coinRevenueCurrent.data ?? []).reduce<Record<string, number>>((acc, r) => {
    acc[r.product] = (acc[r.product] ?? 0) + r.amount / 100;
    return acc;
  }, {});

  return {
    coin_revenue_inr: Math.round(coinCurrentINR),
    coin_prev_revenue_inr: Math.round(coinPrevINR),
    coin_revenue_by_product: coinByProduct,
  };
}

// ── User Detail ────────────────────────────────────────────────────────────────

export async function getUserDripIQDetail(userId: string) {
  const [coinPurchasesResult, leadStatsResult, profileResult] = await Promise.all([
    supabaseAdmin
      .from("coin_purchases")
      .select("product, coins, amount, currency, provider, status, created_at")
      .eq("user_id", userId)
      .eq("status", "paid")
      .order("created_at", { ascending: false })
      .limit(10),
    supabaseAdmin
      .from("lead_qual_sessions")
      .select("tier, status")
      .eq("user_id", userId),
    supabaseAdmin
      .from("profiles")
      .select("drip_iq_coins, campaign_coins")
      .eq("id", userId)
      .single(),
  ]);

  const leads = leadStatsResult.data ?? [];

  return {
    coins_balance: profileResult.data?.drip_iq_coins ?? 0,
    campaign_coins_balance: profileResult.data?.campaign_coins ?? 0,
    coin_purchases: coinPurchasesResult.data ?? [],
    lead_stats: {
      total: leads.filter((l) => l.status === "completed").length,
      hot: leads.filter((l) => l.tier === "hot").length,
      warm: leads.filter((l) => l.tier === "warm").length,
      cold: leads.filter((l) => l.tier === "cold").length,
      abandoned: leads.filter((l) => l.status === "abandoned").length,
    },
  };
}

// ── Grant Coins ────────────────────────────────────────────────────────────────

export async function grantCoinsToUser(userId: string, dto: AdminGrantCoinsDto, adminId: string) {
  if (dto.grant_drip_iq_coins) {
    await supabaseAdmin.rpc("add_drip_iq_coins", {
      p_user_id: userId,
      p_amount: dto.grant_drip_iq_coins,
    });
    logger.info({ userId, adminId, coins: dto.grant_drip_iq_coins }, "Admin granted DripIQ coins");
  }

  if (dto.grant_campaign_coins) {
    await supabaseAdmin.rpc("add_campaign_coins", {
      p_user_id: userId,
      p_amount: dto.grant_campaign_coins,
    });
    logger.info({ userId, adminId, coins: dto.grant_campaign_coins }, "Admin granted Campaign coins");
  }
}

// ── Platform DripIQ Stats ──────────────────────────────────────────────────────

export async function getDripIQPlatformStats() {
  const [
    totalSessions,
    completedSessions,
    abandonedSessions,
    hotLeads,
    warmLeads,
    coldLeads,
    totalCoinsPurchased,
    activeUsers,
  ] = await Promise.all([
    supabaseAdmin.from("lead_qual_sessions").select("id", { count: "exact", head: true }),
    supabaseAdmin.from("lead_qual_sessions").select("id", { count: "exact", head: true }).eq("status", "completed"),
    supabaseAdmin.from("lead_qual_sessions").select("id", { count: "exact", head: true }).eq("status", "abandoned"),
    supabaseAdmin.from("lead_qual_sessions").select("id", { count: "exact", head: true }).eq("tier", "hot"),
    supabaseAdmin.from("lead_qual_sessions").select("id", { count: "exact", head: true }).eq("tier", "warm"),
    supabaseAdmin.from("lead_qual_sessions").select("id", { count: "exact", head: true }).eq("tier", "cold"),
    supabaseAdmin.from("coin_purchases").select("coins").eq("product", "drip_iq").eq("status", "paid"),
    supabaseAdmin.from("lead_qual_sessions").select("user_id").eq("status", "completed").gte("created_at", new Date(Date.now() - 30 * 86400000).toISOString()),
  ]);

  const totalCoins = (totalCoinsPurchased.data ?? []).reduce((s, r) => s + r.coins, 0);
  const uniqueActiveUsers = new Set((activeUsers.data ?? []).map((r) => r.user_id)).size;

  return {
    sessions: {
      total: totalSessions.count ?? 0,
      completed: completedSessions.count ?? 0,
      abandoned: abandonedSessions.count ?? 0,
      completion_rate_pct: totalSessions.count
        ? Math.round(((completedSessions.count ?? 0) / totalSessions.count) * 100)
        : 0,
    },
    leads: {
      hot: hotLeads.count ?? 0,
      warm: warmLeads.count ?? 0,
      cold: coldLeads.count ?? 0,
    },
    coins: {
      total_purchased: totalCoins,
    },
    active_users_last_30d: uniqueActiveUsers,
  };
}

// ── Cost breakdown for DripIQ AI usage ────────────────────────────────────────

export async function getDripIQAICosts(monthStart: string, monthEnd: string) {
  const [sessionsResult, campaignsResult] = await Promise.all([
    supabaseAdmin
      .from("lead_qual_sessions")
      .select("id", { count: "exact", head: true })
      .eq("status", "completed")
      .gte("created_at", monthStart)
      .lt("created_at", monthEnd),
    supabaseAdmin
      .from("generated_campaigns")
      .select("id", { count: "exact", head: true })
      .gte("created_at", monthStart)
      .lt("created_at", monthEnd),
  ]);

  const completedSessions = sessionsResult.count ?? 0;
  const campaignGenerations = campaignsResult.count ?? 0;

  const CLAUDE_INPUT_PER_1K = 0.003;
  const CLAUDE_OUTPUT_PER_1K = 0.015;

  // Relevance filter: ~150 input + 20 output tokens per session
  // Lead scoring: ~300 input + 100 output tokens per session
  const dripIQCostUSD = completedSessions * (
    ((150 * CLAUDE_INPUT_PER_1K) + (20 * CLAUDE_OUTPUT_PER_1K)) / 1000 +
    ((300 * CLAUDE_INPUT_PER_1K) + (100 * CLAUDE_OUTPUT_PER_1K)) / 1000
  );

  // Campaign generation: ~500 input + 2000 output tokens
  const campaignCostUSD = campaignGenerations *
    ((500 * CLAUDE_INPUT_PER_1K) + (2000 * CLAUDE_OUTPUT_PER_1K)) / 1000;

  return {
    month_start: monthStart,
    completed_sessions: completedSessions,
    campaign_generations: campaignGenerations,
    costs: {
      drip_iq_usd: Math.round(dripIQCostUSD * 10000) / 10000,
      campaign_usd: Math.round(campaignCostUSD * 10000) / 10000,
      total_usd: Math.round((dripIQCostUSD + campaignCostUSD) * 10000) / 10000,
    },
  };
}

// ── DripIQ user filter ────────────────────────────────────────────────────────

export async function getDripIQUsers(filter: "all" | "has_coins" | "low_coins", search?: string) {
  let q = supabaseAdmin
    .from("profiles")
    .select("id, display_name, email, plan, subscription_status, drip_iq_coins, campaign_coins")
    .order("drip_iq_coins", { ascending: false })
    .limit(20);

  if (search?.trim()) {
    q = q.or(`display_name.ilike.%${search}%,email.ilike.%${search}%`);
  }

  if (filter === "has_coins") q = q.gt("drip_iq_coins", 0);
  if (filter === "low_coins") q = q.gt("drip_iq_coins", 0).lt("drip_iq_coins", 15);

  const { data, error } = await q;
  if (error) throw new Error("Failed to fetch DripIQ users");
  return data ?? [];
}