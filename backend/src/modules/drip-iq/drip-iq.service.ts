import { supabaseAdmin } from "../../config/supabase";
import { claudeService } from "../../common/services/claude.service";
import { logger } from "../../config/logger";
import { AppError, ForbiddenError } from "../../common/utils/errors";
import { sendInstagramDM } from "../../common/services/meta-graph.service";
import { whatsappService } from "../../common/services/whatsapp.service";

// Cost per qualified lead in coins
export const DRIP_IQ_COIN_COST = 15;

// Allowed base plans for DripIQ
const ALLOWED_PLANS = ["dm_starter", "creator", "creator_pro", "agency"];

export class DripIQService {

  // ── Guard: plan + coins ────────────────────────────────────
  async assertCanQualify(userId: string): Promise<void> {
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("plan, drip_iq_coins")
      .eq("id", userId)
      .single();

    if (!profile || !ALLOWED_PLANS.includes(profile.plan)) {
      throw new ForbiddenError(
        "DripIQ requires DM Starter plan or above."
      );
    }
    if ((profile.drip_iq_coins ?? 0) < DRIP_IQ_COIN_COST) {
      throw new ForbiddenError(
        `Not enough DripIQ coins. You need ${DRIP_IQ_COIN_COST} coins per qualified lead.`
      );
    }
  }

  // ── Get or create settings for a creator ──────────────────
  async getSettings(userId: string) {
    const { data } = await supabaseAdmin
      .from("drip_iq_settings")
      .select("*")
      .eq("user_id", userId)
      .single();

    // Grant 15 free starter coins on first visit — enough for exactly 1 qualification
    await this.grantStarterCoinsIfEligible(userId);

    if (!data) {
      const { data: created } = await supabaseAdmin
        .from("drip_iq_settings")
        .insert({ user_id: userId })
        .select()
        .single();
      return created;
    }
    return data;
  }

  private async grantStarterCoinsIfEligible(userId: string): Promise<void> {
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("drip_iq_starter_coins_granted, drip_iq_coins, plan")
      .eq("id", userId)
      .single();

    if (!profile) return;

    if (!["dm_starter", "creator", "creator_pro", "agency"].includes(profile.plan)) return;

    // Already granted before
    if (profile.drip_iq_starter_coins_granted) return;

    // Already has coins — existing user who bought before this feature existed
    if ((profile.drip_iq_coins ?? 0) > 0) {
      // Just mark the flag so we never check again
      await supabaseAdmin
        .from("profiles")
        .update({ drip_iq_starter_coins_granted: true })
        .eq("id", userId);
      return;
    }

    // Check they have never made any coin purchase either
    const { count } = await supabaseAdmin
      .from("coin_purchases")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("product", "drip_iq")
      .eq("status", "paid");

    if ((count ?? 0) > 0) {
      await supabaseAdmin
        .from("profiles")
        .update({ drip_iq_starter_coins_granted: true })
        .eq("id", userId);
      return;
    }

    // Truly new to DripIQ — grant 15 free coins
    await supabaseAdmin.rpc("add_drip_iq_coins", {
      p_user_id: userId,
      p_amount: 15,
    });

    await supabaseAdmin
      .from("profiles")
      .update({ drip_iq_starter_coins_granted: true })
      .eq("id", userId);

    logger.info({ userId }, "DripIQ: 15 starter coins granted to new user");
  }

  // ── Save settings ──────────────────────────────────────────
  async saveSettings(userId: string, dto: {
    is_enabled?: boolean;
    questions?: string[];
    tone?: "friendly" | "formal" | "regional";
    opening_message?: string;
    closing_message?: string;
    whatsapp_number?: string;
    context?: string;
  }) {
    const { data, error } = await supabaseAdmin
      .from("drip_iq_settings")
      .upsert({ user_id: userId, ...dto, updated_at: new Date().toISOString() }, { onConflict: "user_id" })
      .select()
      .single();

    if (error) throw new AppError("Failed to save DripIQ settings", 500);
    return data;
  }

  // ── Dashboard summary ──────────────────────────────────────
  async getDashboard(userId: string) {
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("drip_iq_coins")
      .eq("id", userId)
      .single();

    const { data: sessions } = await supabaseAdmin
      .from("lead_qual_sessions")
      .select("tier, score, created_at, follower_username, answers, status")
      .eq("user_id", userId)
      .eq("status", "completed")
      .order("created_at", { ascending: false })
      .limit(200);

    const hot = sessions?.filter((s) => s.tier === "hot") ?? [];
    const warm = sessions?.filter((s) => s.tier === "warm") ?? [];
    const cold = sessions?.filter((s) => s.tier === "cold") ?? [];

    return {
      coins_remaining: profile?.drip_iq_coins ?? 0,
      coin_cost_per_lead: DRIP_IQ_COIN_COST,
      total_qualified: sessions?.length ?? 0,
      hot_count: hot.length,
      warm_count: warm.length,
      cold_count: cold.length,
      recent_hot: hot.slice(0, 5),
    };
  }

  // ── List qualified leads ───────────────────────────────────
  async listLeads(userId: string, tier?: string, page = 1, limit = 20) {
    let query = supabaseAdmin
      .from("lead_qual_sessions")
      .select("*", { count: "exact" })
      .eq("user_id", userId)
      .eq("status", "completed")
      .order("created_at", { ascending: false })
      .range((page - 1) * limit, page * limit - 1);

    if (tier && ["hot", "warm", "cold"].includes(tier)) {
      query = query.eq("tier", tier);
    }

    const { data, count, error } = await query;
    if (error) throw new AppError("Failed to fetch leads", 500);
    return { items: data ?? [], total: count ?? 0, page, limit };
  }

  // ── Get coin balance ───────────────────────────────────────
  async getCoinBalance(userId: string): Promise<number> {
    const { data } = await supabaseAdmin
      .from("profiles")
      .select("drip_iq_coins")
      .eq("id", userId)
      .single();
    return data?.drip_iq_coins ?? 0;
  }

  // ── Called from webhook when AutoDM fires ─────────────────
  // Returns true if qualification was started/continued
  async handleInboundDM(
    userId: string,
    igAccountId: string,
    automationId: string | null,
    followerIgUserId: string,
    followerUsername: string,
    messageText: string,
    igAccountDbId: string
  ): Promise<boolean> {
    // Check if there's an active session for this follower
    const { data: existingSession } = await supabaseAdmin
      .from("lead_qual_sessions")
      .select("*")
      .eq("user_id", userId)
      .eq("follower_ig_user_id", followerIgUserId)
      .eq("status", "active")
      .single();

    if (existingSession) {
      return this.continueQualification(existingSession, messageText, igAccountDbId);
    }

    // Check settings
    const settings = await this.getSettings(userId);
    if (!settings?.is_enabled) return false;

    // Check coins
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("plan, drip_iq_coins")
      .eq("id", userId)
      .single();

    if (!profile || !ALLOWED_PLANS.includes(profile.plan)) return false;
    if ((profile.drip_iq_coins ?? 0) < DRIP_IQ_COIN_COST) return false;

    // Direct DMs (no automationId) only qualify if user has set a context in settings.
    // Context is the user-controlled switch for direct DM qualification.
    // Automation-triggered DMs skip this gate — they always proceed.
    if (!automationId && !settings.context?.trim()) {
      logger.info({ userId, followerIgUserId }, "DripIQ: direct DM skipped — no context defined in settings");
      return false;
    }

    // Check relevance if context is defined (applies to both automation and direct DMs)
    if (settings.context?.trim()) {
      const isRelevant = await this.isMessageRelevant(messageText, settings.context);
      if (!isRelevant) {
        logger.info({ userId, followerIgUserId, direct: !automationId }, "DripIQ: message not relevant to context — skipping");
        return false;
      }
    }

    // Start new session (automationId may be null for direct DMs)
    return this.startQualification(
      userId, igAccountId, automationId, followerIgUserId,
      followerUsername, settings, igAccountDbId
    );
  }

  private async startQualification(
    userId: string,
    igAccountId: string,
      automationId: string | null,
    followerIgUserId: string,
    followerUsername: string,
    settings: any,
    igAccountDbId: string
  ): Promise<boolean> {
    try {
      const questions: string[] = settings.questions ?? [];
      if (questions.length === 0) return false;

      const conversation = [
        { role: "assistant", content: settings.opening_message }
      ];

      const { data: session , error: insertError } = await supabaseAdmin
        .from("lead_qual_sessions")
        .insert({
          user_id: userId,
          ig_account_id: igAccountId,
          automation_id: automationId,
          follower_ig_user_id: followerIgUserId,
          follower_username: followerUsername,
          conversation,
          step: 0,
          answers: {},
          status: "active",
        })
        .select()
        .single();

      // Unique index violation — another concurrent webhook already started a session
      if (insertError || !session) {
        logger.info({ userId, followerIgUserId }, "DripIQ: duplicate session insert blocked by unique index");
        return false;
      }

      if (!session) return false;

      // Send opening + first question together
      const firstMsg = `${settings.opening_message}\n\n${questions[0]}`;
      await sendInstagramDM(igAccountDbId, followerIgUserId, firstMsg);

      // Update conversation with first question sent
      await supabaseAdmin
        .from("lead_qual_sessions")
        .update({
          conversation: [
            { role: "assistant", content: firstMsg }
          ],
          step: 1,
        })
        .eq("id", session.id);

      return true;
    } catch (err) {
      logger.error({ err }, "DripIQ: Failed to start qualification");
      return false;
    }
  }

  private async continueQualification(
    session: any,
    messageText: string,
    igAccountDbId: string
  ): Promise<boolean> {
    try {
      // Check if follower wants to stop before doing anything else
      if (this.isOptOut(messageText)) {
        await supabaseAdmin
          .from("lead_qual_sessions")
          .update({
            status: "abandoned",
            updated_at: new Date().toISOString(),
          })
          .eq("id", session.id);

        logger.info({ sessionId: session.id }, "DripIQ: follower opted out — session abandoned");
        return false;
      }

      // Re-check plan eligibility — user may have downgraded or been suspended
      const { data: profile } = await supabaseAdmin
        .from("profiles")
        .select("plan, subscription_status, drip_iq_coins")
        .eq("id", session.user_id)
        .single();

      const planInvalid = !profile || !ALLOWED_PLANS.includes(profile.plan);
      const suspended = profile?.subscription_status === "suspended";
      const noCoins = (profile?.drip_iq_coins ?? 0) < DRIP_IQ_COIN_COST;

      if (planInvalid || suspended || noCoins) {
        await supabaseAdmin
          .from("lead_qual_sessions")
          .update({
            status: "abandoned",
            updated_at: new Date().toISOString(),
          })
          .eq("id", session.id);

        logger.warn(
          { sessionId: session.id, userId: session.user_id, planInvalid, suspended, noCoins },
          "DripIQ: session abandoned — user no longer eligible mid-session"
        );
        return false;
      }
      
      const settings = await this.getSettings(session.user_id);
      const questions: string[] = settings?.questions ?? [];
      const currentStep = session.step;

      // Save the follower's answer
      const updatedConversation = [
        ...session.conversation,
        { role: "user", content: messageText },
      ];
      const updatedAnswers = {
        ...session.answers,
        [questions[currentStep - 1] ?? `q${currentStep}`]: messageText,
      };

      const isLastQuestion = currentStep >= questions.length;

      if (isLastQuestion) {
        // Score the lead
        const { score, tier } = await this.scoreLead(updatedAnswers, settings);

        const closingMsg = settings?.closing_message ??
          "Thanks so much! Someone will reach out to you shortly.";

        await sendInstagramDM(igAccountDbId, session.follower_ig_user_id, closingMsg);

        await whatsappService.sendHotLeadAlert(
          settings.whatsapp_number,
          session.follower_username,
          score
        );

        // Deduct coins
        await supabaseAdmin.rpc("decrement_drip_iq_coins", {
          p_user_id: session.user_id,
          p_amount: DRIP_IQ_COIN_COST,
        });

        // Complete the session — lead_qual_sessions is the DripIQ lead store
        await supabaseAdmin
          .from("lead_qual_sessions")
          .update({
            conversation: [
              ...updatedConversation,
              { role: "assistant", content: closingMsg },
            ],
            answers: updatedAnswers,
            score,
            tier,
            status: "completed",
            coin_deducted: true,
            updated_at: new Date().toISOString(),
          })
          .eq("id", session.id);

      } else {
        // Ask next question
        const nextQuestion = questions[currentStep];
        await sendInstagramDM(igAccountDbId, session.follower_ig_user_id, nextQuestion);

        await supabaseAdmin
          .from("lead_qual_sessions")
          .update({
            conversation: [
              ...updatedConversation,
              { role: "assistant", content: nextQuestion },
            ],
            answers: updatedAnswers,
            step: currentStep + 1,
            updated_at: new Date().toISOString(),
          })
          .eq("id", session.id);
      }

      return true;
    } catch (err) {
      logger.error({ err }, "DripIQ: Failed to continue qualification");
      return false;
    }
  }
  private isOptOut(messageText: string): boolean {
    const normalized = messageText.trim().toLowerCase();
    const optOutPhrases = [
      "stop", "unsubscribe", "cancel", "quit", "exit", "end",
      "no thanks", "no thank you", "not interested", "leave me alone",
      "don't contact", "do not contact", "remove me", "opt out", "optout",
      // Hindi / regional common phrases
      "nahi chahiye", "nahin chahiye", "band karo", "mat bhejo",
      "nahi", "nope", "bye", "goodbye", "ciao",
    ];
    return optOutPhrases.some((phrase) => normalized === phrase || normalized.startsWith(phrase + " ") || normalized.endsWith(" " + phrase));
  }

  async isMessageRelevant(messageText: string, context: string): Promise<boolean> {
    const systemPrompt = `You are a relevance filter. A creator has described their business/niche below. Given an incoming Instagram DM, decide if the person MIGHT be interested in what the creator offers — even loosely.

    Creator context:
    ${context}

    Reply ONLY with JSON: {"relevant": true} or {"relevant": false}
    - relevant = true if the message shows any interest, curiosity, or intent related to the creator's niche
    - relevant = false if it's a greeting only, spam, follow-for-follow, collab request unrelated to niche, or completely off-topic`;

    try {
      const result = await claudeService.ask(systemPrompt, messageText, { maxTokens: 20 });
      const parsed = JSON.parse(result.trim());
      return parsed.relevant === true;
    } catch {
      return true; // fail open — if AI check fails, don't block qualification
    }
  }

  private async scoreLead(answers: Record<string, string>, settings: any): Promise<{
    score: number;
    tier: "hot" | "warm" | "cold";
  }> {
    const systemPrompt = `You are a lead scoring AI. Given a set of question-answer pairs from a sales qualification conversation, score the lead from 0 to 100.

Scoring guidelines:
- Budget: High budget = +40 points. Low/no budget = +5 points.
- Timeline: Ready now/this week = +30 points. This month = +20. Just exploring = +5.
- Type: Business/professional = +20. Individual = +10.
- Location: Local/reachable market = +10. Unclear = +5.

Return ONLY valid JSON: {"score": <number 0-100>, "tier": "hot"|"warm"|"cold"}
- hot = score >= 70
- warm = score 40-69  
- cold = score < 40`;

    try {
      const result = await claudeService.ask(
        systemPrompt,
        JSON.stringify(answers),
        { maxTokens: 100 }
      );
      const parsed = JSON.parse(result.trim());
      return {
        score: Math.min(100, Math.max(0, parsed.score ?? 50)),
        tier: parsed.tier ?? "warm",
      };
    } catch {
      // Fallback scoring
      const score = 50;
      return { score, tier: "warm" };
    }
  }
}

export const dripIQService = new DripIQService();
