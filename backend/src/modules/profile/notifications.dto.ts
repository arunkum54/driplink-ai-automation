import { z } from "zod";

export const updateNotificationPrefsSchema = z.object({
  weekly_digest: z.boolean().optional(),
  new_lead: z.boolean().optional(),
  queue_alert: z.boolean().optional(),
  ai_review_needed: z.boolean().optional(),
  payment_receipt: z.boolean().optional(),
});

export type UpdateNotificationPrefsDto = z.infer<typeof updateNotificationPrefsSchema>;
