import { z } from "zod";
import { paginationSchema } from "../../common/utils/pagination";


// Enforces complexity — blocks "password", "12345678", etc.
export const strongPassword = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .regex(/[A-Z]/, "Must contain at least one uppercase letter")
  .regex(/[0-9]/, "Must contain at least one number")
  .regex(/[^A-Za-z0-9]/, "Must contain at least one special character");

export const adminLoginSchema = z.object({
  email: z.string().email(),
  password: strongPassword,
});

export const adminListUsersSchema = paginationSchema.extend({
  search: z.string().max(100).optional(),
  plan: z.enum(["free", "link_pro", "dm_starter", "creator", "creator_pro", "agency"]).optional(),
  subscription_status: z.enum(["active", "paused", "cancelled", "past_due"]).optional(),
});
export type AdminListUsersQuery = z.infer<typeof adminListUsersSchema>;

export const adminUpdateUserSchema = z.object({
  plan: z.enum(["free", "link_pro", "dm_starter", "creator", "creator_pro", "agency"]).optional(),
  subscription_status: z.enum(["active", "paused", "cancelled", "past_due"]).optional(),
  free_months_credit: z.number().int().min(0).max(24).optional(),
  billing_country: z.string().length(2).optional(),
});
export type AdminUpdateUserDto = z.infer<typeof adminUpdateUserSchema>;

export const adminCreateCouponSchema = z.object({
  code: z.string().max(50).optional(),
  type: z.enum(["percentage", "fixed", "free_month", "free_trial_extension", "referral_reward",
    "promotional", "seasonal", "subscription_discount", "one_time", "recurring"]),
  discount_value: z.number().min(0).max(100).optional(),
  currency: z.enum(["INR", "USD"]).default("INR"),
  description: z.string().max(300).optional(),
  applicable_plans: z.array(z.string()).default([]),
  applicable_countries: z.array(z.string()).default([]),
  new_users_only: z.boolean().default(false),
  existing_users_only: z.boolean().default(false),
  first_purchase_only: z.boolean().default(false),
  renewal_only: z.boolean().default(false),
  minimum_amount: z.number().optional(),
  maximum_discount: z.number().optional(),
  total_usage_limit: z.number().int().positive().optional(),
  per_user_limit: z.number().int().positive().default(1),
  daily_limit: z.number().int().positive().optional(),
  monthly_limit: z.number().int().positive().optional(),
  allow_stacking: z.boolean().default(false),
  starts_at: z.string().datetime().optional(),
  expires_at: z.string().datetime().nullable().optional(),
  is_active: z.boolean().default(true),
  is_public: z.boolean().default(true),
});
export type AdminCreateCouponDto = z.infer<typeof adminCreateCouponSchema>;

export const adminUpdateCouponSchema = z.object({
  is_active: z.boolean().optional(),
  expires_at: z.string().datetime().nullable().optional(),
  description: z.string().max(300).optional(),
  total_usage_limit: z.number().int().positive().nullable().optional(),
  discount_value: z.number().min(0).optional(),
});
export type AdminUpdateCouponDto = z.infer<typeof adminUpdateCouponSchema>;

export const adminListCouponsSchema = paginationSchema.extend({
  type: z.string().optional(),
  is_active: z.coerce.boolean().optional(),
  search: z.string().optional(),
});
export type AdminListCouponsQuery = z.infer<typeof adminListCouponsSchema>;

export const adminListReferralsSchema = paginationSchema.extend({
  status: z.enum(["pending", "converted", "rewarded", "expired", "fraud"]).optional(),
});
export type AdminListReferralsQuery = z.infer<typeof adminListReferralsSchema>;

export const bulkCreateCouponsSchema = z.object({
  count: z.number().int().min(1).max(500),
  template: adminCreateCouponSchema,
});

export const configUpdateSchema = z.object({
  value: z.any(),
});

export const promptTemplateSchema = z.object({
  name: z.string().min(1).max(100),
  slug: z.string().min(1).max(100),
  category: z.string().min(1).max(50),
  system_prompt: z.string().min(1),
  user_template: z.string().min(1),
  model: z.string().default("claude-sonnet-4-6"),
  is_active: z.boolean().default(true),
  is_ab_test: z.boolean().default(false),
  ab_weight: z.number().int().min(0).max(100).default(100),
});
