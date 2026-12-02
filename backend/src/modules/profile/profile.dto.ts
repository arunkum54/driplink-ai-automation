import { z } from "zod";

// Allows only http:// and https:// — blocks javascript:, data:, vbscript: etc.
const safeUrlSchema = (maxLen: number) =>
  z
    .string()
    .url()
    .max(maxLen)
    .refine(
      (url) => ["https:", "http:"].includes(new URL(url).protocol),
      "Only http:// and https:// links are allowed"
    );

// Enforces complexity — blocks "password", "12345678", etc.
const strongPassword = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .regex(/[A-Z]/, "Must contain at least one uppercase letter")
  .regex(/[0-9]/, "Must contain at least one number")
  .regex(/[^A-Za-z0-9]/, "Must contain at least one special character");


export const updateProfileSchema = z.object({
  display_name: z.string().min(1).max(100).optional(),
  website: safeUrlSchema(200).nullable().optional(),
  avatar_url: safeUrlSchema(500).nullable().optional(),
});

export type UpdateProfileDto = z.infer<typeof updateProfileSchema>;

export const updatePlanSchema = z.object({
  plan: z.enum(["free", "link_pro", "dm_starter", "creator", "creator_pro", "agency"]),
  plan_renews_at: z.string().datetime().optional(),
});

export type UpdatePlanDto = z.infer<typeof updatePlanSchema>;

export const updateLanguageSchema = z.object({
  language: z.enum(["en", "hi", "ta", "te", "bn"]),
});

export type UpdateLanguageDto = z.infer<typeof updateLanguageSchema>;

export const changePasswordSchema = z.object({
  current_password: z.string().min(1, "Current password is required"),
  new_password: strongPassword,
});

export type ChangePasswordDto = z.infer<typeof changePasswordSchema>;