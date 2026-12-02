import { supabaseAdmin } from "../../config/supabase";
import { AppError, NotFoundError } from "../../common/utils/errors";
import { buildRange, buildPagination } from "../../common/utils/pagination";
import type { ListCouponsQuery } from "./coupons.dto";

export class CouponsService {
  /** Customer: validate a coupon before checkout */
  async validateCoupon(
    code: string,
    userId: string,
    plan: string,
    amount: number,
    country: string
  ) {
    const { data, error } = await supabaseAdmin.rpc("validate_and_apply_coupon", {
      p_coupon_code: code,
      p_user_id: userId,
      p_plan: plan,
      p_amount: amount,
      p_country: country,
    });

    if (error) throw new AppError(error.message, 500);
    return data;
  }

  /** Customer: get their coupon redemption history */
  async getRedemptionHistory(userId: string, query: ListCouponsQuery) {
    const { page, limit } = query;
    const { from, to } = buildRange(page, limit);

    const { data, error, count } = await supabaseAdmin
      .from("coupon_redemptions")
      .select(`
        id, discount_amount, currency, redeemed_at,
        coupons ( code, type, description )
      `, { count: "exact" })
      .eq("user_id", userId)
      .order("redeemed_at", { ascending: false })
      .range(from, to);

    if (error) throw new AppError(error.message, 500);
    return buildPagination(data ?? [], count ?? 0, page, limit);
  }

  /** Customer: list active public coupons they can use */
  async listAvailableCoupons(plan: string) {
    const { data, error } = await supabaseAdmin
      .from("coupons")
      .select("code, type, description, discount_value, expires_at")
      .eq("is_active", true)
      .eq("is_public", true)
      .eq("is_auto_issued", false)
      .or(`applicable_plans.eq.{},applicable_plans.cs.{${plan}}`)
      .or("expires_at.is.null,expires_at.gt." + new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(20);

    if (error) throw new AppError(error.message, 500);
    return data ?? [];
  }
}

export const couponsService = new CouponsService();
