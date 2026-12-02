import { supabaseAdmin } from "../../config/supabase";
import { AppError, NotFoundError, ForbiddenError } from "../../common/utils/errors";
import { PLAN_LIMITS } from "../../common/utils/plan-limits";
import { logger } from "../../config/logger";
import { claudeService } from "../../common/services/claude.service";
import type { AIKnowledgeBase, AIConversation, PlanTier } from "../../database/types";
import type {
  UpdateKnowledgeBaseDto, UpdateAISettingsDto, TestAIReplyDto,
  SendManualReplyDto, ListConversationsQuery,
} from "./ai-concierge.dto";
import { buildRange, buildPagination } from "../../common/utils/pagination";

export class AIConciergeService {
  private assertPlan(userPlan: PlanTier): void {
    if (!PLAN_LIMITS[userPlan].hasAiConcierge) {
      throw new ForbiddenError("AI DM Concierge requires Creator Pro or Agency plan.");
    }
  }

  async getKnowledgeBase(userId: string, userPlan: PlanTier): Promise<AIKnowledgeBase | null> {
    this.assertPlan(userPlan);
    const { data, error } = await supabaseAdmin
      .from("ai_knowledge_base").select("*").eq("user_id", userId).single();
    if (error && error.code !== "PGRST116") throw new AppError(error.message, 500);
    return (data as AIKnowledgeBase | null) ?? null;
  }

  async upsertKnowledgeBase(userId: string, userPlan: PlanTier, dto: UpdateKnowledgeBaseDto): Promise<AIKnowledgeBase> {
    this.assertPlan(userPlan);
    const { data, error } = await supabaseAdmin
      .from("ai_knowledge_base")
      .upsert({
        user_id: userId,
        faq_content: dto.faq_content,
        tone: dto.tone ?? "friendly",
        ai_enabled: dto.ai_enabled ?? true,
        ig_account_id: dto.ig_account_id ?? null,
      }, { onConflict: "user_id" })
      .select().single();
    if (error) throw new AppError(error.message, 500);
    return data as AIKnowledgeBase;
  }

  async updateSettings(userId: string, userPlan: PlanTier, dto: UpdateAISettingsDto): Promise<AIKnowledgeBase> {
    this.assertPlan(userPlan);
    const { data, error } = await supabaseAdmin
      .from("ai_knowledge_base")
      .update({
        ...(dto.ai_enabled !== undefined ? { ai_enabled: dto.ai_enabled } : {}),
        ...(dto.tone !== undefined ? { tone: dto.tone } : {}),
      })
      .eq("user_id", userId).select().single();
    if (error || !data) throw new NotFoundError("AI knowledge base");
    return data as AIKnowledgeBase;
  }

  async testReply(userId: string, userPlan: PlanTier, dto: TestAIReplyDto): Promise<{ reply: string; matched: boolean }> {
    this.assertPlan(userPlan);
    const kb = await this.getKnowledgeBase(userId, userPlan);
    if (!kb?.faq_content) {
      return { reply: "No knowledge base configured yet. Add Q&A pairs and save.", matched: false };
    }
    return this.generateAIReply(dto.question, kb.faq_content, kb.tone);
  }

  /** Uses Claude (Anthropic) as primary AI — replaces OpenAI */
  async generateAIReply(
    question: string,
    faqContent: string,
    tone: "formal" | "friendly" | "regional"
  ): Promise<{ reply: string; matched: boolean }> {
    return claudeService.generateFAQReply(question, faqContent, tone);
  }

  async listConversations(userId: string, userPlan: PlanTier, query: ListConversationsQuery) {
    this.assertPlan(userPlan);
    const { page, limit, status } = query;
    const { from, to } = buildRange(page, limit);

    let q = supabaseAdmin.from("ai_conversations")
      .select("*", { count: "exact" })
      .eq("user_id", userId)
      .order("updated_at", { ascending: false })
      .range(from, to);

    if (status) q = q.eq("status", status);

    const { data, error, count } = await q;
    if (error) throw new AppError(error.message, 500);
    return buildPagination(data ?? [], count ?? 0, page, limit);
  }

  async sendManualReply(userId: string, userPlan: PlanTier, conversationId: string, dto: SendManualReplyDto): Promise<AIConversation> {
    this.assertPlan(userPlan);
    const { data: conv } = await supabaseAdmin
      .from("ai_conversations").select("*").eq("id", conversationId).eq("user_id", userId).single();
    if (!conv) throw new NotFoundError("Conversation");

    const { data, error } = await supabaseAdmin
      .from("ai_conversations")
      .update({ ai_reply: dto.reply, status: "replied" })
      .eq("id", conversationId).select().single();
    if (error) throw new AppError(error.message, 500);
    return data as AIConversation;
  }

  async getUsageSummary(userId: string, userPlan: PlanTier) {
    this.assertPlan(userPlan);
    const month = new Date().toISOString().slice(0, 7);
    const { data } = await supabaseAdmin
      .from("usage_counters").select("ai_replies_sent").eq("user_id", userId).eq("month", month).single();
    const used = data?.ai_replies_sent ?? 0;
    const limit = PLAN_LIMITS[userPlan].maxAiRepliesPerMonth;
    return { used, limit, remaining: Math.max(0, limit - used) };
  }
}

export const aiConciergeService = new AIConciergeService();
