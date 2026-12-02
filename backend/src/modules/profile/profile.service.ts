import { supabaseAdmin } from "../../config/supabase";
import { NotFoundError, ConflictError, AppError } from "../../common/utils/errors";
import { PLAN_LIMITS, numericLimit } from "../../common/utils/plan-limits";
import type { Profile, PlanTier, Language } from "../../database/types";
import type { UpdateProfileDto, UpdatePlanDto, UpdateLanguageDto } from "./profile.dto";
import { logger } from "../../config/logger";

export class ProfileService {
  async getProfile(userId: string): Promise<Profile> {
    const { data, error } = await supabaseAdmin
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .single();

    if (error || !data) throw new NotFoundError("Profile");
    return data as Profile;
  }

  async updateProfile(userId: string, dto: UpdateProfileDto): Promise<Profile> {
    const { data, error } = await supabaseAdmin
      .from("profiles")
      .update({
        ...(dto.display_name !== undefined ? { display_name: dto.display_name } : {}),
        ...(dto.website !== undefined ? { website: dto.website } : {}),
        ...(dto.avatar_url !== undefined ? { avatar_url: dto.avatar_url } : {}),
      })
      .eq("id", userId)
      .select()
      .single();

    if (error) throw new AppError(error.message, 500);
    return data as Profile;
  }

  async updatePlan(userId: string, dto: UpdatePlanDto): Promise<Profile> {
    // In production this is called by the payment webhook AFTER successful payment.
    // Calling it directly from the frontend is restricted to dev/demo flows.
    const { data, error } = await supabaseAdmin
      .from("profiles")
      .update({
        plan: dto.plan,
        plan_activated_at: new Date().toISOString(),
        plan_renews_at: dto.plan_renews_at ?? null,
        has_chosen_plan: true,
      })
      .eq("id", userId)
      .select()
      .single();

    if (error) throw new AppError(error.message, 500);
    return data as Profile;
  }

  async updateLanguage(userId: string, dto: UpdateLanguageDto): Promise<Profile> {
    const { data, error } = await supabaseAdmin
      .from("profiles")
      .update({ language: dto.language })
      .eq("id", userId)
      .select()
      .single();

    if (error) throw new AppError(error.message, 500);
    return data as Profile;
  }

  async getUsageForCurrentMonth(userId: string) {
    const month = new Date().toISOString().slice(0, 7); // YYYY-MM

    const { data, error } = await supabaseAdmin
      .from("usage_counters")
      .select("*")
      .eq("user_id", userId)
      .eq("month", month)
      .single();

    if (error && error.code !== "PGRST116") throw new AppError(error.message, 500);

    const counter = data ?? {
      dms_sent: 0,
      ai_replies_sent: 0,
      leads_captured: 0,
    };

    const profile = await this.getProfile(userId);
    const limits = PLAN_LIMITS[profile.plan];

    // Count active automations for trigger usage
    const { count: activeTriggers } = await supabaseAdmin
      .from("automations")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("status", "active");

    // Count connected IG accounts
    const { count: igCount } = await supabaseAdmin
      .from("instagram_accounts")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId);

    return {
      month,
      plan: profile.plan,
      limits: {
        maxDmsPerMonth: limits.maxDmsPerMonth,
        maxAiRepliesPerMonth: limits.maxAiRepliesPerMonth,
        maxTriggers: limits.maxTriggers,
        maxIgAccounts: limits.maxIgAccounts,
      },
      usage: {
        dms_sent: counter.dms_sent,
        ai_replies_sent: counter.ai_replies_sent,
        leads_captured: counter.leads_captured,
        active_triggers: activeTriggers ?? 0,
        ig_accounts: igCount ?? 0,
      },
    };
  }

async deleteAccount(userId: string): Promise<void> {
  // SQL function handles everything — deletes all user data + auth.users + profiles
  // All in one atomic transaction inside Postgres
  await supabaseAdmin.rpc("delete_user_account", { p_user_id: userId });
}

  async changePassword(userId: string, newPassword: string): Promise<void> {
  const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, {
    password: newPassword,
  });
  if (error) throw new AppError(error.message, 400);
  }
}

export const profileService = new ProfileService();
