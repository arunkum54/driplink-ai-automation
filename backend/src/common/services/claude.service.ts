import Anthropic from "@anthropic-ai/sdk";
import { config } from "../../config/index";
import { logger } from "../../config/logger";
import { cache, cacheKeys } from "../../config/redis";
import { ExternalServiceError } from "../utils/errors";

export interface ClaudeMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ClaudeRequest {
  systemPrompt: string;
  messages: ClaudeMessage[];
  maxTokens?: number;
  temperature?: number;
  cacheKey?: string;
  cacheTtl?: number;
}

export interface ClaudeResponse {
  content: string;
  inputTokens: number;
  outputTokens: number;
  model: string;
  cached: boolean;
}

const client = config.anthropic.apiKey
  ? new Anthropic({ apiKey: config.anthropic.apiKey })
  : null;

/**
 * Core Claude service — single integration point for all AI features.
 * Handles caching, error wrapping, token tracking, and model switching.
 */
export class ClaudeService {
  private model: string;

  constructor(model?: string) {
    this.model = model ?? config.anthropic.model ?? "claude-sonnet-4-6";
  }

  async complete(req: ClaudeRequest): Promise<ClaudeResponse> {
    // Serve from cache if available
    if (req.cacheKey) {
      const cached = await cache.get<ClaudeResponse>(req.cacheKey);
      if (cached) {
        logger.debug({ cacheKey: req.cacheKey }, "Claude cache hit");
        return { ...cached, cached: true };
      }
    }

    if (!client) {
      logger.warn("ANTHROPIC_API_KEY not set — returning stub response");
      return {
        content: "AI features require ANTHROPIC_API_KEY to be configured.",
        inputTokens: 0,
        outputTokens: 0,
        model: this.model,
        cached: false,
      };
    }

    try {
      const response = await client.messages.create({
        model: this.model,
        max_tokens: req.maxTokens ?? 1000,
        system: req.systemPrompt,
        messages: req.messages.map((m) => ({
          role: m.role,
          content: m.content,
        })),
      });

      const content =
        response.content
          .filter((b) => b.type === "text")
          .map((b) => (b as { type: "text"; text: string }).text)
          .join("") ?? "";

      const result: ClaudeResponse = {
        content,
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
        model: response.model,
        cached: false,
      };

      // Store in cache if key provided
      if (req.cacheKey && req.cacheTtl) {
        await cache.set(req.cacheKey, result, req.cacheTtl);
      }

      return result;
    } catch (err: any) {
      logger.error({ err, model: this.model }, "Claude API error");
      if (err?.status === 429) {
        throw new ExternalServiceError("Claude AI", "Rate limit exceeded. Please try again shortly.");
      }
      if (err?.status === 529) {
        throw new ExternalServiceError("Claude AI", "Claude is overloaded. Please try again in a moment.");
      }
      throw new ExternalServiceError("Claude AI", err?.message ?? "Unknown error");
    }
  }

  /**
   * Single-turn completion for simple classification/generation tasks
   */
  async ask(systemPrompt: string, userMessage: string, opts?: {
    maxTokens?: number;
    cacheKey?: string;
    cacheTtl?: number;
  }): Promise<string> {
    const result = await this.complete({
      systemPrompt,
      messages: [{ role: "user", content: userMessage }],
      maxTokens: opts?.maxTokens ?? 500,
      cacheKey: opts?.cacheKey,
      cacheTtl: opts?.cacheTtl,
    });
    return result.content;
  }

  /**
   * Classify comment sentiment/type using Claude
   */
  async classifyComment(commentText: string): Promise<{
    type: "keyword" | "purchase_intent" | "spam" | "positive" | "question" | "neutral";
    confidence: number;
  }> {
    const cacheKey = `classify:comment:${Buffer.from(commentText).toString("base64").slice(0, 32)}`;
    const cached = await cache.get<{ type: string; confidence: number }>(cacheKey);
    if (cached) return cached as any;

    const systemPrompt = `You are a comment classifier for Instagram. 
Classify comments into exactly one of these types: keyword, purchase_intent, spam, positive, question, neutral.
- keyword: comment contains words like LINK, FREE, RECIPE, GUIDE, FREEBIE, SEND, etc.
- purchase_intent: asking about price, cost, shipping, buying, ordering
- spam: self-promotion, follow-for-follow, suspicious links, bots
- positive: praise, love, appreciation, emojis expressing positivity
- question: genuine question not about purchasing
- neutral: none of the above

Respond with ONLY a JSON object: {"type": "...", "confidence": 0.0-1.0}`;

    try {
      const response = await this.ask(systemPrompt, commentText, {
        maxTokens: 100,
        cacheKey,
        cacheTtl: 3600,
      });
      const parsed = JSON.parse(response.trim());
      return parsed;
    } catch {
      // Fallback to rule-based if Claude fails
      return this.ruleBasedClassify(commentText);
    }
  }

  /**
   * Generate FAQ reply using the creator's knowledge base
   */
  async generateFAQReply(
    question: string,
    faqContent: string,
    tone: "formal" | "friendly" | "regional"
  ): Promise<{ reply: string; matched: boolean }> {
    const toneInstructions: Record<typeof tone, string> = {
      formal: "Respond in a professional, formal tone.",
      friendly: "Respond in a warm, friendly, conversational tone like a creator talking to their community.",
      regional: "Respond naturally — if the question is in Hindi or another Indian language, reply in that language. Use a casual, relatable Indian tone.",
    };

    const systemPrompt = `You are an AI assistant for an Instagram creator helping answer follower questions via DM.
${toneInstructions[tone]}
Answer ONLY using the knowledge base provided below. 
If the question is not covered, respond with exactly: OUTSIDE_FAQ
Keep responses concise (under 200 words) and conversational.

Knowledge Base:
${faqContent}`;

    const result = await this.complete({
      systemPrompt,
      messages: [{ role: "user", content: question }],
      maxTokens: 300,
    });

    if (result.content.trim() === "OUTSIDE_FAQ" || !result.content.trim()) {
      return {
        reply: "This question isn't covered in your knowledge base yet. Add a Q&A pair to handle it.",
        matched: false,
      };
    }

    return { reply: result.content.trim(), matched: true };
  }

  /**
   * Generate AutoDM message content
   */
  async generateDMMessage(
    template: string,
    context: {
      username: string;
      keyword: string;
      postTitle?: string;
      language?: string;
    }
  ): Promise<string> {
    // Simple variable substitution for most cases
    let message = template
      .replace(/\{name\}/gi, context.username)
      .replace(/\{keyword\}/gi, context.keyword)
      .replace(/\{post\}/gi, context.postTitle ?? "the post");

    return message;
  }

  private ruleBasedClassify(text: string): {
    type: "keyword" | "purchase_intent" | "spam" | "positive" | "question" | "neutral";
    confidence: number;
  } {
    const lower = text.toLowerCase();
    if (/follow me|free money|giveaway|check.*(my|out)|click.*link.*bio/i.test(text))
      return { type: "spam", confidence: 0.85 };
    if (/\b(link|freebie|free|recipe|guide|send|dm)\b/i.test(text))
      return { type: "keyword", confidence: 0.90 };
    if (/\b(buy|price|cost|shipping|how much|order|purchase|shop)\b/i.test(lower))
      return { type: "purchase_intent", confidence: 0.80 };
    if (/love|amazing|great|awesome|beautiful|wonderful|❤️|😍|🔥|👏|💕/i.test(text))
      return { type: "positive", confidence: 0.80 };
    if (/\?/.test(text)) return { type: "question", confidence: 0.70 };
    return { type: "neutral", confidence: 0.60 };
  }
}

export const claudeService = new ClaudeService();
