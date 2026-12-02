import Bull from "bull";
import { supabaseAdmin } from "../../config/supabase";
import { AppError, NotFoundError } from "../../common/utils/errors";
import { logger } from "../../config/logger";
import { cache } from "../../config/redis";
import { getRedis } from "../../config/redis";
import { buildRange, buildPagination } from "../../common/utils/pagination";
import bcrypt from "bcryptjs";
import type {
  AdminListUsersQuery, AdminUpdateUserDto, AdminCreateCouponDto,
  AdminUpdateCouponDto, AdminListCouponsQuery, AdminListReferralsQuery,
} from "./admin.dto";

export class AdminService {

  // ── Platform Config ────────────────────────────────────────────────────────

  async getConfig() {
    const { data, error } = await supabaseAdmin
      .from("platform_config")
      .select("key, value, description, updated_at");
    if (error) throw new AppError(error.message, 500);

    return (data ?? []).reduce<Record<string, any>>((acc, row) => {
      acc[row.key] = { value: row.value, description: row.description, updated_at: row.updated_at };
      return acc;
    }, {});
  }

  async updateConfig(key: string, value: unknown, adminId: string) {
    const { error } = await supabaseAdmin
      .from("platform_config")
      .upsert({ key, value, updated_by: adminId });
    if (error) throw new AppError(error.message, 500);

    // Bust cache so workers pick it up immediately
    await cache.del(`platform_config:${key}`);
    await this.createAuditLog(adminId, "update_config", "platform_config", key, {}, { value });

    logger.info({ key, adminId }, "Platform config updated");
  }

  async bulkUpdateConfig(updates: Record<string, unknown>, adminId: string) {
    for (const [key, value] of Object.entries(updates)) {
      await this.updateConfig(key, value, adminId);
    }
  }

  // ── Customer Management ────────────────────────────────────────────────────

  async listUsers(query: AdminListUsersQuery) {
    const { page, limit, search, plan, subscription_status } = query;
    const { from, to } = buildRange(page, limit);

    let q = supabaseAdmin
      .from("profiles")
      .select("id, display_name, email, plan, subscription_status, plan_activated_at, created_at, has_chosen_plan, billing_country, free_months_credit", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(from, to);

    if (search) q = q.or(`display_name.ilike.%${search}%,email.ilike.%${search}%`);
    if (plan) q = q.eq("plan", plan);
    if (subscription_status) q = q.eq("subscription_status", subscription_status);

    const { data, error, count } = await q;
    if (error) throw new AppError(error.message, 500);
    return buildPagination(data ?? [], count ?? 0, page, limit);
  }

  async getUserDetail(userId: string) {
    const [profileResult, invoicesResult, usageResult, igResult, automationsResult] = await Promise.all([
      supabaseAdmin.from("profiles").select("*").eq("id", userId).single(),
      supabaseAdmin.from("invoices").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(10),
      supabaseAdmin.from("usage_counters").select("*").eq("user_id", userId).order("month", { ascending: false }).limit(6),
      supabaseAdmin.from("instagram_accounts").select("ig_username, follower_count, is_primary, connected_at").eq("user_id", userId),
      supabaseAdmin.from("automations").select("id, keyword, status, dms_sent").eq("user_id", userId).limit(5),
    ]);

    if (!profileResult.data) throw new NotFoundError("User");

    return {
      profile: profileResult.data,
      invoices: invoicesResult.data ?? [],
      usage: usageResult.data ?? [],
      instagram_accounts: igResult.data ?? [],
      automations: automationsResult.data ?? [],
    };
  }

  async adminUpdateUser(userId: string, dto: AdminUpdateUserDto, adminId: string) {
    const { data: before } = await supabaseAdmin.from("profiles").select("*").eq("id", userId).single();

    const { data, error } = await supabaseAdmin
      .from("profiles")
      .update({
        ...(dto.plan !== undefined ? { plan: dto.plan, has_chosen_plan: true } : {}),
        ...(dto.subscription_status !== undefined ? { subscription_status: dto.subscription_status } : {}),
        ...(dto.free_months_credit !== undefined ? { free_months_credit: dto.free_months_credit } : {}),
        ...(dto.billing_country !== undefined ? { billing_country: dto.billing_country } : {}),
      })
      .eq("id", userId)
      .select()
      .single();

    if (error || !data) throw new NotFoundError("User");

    await this.createAuditLog(adminId, "update_user", "profiles", userId, before, dto);
    return data;
  }

  async suspendUser(userId: string, reason: string, adminId: string) {
    // Fetch the real status before overwriting — so unsuspend can restore it
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("subscription_status")
      .eq("id", userId)
      .single();

    const previousStatus = profile?.subscription_status ?? "active";

    await supabaseAdmin
      .from("profiles")
      .update({
        subscription_status: "suspended",
        suspension_reason: reason,
        pre_suspension_status: previousStatus,
      })
      .eq("id", userId);

    await this.createAuditLog(adminId, "suspend_user", "profiles", userId, { subscription_status: previousStatus }, { reason });
    logger.warn({ userId, adminId, reason, previousStatus }, "Admin suspended user");
  }

  async unsuspendUser(userId: string, adminId: string) {
    // Fetch the stored pre-suspension status to restore it
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("pre_suspension_status")
      .eq("id", userId)
      .single();

    // Fall back to "active" only if no prior status was recorded
    // (e.g. accounts suspended before this fix was deployed)
    const restoreStatus = profile?.pre_suspension_status ?? "active";

    await supabaseAdmin
      .from("profiles")
      .update({
        subscription_status: restoreStatus,
        suspension_reason: null,
        pre_suspension_status: null,
      })
      .eq("id", userId);

    await this.createAuditLog(adminId, "unsuspend_user", "profiles", userId, {}, { restored_status: restoreStatus });
    logger.info({ userId, adminId, restoreStatus }, "Admin unsuspended user");
  }

  async resetUserUsage(userId: string, month: string, adminId: string) {
    await supabaseAdmin
      .from("usage_counters")
      .update({ dms_sent: 0, ai_replies_sent: 0, leads_captured: 0 })
      .eq("user_id", userId)
      .eq("month", month);

    await this.createAuditLog(adminId, "reset_usage", "usage_counters", userId, {}, { month });
  }

  // ── Coupon Management ──────────────────────────────────────────────────────

  async listCoupons(query: AdminListCouponsQuery) {
    const { page, limit, type, is_active, search } = query;
    const { from, to } = buildRange(page, limit);

    let q = supabaseAdmin
      .from("coupons")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(from, to);

    if (type) q = q.eq("type", type);
    if (is_active !== undefined) q = q.eq("is_active", is_active);
    if (search) q = q.ilike("code", `%${search}%`);

    const { data, error, count } = await q;
    if (error) throw new AppError(error.message, 500);
    return buildPagination(data ?? [], count ?? 0, page, limit);
  }

  async createCoupon(dto: AdminCreateCouponDto, adminId: string) {
    const code = dto.code ?? this.generateCouponCode(dto.type === "one_time");

    const { data, error } = await supabaseAdmin
      .from("coupons")
      .insert({
        code: code.toUpperCase(),
        type: dto.type,
        discount_value: dto.discount_value,
        currency: dto.currency ?? "INR",
        description: dto.description,
        applicable_plans: dto.applicable_plans ?? [],
        applicable_countries: dto.applicable_countries ?? [],
        new_users_only: dto.new_users_only ?? false,
        existing_users_only: dto.existing_users_only ?? false,
        first_purchase_only: dto.first_purchase_only ?? false,
        renewal_only: dto.renewal_only ?? false,
        minimum_amount: dto.minimum_amount,
        maximum_discount: dto.maximum_discount,
        total_usage_limit: dto.total_usage_limit,
        per_user_limit: dto.per_user_limit ?? 1,
        daily_limit: dto.daily_limit,
        monthly_limit: dto.monthly_limit,
        allow_stacking: dto.allow_stacking ?? false,
        starts_at: dto.starts_at ?? new Date().toISOString(),
        expires_at: dto.expires_at,
        is_active: dto.is_active ?? true,
        is_public: dto.is_public ?? true,
        is_auto_issued: false,
        created_by_admin_id: adminId,
      })
      .select()
      .single();

    if (error) throw new AppError(error.message, 500);
    await this.createAuditLog(adminId, "create_coupon", "coupons", data.id, {}, dto);
    return data;
  }

  async bulkCreateCoupons(count: number, template: AdminCreateCouponDto, adminId: string) {
    const codes: string[] = [];
    for (let i = 0; i < Math.min(count, 500); i++) {
      codes.push(this.generateCouponCode(true));
    }

    const rows = codes.map((code) => ({
      code,
      type: template.type,
      discount_value: template.discount_value,
      description: template.description,
      applicable_plans: template.applicable_plans ?? [],
      per_user_limit: 1,
      total_usage_limit: 1,
      is_active: true,
      is_public: template.is_public ?? false,
      created_by_admin_id: adminId,
      starts_at: template.starts_at ?? new Date().toISOString(),
      expires_at: template.expires_at,
    }));

    const { data, error } = await supabaseAdmin.from("coupons").insert(rows).select();
    if (error) throw new AppError(error.message, 500);

    await this.createAuditLog(adminId, "bulk_create_coupons", "coupons", "bulk", {}, { count });
    return data;
  }

  async updateCoupon(couponId: string, dto: AdminUpdateCouponDto, adminId: string) {
    const { data: before } = await supabaseAdmin.from("coupons").select("*").eq("id", couponId).single();

    const { data, error } = await supabaseAdmin
      .from("coupons")
      .update({
        ...(dto.is_active !== undefined ? { is_active: dto.is_active } : {}),
        ...(dto.expires_at !== undefined ? { expires_at: dto.expires_at } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.total_usage_limit !== undefined ? { total_usage_limit: dto.total_usage_limit } : {}),
        ...(dto.discount_value !== undefined ? { discount_value: dto.discount_value } : {}),
      })
      .eq("id", couponId)
      .select()
      .single();

    if (error || !data) throw new NotFoundError("Coupon");
    await this.createAuditLog(adminId, "update_coupon", "coupons", couponId, before, dto);
    return data;
  }

  async deleteCoupon(couponId: string, adminId: string) {
    const { error } = await supabaseAdmin.from("coupons").delete().eq("id", couponId);
    if (error) throw new AppError(error.message, 500);
    await this.createAuditLog(adminId, "delete_coupon", "coupons", couponId, {}, {});
  }

  async getCouponAnalytics() {
    const { data } = await supabaseAdmin
      .from("coupons")
      .select("id, code, type, redemption_count, revenue_generated, discount_total, is_active, expires_at")
      .order("redemption_count", { ascending: false })
      .limit(50);

    const { count: active } = await supabaseAdmin.from("coupons").select("*", { count: "exact", head: true }).eq("is_active", true);
    const { count: expired } = await supabaseAdmin.from("coupons").select("*", { count: "exact", head: true }).lt("expires_at", new Date().toISOString());

    return {
      coupons: data ?? [],
      summary: {
        active: active ?? 0,
        expired: expired ?? 0,
        total_redemptions: (data ?? []).reduce((s, c) => s + c.redemption_count, 0),
        total_revenue: (data ?? []).reduce((s, c) => s + Number(c.revenue_generated), 0),
        total_discount_given: (data ?? []).reduce((s, c) => s + Number(c.discount_total), 0),
      },
    };
  }

  // ── Referral Management ────────────────────────────────────────────────────

  async getReferralDashboard(query: AdminListReferralsQuery) {
    const { page, limit, status } = query;
    const { from, to } = buildRange(page, limit);

    let q = supabaseAdmin
      .from("referrals")
      .select(`
        *, 
        referrer:profiles!referrals_referrer_id_fkey(id, email, display_name),
        referred:profiles!referrals_referred_id_fkey(id, email, display_name)
      `, { count: "exact" })
      .order("created_at", { ascending: false })
      .range(from, to);

    if (status) q = q.eq("status", status);

    const { data, error, count } = await q;
    if (error) throw new AppError(error.message, 500);

    const { count: totalConversions } = await supabaseAdmin
      .from("referrals").select("*", { count: "exact", head: true }).eq("status", "rewarded");
    const { count: fraudFlags } = await supabaseAdmin
      .from("referrals").select("*", { count: "exact", head: true }).eq("status", "fraud");

    return {
      ...buildPagination(data ?? [], count ?? 0, page, limit),
      summary: {
        total_referrals: count ?? 0,
        total_conversions: totalConversions ?? 0,
        fraud_detected: fraudFlags ?? 0,
      },
    };
  }

  async flagReferralFraud(referralId: string, reason: string, adminId: string) {
    const { error } = await supabaseAdmin
      .from("referrals")
      .update({ status: "fraud", fraud_flags: [reason] })
      .eq("id", referralId);

    if (error) throw new AppError(error.message, 500);
    await this.createAuditLog(adminId, "flag_referral_fraud", "referrals", referralId, {}, { reason });
  }

  // ── Financial Dashboard ────────────────────────────────────────────────────

  async getFinancialOverview() {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
    const prevMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString();
    const prevMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59).toISOString();

    const [currentRevenue, prevRevenue, refunds, failedPayments] = await Promise.all([
      supabaseAdmin.from("invoices").select("amount, currency, plan").eq("status", "paid").gte("created_at", monthStart),
      supabaseAdmin.from("invoices").select("amount, currency").eq("status", "paid").gte("created_at", prevMonthStart).lte("created_at", prevMonthEnd),
      supabaseAdmin.from("invoices").select("amount, currency").eq("status", "refunded").gte("created_at", monthStart),
      supabaseAdmin.from("payment_orders").select("id", { count: "exact", head: true }).eq("status", "failed").gte("created_at", monthStart),
    ]);

    const toINR = (rows: any[]) =>
      (rows ?? []).reduce((s, r) => s + (r.currency === "INR" ? r.amount : r.amount * 83), 0) / 100;

    const mrrINR = toINR(currentRevenue.data ?? []);
    const prevMrrINR = toINR(prevRevenue.data ?? []);
    const refundsINR = toINR(refunds.data ?? []);

    const byPlan = (currentRevenue.data ?? []).reduce<Record<string, number>>((acc, r) => {
      acc[r.plan] = (acc[r.plan] ?? 0) + r.amount / 100;
      return acc;
    }, {});

    const razorpayRevenue = (currentRevenue.data ?? []).filter((r: any) => r.currency === "INR").reduce((s: number, r: any) => s + r.amount / 100, 0);
    const stripeRevenue = (currentRevenue.data ?? []).filter((r: any) => r.currency !== "INR").reduce((s: number, r: any) => s + r.amount / 100, 0);

    return {
      mrr_inr: Math.round(mrrINR),
      arr_inr: Math.round(mrrINR * 12),
      prev_mrr_inr: Math.round(prevMrrINR),
      mrr_growth_pct: prevMrrINR > 0 ? Math.round(((mrrINR - prevMrrINR) / prevMrrINR) * 100) : 0,
      refunds_inr: Math.round(refundsINR),
      failed_payments: failedPayments.count ?? 0,
      razorpay_revenue: Math.round(razorpayRevenue),
      stripe_revenue: Math.round(stripeRevenue),
      revenue_by_plan: byPlan,
    };
  }

  async getChurnRate() {
    const { count: cancelled } = await supabaseAdmin
      .from("subscription_events")
      .select("*", { count: "exact", head: true })
      .eq("event_type", "cancelled")
      .gte("created_at", new Date(Date.now() - 30 * 86400000).toISOString());

    const { count: total } = await supabaseAdmin
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .neq("plan", "free");

    const churnRate = total && total > 0 ? ((cancelled ?? 0) / total) * 100 : 0;
    return { cancelled_this_month: cancelled ?? 0, total_paid: total ?? 0, churn_rate_pct: Math.round(churnRate * 10) / 10 };
  }

  // ── Infrastructure Monitoring ──────────────────────────────────────────────

  async getInfraHealth() {
    const checks: Record<string, { status: "ok" | "degraded" | "down"; latencyMs?: number }> = {};

    // Database check
    const dbStart = Date.now();
    try {
      await supabaseAdmin.from("profiles").select("id", { count: "exact", head: true }).limit(1);
      checks.database = { status: "ok", latencyMs: Date.now() - dbStart };
    } catch {
      checks.database = { status: "down" };
    }

    // Redis check
    const redisStart = Date.now();
    try {
      const redis = getRedis();
      await redis.ping();
      checks.redis = { status: "ok", latencyMs: Date.now() - redisStart };
    } catch {
      checks.redis = { status: "down" };
    }

    // Queue check
    try {
      const { getReminderQueue } = await import("../scheduler/reminder.worker");
      const queue = getReminderQueue();
      const counts = await queue.getJobCounts();
      checks.queue = { status: "ok" };
      (checks.queue as any).jobs = counts;
    } catch {
      checks.queue = { status: "degraded" };
    }

    return {
      timestamp: new Date().toISOString(),
      overall: Object.values(checks).some((c) => c.status === "down") ? "degraded" : "ok",
      checks,
    };
  }

  async getLiveMetrics() {
    const minute = new Date(Date.now() - 60_000).toISOString();

    const [recentDMs, recentLeads, recentPayments, activeReminders] = await Promise.all([
      supabaseAdmin.from("analytics_events").select("id", { count: "exact", head: true }).eq("event_type", "dm_sent").gte("created_at", minute),
      supabaseAdmin.from("analytics_events").select("id", { count: "exact", head: true }).eq("event_type", "lead_captured").gte("created_at", minute),
      supabaseAdmin.from("payment_orders").select("id", { count: "exact", head: true }).eq("status", "paid").gte("created_at", minute),
      supabaseAdmin.from("payment_reminders").select("id", { count: "exact", head: true }).eq("status", "pending"),
    ]);

    return {
      last_minute: {
        dms_sent: recentDMs.count ?? 0,
        leads_captured: recentLeads.count ?? 0,
        payments_completed: recentPayments.count ?? 0,
      },
      pending_reminders: activeReminders.count ?? 0,
    };
  }

  // ── Error / Queue Management ───────────────────────────────────────────────

  async getFailedJobs(): Promise<Array<{ id: Bull.JobId; data: any; failedReason: string | undefined; processedOn: number | undefined; attemptsMade: number }>> {
    try {
      const { getReminderQueue } = await import("../scheduler/reminder.worker.js");
      const queue = getReminderQueue();
      const failed = await queue.getFailed(0, 50);
      return failed.map((j) => ({
        id: j.id,
        data: j.data,
        failedReason: j.failedReason,
        processedOn: j.processedOn,
        attemptsMade: j.attemptsMade,
      }));
    } catch {
      return [];
    }
  }

  async retryFailedJob(jobId: string) {
    const { getReminderQueue } = await import("../scheduler/reminder.worker");
    const queue = getReminderQueue();
    const job = await queue.getJob(jobId);
    if (!job) throw new NotFoundError("Job");
    await job.retry();
    return { retried: true };
  }

  // ── AI Prompt Management ───────────────────────────────────────────────────

  async listPromptTemplates() {
    const { data, error } = await supabaseAdmin
      .from("ai_prompt_templates")
      .select("*")
      .order("category", { ascending: true });
    if (error) throw new AppError(error.message, 500);
    return data ?? [];
  }

  async upsertPromptTemplate(template: any, adminId: string) {
    const { data, error } = await supabaseAdmin
      .from("ai_prompt_templates")
      .upsert({ ...template, created_by: adminId })
      .select()
      .single();
    if (error) throw new AppError(error.message, 500);
    await this.createAuditLog(adminId, "upsert_prompt", "ai_prompt_templates", data.id, {}, template);
    return data;
  }

  // ── Audit Logs ─────────────────────────────────────────────────────────────

  async getAuditLogs(page = 1, limit = 50) {
    const { from, to } = buildRange(page, limit);
    const { data, error, count } = await supabaseAdmin
      .from("audit_logs")
      .select(`*, admin:admin_users(email, display_name)`, { count: "exact" })
      .order("created_at", { ascending: false })
      .range(from, to);
    if (error) throw new AppError(error.message, 500);
    return buildPagination(data ?? [], count ?? 0, page, limit);
  }

  private async createAuditLog(
    adminId: string,
    action: string,
    entityType: string,
    entityId: string,
    before: any,
    after: any
  ) {
    await supabaseAdmin.from("audit_logs").insert({
      admin_id: adminId,
      action,
      entity_type: entityType,
      entity_id: entityId,
      before_state: before,
      after_state: after,
    }).then(null, (err: any) => logger.error({ err }, "Audit log insert failed"));
  }

  private generateCouponCode(unique = false): string {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const len = unique ? 12 : 8;
    return Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
  }

  // ── Scheduler status ───────────────────────────────────────────────────────
  async getSchedulerStatus() {
    const { getSchedulerStatus } = await import("../scheduler/scheduler");
    return getSchedulerStatus();
  }
}

export const adminService = new AdminService();
