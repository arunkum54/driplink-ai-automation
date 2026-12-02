import { supabaseAdmin } from "../../config/supabase";
import { AppError } from "../../common/utils/errors";
import type { NotificationPreference } from "../../database/types";
import type { UpdateNotificationPrefsDto } from "./notifications.dto";

export class NotificationsService {
  async getPreferences(userId: string): Promise<NotificationPreference> {
    const { data, error } = await supabaseAdmin
      .from("notification_preferences")
      .select("*")
      .eq("user_id", userId)
      .single();

    if (error && error.code !== "PGRST116") throw new AppError(error.message, 500);

    if (!data) {
      // Auto-create defaults
      return this.createDefaults(userId);
    }

    return data as NotificationPreference;
  }

  async updatePreferences(userId: string, dto: UpdateNotificationPrefsDto): Promise<NotificationPreference> {
    const existing = await this.getPreferences(userId);

    const { data, error } = await supabaseAdmin
      .from("notification_preferences")
      .update({
        ...(dto.weekly_digest !== undefined ? { weekly_digest: dto.weekly_digest } : {}),
        ...(dto.new_lead !== undefined ? { new_lead: dto.new_lead } : {}),
        ...(dto.queue_alert !== undefined ? { queue_alert: dto.queue_alert } : {}),
        ...(dto.ai_review_needed !== undefined ? { ai_review_needed: dto.ai_review_needed } : {}),
        ...(dto.payment_receipt !== undefined ? { payment_receipt: dto.payment_receipt } : {}),
      })
      .eq("user_id", userId)
      .select()
      .single();

    if (error) throw new AppError(error.message, 500);
    return data as NotificationPreference;
  }

  private async createDefaults(userId: string): Promise<NotificationPreference> {
    const { data, error } = await supabaseAdmin
      .from("notification_preferences")
      .insert({
        user_id: userId,
        weekly_digest: true,
        new_lead: true,
        queue_alert: false,
        ai_review_needed: true,
        payment_receipt: true,
      })
      .select()
      .single();

    if (error) throw new AppError(error.message, 500);
    return data as NotificationPreference;
  }
}

export const notificationsService = new NotificationsService();
