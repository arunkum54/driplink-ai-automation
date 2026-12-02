import { z } from "zod";

export const adminGrantCoinsSchema = z.object({
  grant_drip_iq_coins: z.number().int().min(1).max(10000).optional(),
  grant_campaign_coins: z.number().int().min(1).max(10000).optional(),
});
export type AdminGrantCoinsDto = z.infer<typeof adminGrantCoinsSchema>;