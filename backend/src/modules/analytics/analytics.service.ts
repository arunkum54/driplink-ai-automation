import { supabaseAdmin } from "../../config/supabase";
import { AppError, ForbiddenError } from "../../common/utils/errors";
import { PLAN_LIMITS } from "../../common/utils/plan-limits";
import type { PlanTier } from "../../database/types";
import type { AnalyticsQuery, TrackEventDto } from "./analytics.dto";

interface DailyRollup {
  date: string;
  dms: number;
  clicks: number;
  leads: number;
  ai_replies: number;
}

interface TopPost {
  post_ref: string;
  dms: number;
  leads: number;
  clicks: number;
}

export class AnalyticsService {
  async getOverviewStats(userId: string, userPlan: PlanTier) {
    const limits = PLAN_LIMITS[userPlan];
    if (!limits.hasAnalytics) {
      throw new ForbiddenError("Analytics requires DM Starter plan or higher.");
    }

    const month = new Date().toISOString().slice(0, 7);
    const monthStart = `${month}-01T00:00:00.000Z`;

    const [dmsResult, clicksResult, leadsResult, aiResult] = await Promise.all([
      supabaseAdmin
        .from("analytics_events")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("event_type", "dm_sent")
        .gte("created_at", monthStart),
      supabaseAdmin
        .from("analytics_events")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("event_type", "link_click")
        .gte("created_at", monthStart),
      supabaseAdmin
        .from("analytics_events")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("event_type", "lead_captured")
        .gte("created_at", monthStart),
      supabaseAdmin
        .from("analytics_events")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("event_type", "ai_reply")
        .gte("created_at", monthStart),
    ]);

    const dmsSent = dmsResult.count ?? 0;
    const clicks = clicksResult.count ?? 0;
    const leads = leadsResult.count ?? 0;
    const aiReplies = aiResult.count ?? 0;

    return {
      dmsSent,
      clicks,
      leads,
      aiReplies,
      conversionRate: dmsSent > 0 ? Number(((leads / dmsSent) * 100).toFixed(1)) : 0,
      clickThroughRate: dmsSent > 0 ? Number(((clicks / dmsSent) * 100).toFixed(1)) : 0,
    };
  }

  async getDailyTimeline(userId: string, userPlan: PlanTier, query: AnalyticsQuery): Promise<DailyRollup[]> {
    const limits = PLAN_LIMITS[userPlan];
    if (!limits.hasAnalytics) {
      throw new ForbiddenError("Analytics requires DM Starter plan or higher.");
    }

    const days = this.rangeToDays(query.range ?? "14d");
    const since = new Date(Date.now() - days * 86_400_000).toISOString();

    // Aggregate in the database — returns at most `days` rows (7/14/30/90)
    // instead of pulling every raw event into Node memory
    const { data: rows, error } = await supabaseAdmin.rpc("get_daily_analytics", {
      p_user_id: userId,
      p_since: since,
    });

    if (error) throw new AppError(error.message, 500);

    // Index DB results by date for O(1) lookup
    const byDate: Record<string, DailyRollup> = {};
    for (const row of rows ?? []) {
      byDate[row.date] = {
        date: row.date,
        dms: Number(row.dms ?? 0),
        clicks: Number(row.clicks ?? 0),
        leads: Number(row.leads ?? 0),
        ai_replies: Number(row.ai_replies ?? 0),
      };
    }

    // Fill in any days with zero activity (DB only returns days that have events)
    const result: DailyRollup[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const date = new Date(Date.now() - i * 86_400_000).toISOString().slice(0, 10);
      result.push(byDate[date] ?? { date, dms: 0, clicks: 0, leads: 0, ai_replies: 0 });
    }

    return result;
  }

  async getTopPosts(userId: string, userPlan: PlanTier, limit = 10): Promise<TopPost[]> {
    const limits = PLAN_LIMITS[userPlan];
    if (!limits.hasPerPostAnalytics) {
      throw new ForbiddenError("Per-post analytics requires Creator plan or higher.");
    }

    // Scope to last 90 days — lifetime aggregation is unbounded and rarely useful
    const since = new Date(Date.now() - 90 * 86_400_000).toISOString();

    // Aggregate in the database — returns at most `limit` rows
    const { data: rows, error } = await supabaseAdmin.rpc("get_top_posts", {
      p_user_id: userId,
      p_since: since,
      p_limit: limit,
    });

    if (error) throw new AppError(error.message, 500);

    return (rows ?? []).map((row: any) => ({
      post_ref: row.post_ref,
      dms: Number(row.dms ?? 0),
      clicks: Number(row.clicks ?? 0),
      leads: Number(row.leads ?? 0),
    }));
  }

  async getTrafficSources(userId: string, userPlan: PlanTier) {
    const limits = PLAN_LIMITS[userPlan];
    if (!limits.hasPerPostAnalytics) {
      throw new ForbiddenError("Traffic source breakdown requires Creator plan or higher.");
    }

    const { data: automations, error } = await supabaseAdmin
      .from("automations")
      .select("id, post_type")
      .eq("user_id", userId);

    if (error) throw new AppError(error.message, 500);

    const typeCounts: Record<string, number> = {};
    for (const a of automations ?? []) {
      typeCounts[a.post_type] = (typeCounts[a.post_type] ?? 0) + 1;
    }

    const total = Object.values(typeCounts).reduce((s, n) => s + n, 0);
    return Object.entries(typeCounts).map(([type, count]) => ({
      type,
      count,
      percentage: total > 0 ? Math.round((count / total) * 100) : 0,
    }));
  }

  async trackEvent(userId: string, dto: TrackEventDto): Promise<void> {
    const { error } = await supabaseAdmin.from("analytics_events").insert({
      user_id: userId,
      ig_account_id: dto.ig_account_id ?? null,
      automation_id: dto.automation_id ?? null,
      event_type: dto.event_type,
      post_ref: dto.post_ref ?? null,
      metadata: dto.metadata ?? {},
    });

    if (error) throw new AppError(error.message, 500);

    // Keep monthly usage counter in sync
    if (dto.event_type === "dm_sent") {
      await this.incrementUsage(userId, "dms_sent");
    } else if (dto.event_type === "ai_reply") {
      await this.incrementUsage(userId, "ai_replies_sent");
    }
  }

  private async incrementUsage(userId: string, field: string): Promise<void> {
    const month = new Date().toISOString().slice(0, 7);
    // Upsert usage counter row then increment the field
    await supabaseAdmin.rpc("increment_usage_counter", {
      p_user_id: userId,
      p_month: month,
      p_field: field,
    });
  }

  private rangeToDays(range: string): number {
    const map: Record<string, number> = { "7d": 7, "14d": 14, "30d": 30, "90d": 90 };
    return map[range] ?? 14;
  }
}

export const analyticsService = new AnalyticsService();
