import { z } from "zod";
import { paginationSchema } from "../../common/utils/pagination";

export const updateKnowledgeBaseSchema = z.object({
  faq_content: z.string().min(1).max(50_000),
  tone: z.enum(["formal", "friendly", "regional"]).default("friendly"),
  ai_enabled: z.boolean().default(true),
  ig_account_id: z.string().uuid().optional(),
});

export type UpdateKnowledgeBaseDto = z.infer<typeof updateKnowledgeBaseSchema>;

export const updateAISettingsSchema = z.object({
  ai_enabled: z.boolean().optional(),
  tone: z.enum(["formal", "friendly", "regional"]).optional(),
});

export type UpdateAISettingsDto = z.infer<typeof updateAISettingsSchema>;

export const testAIReplySchema = z.object({
  question: z.string().min(1).max(500),
});

export type TestAIReplyDto = z.infer<typeof testAIReplySchema>;

export const sendManualReplySchema = z.object({
  reply: z.string().min(1).max(2000),
});

export type SendManualReplyDto = z.infer<typeof sendManualReplySchema>;

export const listConversationsSchema = paginationSchema.extend({
  status: z.enum(["replied", "needs_review", "pending"]).optional(),
});

export type ListConversationsQuery = z.infer<typeof listConversationsSchema>;
