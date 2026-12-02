import { z } from "zod";
import { paginationSchema } from "../../common/utils/pagination";

export const createReportSchema = z.object({
  campaign_name: z.string().min(1).max(200),
  brand_name: z.string().max(100).optional(),
  post_ref: z.string().max(200).optional(),
  date_range_start: z.string().datetime(),
  date_range_end: z.string().datetime(),
  // Override computed stats if provided (e.g., for manual reports)
  dms_sent: z.number().int().min(0).optional(),
  link_clicks: z.number().int().min(0).optional(),
  leads_captured: z.number().int().min(0).optional(),
  purchases: z.number().int().min(0).optional(),
  is_white_label: z.boolean().default(false),
});

export type CreateReportDto = z.infer<typeof createReportSchema>;

export const listReportsSchema = paginationSchema;
export type ListReportsQuery = z.infer<typeof listReportsSchema>;
