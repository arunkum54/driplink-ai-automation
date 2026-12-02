import { z } from "zod";

export const connectInstagramSchema = z.object({
  ig_username: z.string().min(1).max(30),
  ig_user_id: z.string().optional(),
  follower_count: z.number().int().min(0).optional(),
  access_token: z.string().optional(),
  token_expires_at: z.string().datetime().optional(),
});

export type ConnectInstagramDto = z.infer<typeof connectInstagramSchema>;

export const updateInstagramSchema = z.object({
  follower_count: z.number().int().min(0).optional(),
  is_primary: z.boolean().optional(),
});

export type UpdateInstagramDto = z.infer<typeof updateInstagramSchema>;
