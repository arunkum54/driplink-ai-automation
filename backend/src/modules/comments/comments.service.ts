import { supabaseAdmin } from "../../config/supabase";
import { AppError, NotFoundError, ForbiddenError } from "../../common/utils/errors";
import { PLAN_LIMITS } from "../../common/utils/plan-limits";
import { buildRange, buildPagination } from "../../common/utils/pagination";
import { hideInstagramComment, likeInstagramComment } from "../../common/services/meta-graph.service";
import type { CommentRule, CommentEvent, PlanTier } from "../../database/types";
import type { CreateCommentRuleDto, UpdateCommentRuleDto, ListCommentsQuery, ListRulesQuery } from "./comments.dto";

export class CommentsService {
  private assertPlan(userPlan: PlanTier): void {
    if (!PLAN_LIMITS[userPlan].hasCommentManagement) {
      throw new ForbiddenError("Unified comment inbox requires Creator Pro or Agency plan.");
    }
  }

  async listComments(userId: string, userPlan: PlanTier, query: ListCommentsQuery) {
    this.assertPlan(userPlan);
    const { page, limit, type, search } = query;
    const { from, to } = buildRange(page, limit);

    let q = supabaseAdmin
      .from("comment_events")
      .select("*", { count: "exact" })
      .eq("user_id", userId)
      .eq("is_hidden", false)
      .order("received_at", { ascending: false })
      .range(from, to);

    if (type) q = q.eq("comment_type", type);
    if (search) q = q.or(`comment_text.ilike.%${search}%,commenter_username.ilike.%${search}%`);

    const { data, error, count } = await q;
    if (error) throw new AppError(error.message, 500);
    return buildPagination(data ?? [], count ?? 0, page, limit);
  }

  async likeComment(userId: string, userPlan: PlanTier, commentId: string): Promise<CommentEvent> {
    this.assertPlan(userPlan);

    const comment = await this.getCommentOwned(userId, commentId);

    // Call Meta Graph API to actually like the comment
    const { data: account } = await supabaseAdmin
      .from("instagram_accounts")
      .select("id")
      .eq("ig_user_id", comment.ig_account_id ?? "")
      .eq("user_id", userId)
      .single();

    if (account && comment.ig_account_id) {
      // Use ig_account_id as the account's DB id
      await likeInstagramComment(comment.ig_account_id, commentId).catch((err) =>
        // Non-fatal: update local state even if Meta call fails
        console.warn("Meta like failed:", err?.message)
      );
    }

    return this.updateCommentFields(commentId, { is_liked: true });
  }

  async hideComment(userId: string, userPlan: PlanTier, commentId: string): Promise<void> {
    this.assertPlan(userPlan);

    const comment = await this.getCommentOwned(userId, commentId);

    if (comment.ig_account_id) {
      // Call Meta Graph API to hide the comment on Instagram
      await hideInstagramComment(comment.ig_account_id, commentId, true).catch((err) =>
        console.warn("Meta hide failed:", err?.message)
      );
    }

    await this.updateCommentFields(commentId, { is_hidden: true });
  }

  async unhideComment(userId: string, userPlan: PlanTier, commentId: string): Promise<void> {
    this.assertPlan(userPlan);
    const comment = await this.getCommentOwned(userId, commentId);

    if (comment.ig_account_id) {
      await hideInstagramComment(comment.ig_account_id, commentId, false).catch(() => {});
    }

    await this.updateCommentFields(commentId, { is_hidden: false });
  }

  async triggerDM(userId: string, userPlan: PlanTier, commentId: string): Promise<{ queued: boolean }> {
    this.assertPlan(userPlan);

    const comment = await this.getCommentOwned(userId, commentId);

    // Find a matching automation for this user
    const { data: automations } = await supabaseAdmin
      .from("automations")
      .select("*")
      .eq("user_id", userId)
      .eq("status", "active")
      .limit(1);

    const automation = automations?.[0];
    if (!automation) throw new AppError("No active automation found to trigger DM", 422, "NO_AUTOMATION");

    const message = automation.message_template.replace(/\{name\}/gi, comment.commenter_username ?? "there");

    await supabaseAdmin.from("dm_queue").insert({
      automation_id: automation.id,
      ig_account_id: comment.ig_account_id ?? automation.ig_account_id,
      recipient_ig_user_id: comment.commenter_ig_user_id,
      recipient_username: comment.commenter_username,
      message,
      status: "queued",
      scheduled_at: new Date().toISOString(),
    });

    await this.updateCommentFields(commentId, { dm_triggered: true });
    return { queued: true };
  }

  async getCommentSummary(userId: string, userPlan: PlanTier) {
    this.assertPlan(userPlan);

    const today = new Date().toISOString().split("T")[0];

    const { data } = await supabaseAdmin
      .from("comment_events")
      .select("comment_type")
      .eq("user_id", userId)
      .gte("received_at", `${today}T00:00:00.000Z`);

    const comments = data ?? [];
    return {
      total: comments.length,
      keyword: comments.filter((c) => c.comment_type === "keyword").length,
      purchase_intent: comments.filter((c) => c.comment_type === "purchase_intent").length,
      spam: comments.filter((c) => c.comment_type === "spam").length,
      positive: comments.filter((c) => c.comment_type === "positive").length,
      question: comments.filter((c) => c.comment_type === "question").length,
      neutral: comments.filter((c) => c.comment_type === "neutral").length,
    };
  }

  async listRules(userId: string, userPlan: PlanTier, query: ListRulesQuery) {
    this.assertPlan(userPlan);
    const { page, limit } = query;
    const { from, to } = buildRange(page, limit);

    const { data, error, count } = await supabaseAdmin
      .from("comment_rules")
      .select("*", { count: "exact" })
      .eq("user_id", userId)
      .order("created_at", { ascending: true })
      .range(from, to);

    if (error) throw new AppError(error.message, 500);
    return buildPagination(data ?? [], count ?? 0, page, limit);
  }

  async createRule(userId: string, userPlan: PlanTier, dto: CreateCommentRuleDto): Promise<CommentRule> {
    this.assertPlan(userPlan);

    const { data, error } = await supabaseAdmin
      .from("comment_rules")
      .insert({
        user_id: userId,
        ig_account_id: dto.ig_account_id ?? null,
        trigger_type: dto.trigger_type,
        action_type: dto.action_type,
        description: dto.description ?? null,
        is_active: true,
      })
      .select()
      .single();

    if (error) throw new AppError(error.message, 500);
    return data as CommentRule;
  }

  async updateRule(userId: string, userPlan: PlanTier, ruleId: string, dto: UpdateCommentRuleDto): Promise<CommentRule> {
    this.assertPlan(userPlan);
    await this.assertRuleOwnership(userId, ruleId);

    const { data, error } = await supabaseAdmin
      .from("comment_rules")
      .update({
        ...(dto.trigger_type !== undefined ? { trigger_type: dto.trigger_type } : {}),
        ...(dto.action_type !== undefined ? { action_type: dto.action_type } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.is_active !== undefined ? { is_active: dto.is_active } : {}),
      })
      .eq("id", ruleId)
      .select()
      .single();

    if (error) throw new AppError(error.message, 500);
    return data as CommentRule;
  }

  async deleteRule(userId: string, userPlan: PlanTier, ruleId: string): Promise<void> {
    this.assertPlan(userPlan);
    await this.assertRuleOwnership(userId, ruleId);
    const { error } = await supabaseAdmin.from("comment_rules").delete().eq("id", ruleId);
    if (error) throw new AppError(error.message, 500);
  }

  private async getCommentOwned(userId: string, commentId: string): Promise<CommentEvent> {
    const { data, error } = await supabaseAdmin
      .from("comment_events")
      .select("*")
      .eq("id", commentId)
      .eq("user_id", userId)
      .single();

    if (error || !data) throw new NotFoundError("Comment");
    return data as CommentEvent;
  }

  private async updateCommentFields(commentId: string, update: Record<string, unknown>): Promise<CommentEvent> {
    const { data, error } = await supabaseAdmin
      .from("comment_events")
      .update(update)
      .eq("id", commentId)
      .select()
      .single();

    if (error || !data) throw new AppError("Failed to update comment", 500);
    return data as CommentEvent;
  }

  private async assertRuleOwnership(userId: string, ruleId: string): Promise<void> {
    const { data } = await supabaseAdmin
      .from("comment_rules")
      .select("id")
      .eq("id", ruleId)
      .eq("user_id", userId)
      .single();
    if (!data) throw new NotFoundError("Comment rule");
  }
}

export const commentsService = new CommentsService();
