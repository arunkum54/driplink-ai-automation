import { z } from "zod";

export const analyticsQuerySchema = z.object({
  range: z.enum(["7d", "14d", "30d", "90d"]).default("14d"),
  ig_account_id: z.string().uuid().optional(),
});

export type AnalyticsQuery = z.infer<typeof analyticsQuerySchema>;

export const trackEventSchema = z.object({
  event_type: z.enum(["dm_sent", "link_click", "lead_captured", "ai_reply"]),
  ig_account_id: z.string().uuid().optional(),
  automation_id: z.string().uuid().optional(),
  post_ref: z.string().max(200).optional(),
  metadata: z.record(z.unknown()).optional(),
});

export type TrackEventDto = z.infer<typeof trackEventSchema>;
