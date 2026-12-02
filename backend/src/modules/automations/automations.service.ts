import { supabaseAdmin } from "../../config/supabase";
import { AppError, NotFoundError, ForbiddenError } from "../../common/utils/errors";
import { PLAN_LIMITS, numericLimit } from "../../common/utils/plan-limits";
import { buildRange, buildPagination } from "../../common/utils/pagination";
import type { Automation, PlanTier } from "../../database/types";
import type {
  CreateAutomationDto,
  UpdateAutomationDto,
  ListAutomationsQuery,
} from "./automations.dto.js";

export class AutomationsService {
  async list(userId: string, query: ListAutomationsQuery) {
    const { page, limit, status } = query;
    const { from, to } = buildRange(page, limit);

    let q = supabaseAdmin
      .from("automations")
      .select("*", { count: "exact" })
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .range(from, to);

    if (status) q = q.eq("status", status);

    const { data, error, count } = await q;
    if (error) throw new AppError(error.message, 500);

    return buildPagination(data ?? [], count ?? 0, page, limit);
  }

  async getById(userId: string, id: string): Promise<Automation> {
    const { data, error } = await supabaseAdmin
      .from("automations")
      .select("*")
      .eq("id", id)
      .eq("user_id", userId)
      .single();

    if (error || !data) throw new NotFoundError("Automation");
    return data as Automation;
  }

  async create(userId: string, userPlan: PlanTier, dto: CreateAutomationDto): Promise<Automation> {
    const limits = PLAN_LIMITS[userPlan];

    if (numericLimit(limits.maxTriggers) === 0) {
      throw new ForbiddenError(
        "AutoDM automations require DM Starter plan or higher. Link Pro is link-in-bio only."
      );
    }

    // Enforce trigger limit — count only active automations
    const { count: activeCount } = await supabaseAdmin
      .from("automations")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("status", "active");

    if (
      limits.maxTriggers !== "unlimited" &&
      (activeCount ?? 0) >= numericLimit(limits.maxTriggers)
    ) {
      throw new ForbiddenError(
        `You have reached the maximum of ${limits.maxTriggers} active keyword trigger(s) on your ${userPlan} plan.`
      );
    }

    // Enforce follower gate: only paid plans (except free) can use non-"everyone" gates
    if (dto.follower_gate !== "everyone" && userPlan === "free") {
      throw new ForbiddenError("Follower gate targeting requires DM Starter plan or higher.");
    }

    // Check keyword uniqueness per user
    const { data: existing } = await supabaseAdmin
      .from("automations")
      .select("id")
      .eq("user_id", userId)
      .ilike("keyword", dto.keyword)
      .neq("status", "archived")
      .single();

    if (existing) {
      throw new AppError(`An automation with keyword "${dto.keyword.toUpperCase()}" already exists.`, 409, "CONFLICT");
    }

    const { data, error } = await supabaseAdmin
      .from("automations")
      .insert({
        user_id: userId,
        ig_account_id: dto.ig_account_id ?? null,
        keyword: dto.keyword.toUpperCase().trim(),
        post_ref: dto.post_ref ?? null,
        post_type: dto.post_type ?? "Reel",
        trigger_types: dto.trigger_types ?? ["comment"],
        message_template: dto.message_template,
        follower_gate: dto.follower_gate ?? "everyone",
        status: "active",
        dms_sent: 0,
        queue_remaining: 0,
      })
      .select()
      .single();

    if (error) throw new AppError(error.message, 500);
    return data as Automation;
  }

  async update(userId: string, id: string, dto: UpdateAutomationDto): Promise<Automation> {
    await this.assertOwnership(userId, id);

    const { data, error } = await supabaseAdmin
      .from("automations")
      .update({
        ...(dto.keyword !== undefined ? { keyword: dto.keyword.toUpperCase().trim() } : {}),
        ...(dto.post_ref !== undefined ? { post_ref: dto.post_ref } : {}),
        ...(dto.post_type !== undefined ? { post_type: dto.post_type } : {}),
        ...(dto.trigger_types !== undefined ? { trigger_types: dto.trigger_types } : {}),
        ...(dto.message_template !== undefined ? { message_template: dto.message_template } : {}),
        ...(dto.follower_gate !== undefined ? { follower_gate: dto.follower_gate } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
      })
      .eq("id", id)
      .eq("user_id", userId)
      .select()
      .single();

    if (error) throw new AppError(error.message, 500);
    return data as Automation;
  }

  async toggle(userId: string, id: string): Promise<Automation> {
    const current = await this.getById(userId, id);
    const newStatus = current.status === "active" ? "paused" : "active";

    if (newStatus === "active") {
      // Re-check the trigger limit when re-activating
      const { data: profile } = await supabaseAdmin
        .from("profiles")
        .select("plan")
        .eq("id", userId)
        .single();

      const limits = PLAN_LIMITS[(profile?.plan as PlanTier) ?? "free"];
      const { count: activeCount } = await supabaseAdmin
        .from("automations")
        .select("*", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("status", "active");

      if (
        limits.maxTriggers !== "unlimited" &&
        (activeCount ?? 0) >= numericLimit(limits.maxTriggers)
      ) {
        throw new ForbiddenError(
          `Trigger limit reached. Upgrade your plan to activate more automations.`
        );
      }
    }

    return this.update(userId, id, { status: newStatus });
  }

  async duplicate(userId: string, id: string, userPlan: PlanTier): Promise<Automation> {
    const source = await this.getById(userId, id);
    const newKeyword = `${source.keyword}_COPY`;

    return this.create(userId, userPlan, {
      keyword: newKeyword,
      post_ref: source.post_ref ?? undefined,
      post_type: source.post_type,
      trigger_types: source.trigger_types,
      message_template: source.message_template,
      follower_gate: source.follower_gate,
      ig_account_id: source.ig_account_id ?? undefined,
    });
  }

  async delete(userId: string, id: string): Promise<void> {
    await this.assertOwnership(userId, id);

    // Soft-delete by setting status to archived
    const { error } = await supabaseAdmin
      .from("automations")
      .update({ status: "archived" })
      .eq("id", id)
      .eq("user_id", userId);

    if (error) throw new AppError(error.message, 500);
  }

  async getStats(userId: string, id: string) {
    await this.assertOwnership(userId, id);

    // Run 3 COUNT queries in parallel — each returns a single number,
    // no rows are transferred to Node memory regardless of event volume
    const [dmsResult, clicksResult, leadsResult] = await Promise.all([
      supabaseAdmin
        .from("analytics_events")
        .select("id", { count: "exact", head: true })
        .eq("automation_id", id)
        .eq("event_type", "dm_sent"),
      supabaseAdmin
        .from("analytics_events")
        .select("id", { count: "exact", head: true })
        .eq("automation_id", id)
        .eq("event_type", "link_click"),
      supabaseAdmin
        .from("analytics_events")
        .select("id", { count: "exact", head: true })
        .eq("automation_id", id)
        .eq("event_type", "lead_captured"),
    ]);

    return {
      dmsSent: dmsResult.count ?? 0,
      linkClicks: clicksResult.count ?? 0,
      leadsCapd: leadsResult.count ?? 0,
    };
  }

  private async assertOwnership(userId: string, id: string): Promise<void> {
    const { data } = await supabaseAdmin
      .from("automations")
      .select("id")
      .eq("id", id)
      .eq("user_id", userId)
      .single();
    if (!data) throw new NotFoundError("Automation");
  }
}

export const automationsService = new AutomationsService();
