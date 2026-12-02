import { z } from "zod";

const DOMAIN_REGEX = /^([a-zA-Z0-9]([a-zA-Z0-9\-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/;
const BLOCKED_DOMAINS = ["localhost", "127.0.0.1", "0.0.0.0", "::1"];

// Allows only http:// and https:// — blocks javascript:, data:, vbscript: etc.
const safeUrlSchema = z
  .string()
  .url()
  .max(500)
  .refine(
    (url) => ["https:", "http:"].includes(new URL(url).protocol),
    "Only http:// and https:// links are allowed"
  );

const customDomainSchema = z
  .string()
  .max(200)
  .regex(DOMAIN_REGEX, "Must be a bare domain like yourname.com — no http://, no slashes, no paths")
  .refine(
    (d) => !BLOCKED_DOMAINS.includes(d.toLowerCase()),
    "Internal addresses are not allowed"
  )
  .refine(
    (d) => !d.toLowerCase().startsWith("driplink"),
    "Cannot use DripLink's own domain"
  )
  .nullable()
  .optional();

export const upsertBioPageSchema = z.object({
  slug: z.string().min(2).max(50).regex(/^[a-z0-9_-]+$/, "Slug can only contain lowercase letters, numbers, hyphens, underscores").optional(),
  display_name: z.string().min(1).max(100).optional(),
  bio: z.string().max(500).nullable().optional(),
  avatar_url: safeUrlSchema.nullable().optional(),
  theme: z.enum(["minimal", "bold", "dark", "warm"]).optional(),
  custom_domain: customDomainSchema,   // <-- was: z.string().max(200).nullable().optional()
  lead_gate_enabled: z.boolean().optional(),
  remove_branding: z.boolean().optional(),
  is_published: z.boolean().optional(),
});

export type UpsertBioPageDto = z.infer<typeof upsertBioPageSchema>;

export const createBioLinkSchema = z.object({
  label: z.string().min(1).max(100),
  url: safeUrlSchema,
  is_active: z.boolean().default(true),
});

export type CreateBioLinkDto = z.infer<typeof createBioLinkSchema>;

export const updateBioLinkSchema = z.object({
  label: z.string().min(1).max(100).optional(),
  url: safeUrlSchema.optional(),
  is_active: z.boolean().optional(),
});

export type UpdateBioLinkDto = z.infer<typeof updateBioLinkSchema>;

export const reorderBioLinksSchema = z.object({
  ordered_ids: z.array(z.string().uuid()).min(1),
});

export type ReorderBioLinksDto = z.infer<typeof reorderBioLinksSchema>;

// NEW — domain ownership verification
export const verifyDomainSchema = z.object({
  domain: z.string().max(200).regex(DOMAIN_REGEX, "Must be a bare domain like yourname.com"),
});

export type VerifyDomainDto = z.infer<typeof verifyDomainSchema>;