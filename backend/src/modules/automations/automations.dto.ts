import { z } from "zod";
import { paginationSchema } from "../../common/utils/pagination";

export const createAutomationSchema = z.object({
  keyword: z.string().min(1).max(30).regex(/^\S+$/, "Keyword cannot contain spaces"),
  post_ref: z.string().max(200).optional(),
  post_type: z.enum(["Reel", "Post", "Story", "Carousel"]).default("Reel"),
  trigger_types: z.array(z.enum(["comment", "story_reply", "story_mention"])).min(1).default(["comment"]),
  message_template: z.string().min(1).max(1000),
  follower_gate: z.enum(["everyone", "followers_only", "non_followers_only"]).default("everyone"),
  ig_account_id: z.string().uuid().optional(),
});

export type CreateAutomationDto = z.infer<typeof createAutomationSchema>;

export const updateAutomationSchema = z.object({
  keyword: z.string().min(1).max(30).regex(/^\S+$/).optional(),
  post_ref: z.string().max(200).nullable().optional(),
  post_type: z.enum(["Reel", "Post", "Story", "Carousel"]).optional(),
  trigger_types: z.array(z.enum(["comment", "story_reply", "story_mention"])).min(1).optional(),
  message_template: z.string().min(1).max(1000).optional(),
  follower_gate: z.enum(["everyone", "followers_only", "non_followers_only"]).optional(),
  status: z.enum(["active", "paused", "archived"]).optional(),
});

export type UpdateAutomationDto = z.infer<typeof updateAutomationSchema>;

export const listAutomationsSchema = paginationSchema.extend({
  status: z.enum(["active", "paused", "archived"]).optional(),
});

export type ListAutomationsQuery = z.infer<typeof listAutomationsSchema>;
