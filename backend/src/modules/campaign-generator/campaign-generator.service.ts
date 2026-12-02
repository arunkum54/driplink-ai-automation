import { supabaseAdmin } from "../../config/supabase";
import { claudeService } from "../../common/services/claude.service";
import { logger } from "../../config/logger";
import { AppError, ForbiddenError } from "../../common/utils/errors";
import { PLAN_LIMITS } from "../../common/utils/plan-limits";

export const CAMPAIGN_COIN_COST = 10;
const ALLOWED_PLANS = ["dm_starter", "creator", "creator_pro", "agency"];

export interface GeneratedCampaign {
  campaign_name: string;
  keywords: string[];
  autodm_message: string;
  follow_up_message: string;
  bio_page: {
    display_name: string;
    bio: string;
    cta: string;
  };
  lead_form_fields: string[];
  faq_content: string;
  welcome_message: string;
}

export class CampaignGeneratorService {

  async assertCanGenerate(userId: string): Promise<void> {
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("plan, campaign_coins")
      .eq("id", userId)
      .single();

    if (!profile || !ALLOWED_PLANS.includes(profile.plan)) {
      throw new ForbiddenError("Campaign Generator requires DM Starter plan or above.");
    }
  }

  async assertHasCoins(userId: string): Promise<void> {
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("campaign_coins")
      .eq("id", userId)
      .single();

    if ((profile?.campaign_coins ?? 0) < CAMPAIGN_COIN_COST) {
      throw new ForbiddenError(
        `Not enough Campaign coins. You need ${CAMPAIGN_COIN_COST} coins to apply a campaign.`
      );
    }
  }

  // ── Generate campaign from description ────────────────────
  // Free to generate (preview). Coins deducted only on apply.
  async generateCampaign(userId: string, description: string): Promise<{ id: string; campaign: GeneratedCampaign }> {
    const systemPrompt = `You are a DripLink Instagram campaign strategist. A creator has described their product or promotion below. Generate a complete Instagram DM campaign as valid JSON.

  Rules:
  - keywords: exactly 5 single words or short phrases, ALL UPPERCASE
  - autodm_message: under 160 characters, warm and engaging, include {name} placeholder
  - follow_up_message: under 160 characters, gentle nudge if no response in 24h
  - bio_page.display_name: under 60 characters
  - bio_page.bio: under 150 characters
  - bio_page.cta: under 30 characters (button text)
  - lead_form_fields: 2-3 relevant fields from: name, email, phone, whatsapp, city, experience, budget
  - faq_content: exactly 8 Q&A pairs as "Q: ...\nA: ..." joined by double newline
  - welcome_message: first message to send after someone joins, under 200 chars
  - campaign_name: short catchy name for this campaign, under 50 chars
  - Detect language from the description — if Hindi/regional, respond in that language
  - Return ONLY the JSON object, no markdown, no preamble`;

    const result = await claudeService.ask(systemPrompt, description, { maxTokens: 2000 });

    let campaign: GeneratedCampaign;
    try {
      const clean = result.replace(/```json|```/g, "").trim();
      campaign = JSON.parse(clean);
    } catch (err) {
      logger.error({ err, result }, "Failed to parse campaign JSON from Claude");
      throw new AppError("AI generation failed — could not parse response. Please try again.", 500);
    }

    // Save as draft (no coins deducted yet)
    const { data: saved } = await supabaseAdmin
      .from("generated_campaigns")
      .insert({
        user_id: userId,
        description,
        generated_data: campaign,
        status: "draft",
      })
      .select()
      .single();

    if (!saved) throw new AppError("Failed to save campaign draft", 500);

    return { id: saved.id, campaign };
  }

  // ── Apply campaign — deducts coins ────────────────────────
  async applyCampaign(userId: string, campaignId: string, igAccountId?: string, sendFollowUp = false): Promise<{
    automations_created: number;
    bio_updated: boolean;
    faq_updated: boolean;
    skipped: string[];
  }> {
    const { data: saved } = await supabaseAdmin
      .from("generated_campaigns")
      .select("*")
      .eq("id", campaignId)
      .eq("user_id", userId)
      .single();

    if (!saved) throw new AppError("Campaign not found", 404);
    if (saved.status === "applied") throw new AppError("Campaign already applied", 409);
    if (saved.status === "applying") throw new AppError("Campaign is already being applied", 409);

    // Mark as applying immediately — prevents double-tap race condition
    const { error: lockError } = await supabaseAdmin
      .from("generated_campaigns")
      .update({ status: "applying" })
      .eq("id", campaignId)
      .eq("status", "draft"); 

    if (lockError) throw new AppError("Campaign is already being applied", 409);

    await this.assertHasCoins(userId);
    try {

    const campaign: GeneratedCampaign = saved.generated_data;
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("plan")
      .eq("id", userId)
      .single();

    const plan = profile?.plan ?? "free";
    const limits = PLAN_LIMITS[plan as keyof typeof PLAN_LIMITS];
    const skipped: string[] = [];
    let automationsCreated = 0;
    let bioUpdated = false;
    let faqUpdated = false;

    // 1. Create AutoDM rules for each keyword
    const { data: existingAutomations } = await supabaseAdmin
      .from("automations")
      .select("id, keyword")
      .eq("user_id", userId)
      .eq("status", "active");

    const existingCount = existingAutomations?.length ?? 0;
    const maxTriggers = limits.maxTriggers === "unlimited" ? Infinity : limits.maxTriggers;

    for (const keyword of campaign.keywords) {
      if (existingCount + automationsCreated >= maxTriggers) {
        skipped.push(`Keyword "${keyword}" skipped — automation limit reached for your plan`);
        continue;
      }

      const alreadyExists = existingAutomations?.find(
        (a) => a.keyword.toUpperCase() === keyword.toUpperCase()
      );
      if (alreadyExists) {
        skipped.push(`Keyword "${keyword}" skipped — already exists`);
        continue;
      }

      const { error } = await supabaseAdmin.from("automations").insert({
        user_id: userId,
        ig_account_id: igAccountId ?? null,
        keyword,
        message_template: campaign.autodm_message,
        post_type: "Reel",
        follower_gate: "everyone",
        status: "active",
        dm_count: 0,
        queue_remaining: 0,
      });

      if (!error) automationsCreated++;
      else skipped.push(`Keyword "${keyword}" failed to create`);
    }

    // 2. Update bio page (only if plan supports it)
    if (limits.hasLinkInBio) {
      try {
        await supabaseAdmin
          .from("bio_pages")
          .upsert({
            user_id: userId,
            display_name: campaign.bio_page.display_name,
            bio: campaign.bio_page.bio,
            is_published: true,
            updated_at: new Date().toISOString(),
          }, { onConflict: "user_id" });
        bioUpdated = true;
      } catch (err) {
        skipped.push("Bio page update failed");
        logger.error({ err }, "Campaign apply: bio page update failed");
      }
    } else {
      skipped.push("Bio page skipped — not available on your plan");
    }

    // 3. Update AI Concierge FAQ (only if plan supports it)
    if (limits.hasAiConcierge) {
      try {
        await supabaseAdmin
          .from("ai_knowledge_bases")
          .upsert({
            user_id: userId,
            content: campaign.faq_content,
            ai_enabled: true,
            tone: "friendly",
            updated_at: new Date().toISOString(),
          }, { onConflict: "user_id" });
        faqUpdated = true;
      } catch (err) {
        skipped.push("AI Concierge FAQ update failed");
        logger.error({ err }, "Campaign apply: AI concierge update failed");
      }
    } else {
      skipped.push("AI Concierge FAQ skipped — not available on your plan");
    }

    // 4. Deduct coins
    await supabaseAdmin.rpc("decrement_campaign_coins", {
      p_user_id: userId,
      p_amount: CAMPAIGN_COIN_COST,
    });

    // 5. Mark campaign as applied
    const followUpScheduledAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    await supabaseAdmin
      .from("generated_campaigns")
      .update({
        status: "applied",
        applied_at: new Date().toISOString(),
        coin_deducted: true,
        follow_up_message: sendFollowUp ? (campaign.follow_up_message ?? null) : null,
        follow_up_scheduled_at: sendFollowUp && campaign.follow_up_message ? followUpScheduledAt : null,
      })
      .eq("id", campaignId);

      return {
        automations_created: automationsCreated,
        bio_updated: bioUpdated,
        faq_updated: faqUpdated,
        skipped,
      };
    } catch (err) {
      // Reset back to draft so user can retry
      await supabaseAdmin
        .from("generated_campaigns")
        .update({ status: "draft" })
        .eq("id", campaignId)
        .eq("status", "applying");
      throw err;
    }
  }
  

  // ── List past campaigns ────────────────────────────────────
  async listCampaigns(userId: string, page = 1, limit = 20) {
    const { data, count } = await supabaseAdmin
      .from("generated_campaigns")
      .select("id, description, status, applied_at, created_at, generated_data->campaign_name", { count: "exact" })
      .eq("user_id", userId)
      .neq("status", "discarded")
      .order("created_at", { ascending: false })
      .range((page - 1) * limit, page * limit - 1);

    return { items: data ?? [], total: count ?? 0, page, limit };
  }

  async getCampaign(userId: string, campaignId: string) {
    const { data } = await supabaseAdmin
      .from("generated_campaigns")
      .select("*")
      .eq("id", campaignId)
      .eq("user_id", userId)
      .single();

    if (!data) throw new AppError("Campaign not found", 404);
    return data;
  }

  async discardCampaign(userId: string, campaignId: string) {
    await supabaseAdmin
      .from("generated_campaigns")
      .update({ status: "discarded" })
      .eq("id", campaignId)
      .eq("user_id", userId);
  }

  async getCoinBalance(userId: string): Promise<number> {
    const { data } = await supabaseAdmin
      .from("profiles")
      .select("campaign_coins")
      .eq("id", userId)
      .single();
    return data?.campaign_coins ?? 0;
  }
}

export const campaignGeneratorService = new CampaignGeneratorService();
