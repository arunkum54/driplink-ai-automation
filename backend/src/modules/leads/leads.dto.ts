import { z } from "zod";
import { paginationSchema } from "../../common/utils/pagination";

export const createLeadSchema = z.object({
  email: z.string().email().max(200),
  name: z.string().max(100).optional(),
  phone: z.string().max(20).optional(),
  source_keyword: z.string().max(50).optional(),
  source_post: z.string().max(200).optional(),
  ig_account_id: z.string().uuid().optional(),
  automation_id: z.string().uuid().optional(),
});

export type CreateLeadDto = z.infer<typeof createLeadSchema>;

export const updateLeadSchema = z.object({
  status: z.enum(["new", "contacted", "converted"]).optional(),
  notes: z.string().max(1000).nullable().optional(),
});

export type UpdateLeadDto = z.infer<typeof updateLeadSchema>;

export const listLeadsSchema = paginationSchema.extend({
  status: z.enum(["new", "contacted", "converted"]).optional(),
  search: z.string().max(100).optional(),
});

export type ListLeadsQuery = z.infer<typeof listLeadsSchema>;
