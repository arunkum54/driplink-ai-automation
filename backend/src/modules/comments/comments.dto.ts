import { z } from "zod";
import { paginationSchema } from "../../common/utils/pagination";

export const listCommentsSchema = paginationSchema.extend({
  type: z.enum(["keyword", "purchase_intent", "spam", "positive", "question", "neutral"]).optional(),
  search: z.string().max(100).optional(),
});

export type ListCommentsQuery = z.infer<typeof listCommentsSchema>;

export const createCommentRuleSchema = z.object({
  trigger_type: z.string().min(1).max(100),
  action_type: z.string().min(1).max(100),
  description: z.string().max(300).optional(),
  ig_account_id: z.string().uuid().optional(),
});

export type CreateCommentRuleDto = z.infer<typeof createCommentRuleSchema>;

export const updateCommentRuleSchema = z.object({
  trigger_type: z.string().min(1).max(100).optional(),
  action_type: z.string().min(1).max(100).optional(),
  description: z.string().max(300).nullable().optional(),
  is_active: z.boolean().optional(),
});

export type UpdateCommentRuleDto = z.infer<typeof updateCommentRuleSchema>;

export const listRulesSchema = paginationSchema;
export type ListRulesQuery = z.infer<typeof listRulesSchema>;
