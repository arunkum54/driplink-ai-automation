import Redis from "ioredis";
import { config } from "./index";
import { logger } from "./logger";

let redisInstance: Redis | null = null;

export function getRedis(): Redis {
  if (redisInstance) return redisInstance;

  redisInstance = new Redis(config.redis.url, {
    maxRetriesPerRequest: 3,
    enableReadyCheck: true,
    lazyConnect: false,
    // Exponential backoff on reconnect
    retryStrategy: (times: number) => {
      if (times > 10) {
        logger.error("Redis: max reconnect attempts reached");
        return null; // Stop retrying
      }
      return Math.min(times * 200, 3000);
    },
  });

  redisInstance.on("connect", () => logger.info("Redis connected"));
  redisInstance.on("ready", () => logger.info("Redis ready"));
  redisInstance.on("error", (err) => logger.error({ err }, "Redis error"));
  redisInstance.on("close", () => logger.warn("Redis connection closed"));
  redisInstance.on("reconnecting", (ms: number) =>
    logger.info({ ms }, "Redis reconnecting")
  );

  return redisInstance;
}

/**
 * Generic cache helper — get/set with automatic JSON serialization
 */
export const cache = {
  async get<T>(key: string): Promise<T | null> {
    const redis = getRedis();
    const val = await redis.get(key);
    if (!val) return null;
    try {
      return JSON.parse(val) as T;
    } catch {
      return val as unknown as T;
    }
  },

  async set(key: string, value: unknown, ttlSeconds?: number): Promise<void> {
    const redis = getRedis();
    const serialized = JSON.stringify(value);
    if (ttlSeconds) {
      await redis.setex(key, ttlSeconds, serialized);
    } else {
      await redis.set(key, serialized);
    }
  },

  async del(key: string): Promise<void> {
    await getRedis().del(key);
  },

  async delPattern(pattern: string): Promise<void> {
    const redis = getRedis();
    let cursor = "0";
    const found: string[] = [];

    do {
      const [nextCursor, keys] = await redis.scan(cursor, "MATCH", pattern, "COUNT", 100);
      cursor = nextCursor;
      found.push(...keys);
    } while (cursor !== "0");

    if (found.length > 0) {
      // Delete in batches of 500 to avoid a single oversized DEL command
      for (let i = 0; i < found.length; i += 500) {
        await redis.del(...found.slice(i, i + 500));
      }
    }
  },

  async incr(key: string, ttlSeconds?: number): Promise<number> {
    const redis = getRedis();
    const count = await redis.incr(key);
    if (count === 1 && ttlSeconds) {
      await redis.expire(key, ttlSeconds);
    }
    return count;
  },

  async exists(key: string): Promise<boolean> {
    return (await getRedis().exists(key)) === 1;
  },
};

/**
 * Cache key builders — centralised so changes don't scatter
 */
export const cacheKeys = {
  profile: (userId: string) => `profile:${userId}`,
  usage: (userId: string, month: string) => `usage:${userId}:${month}`,
  analytics: (userId: string, range: string) => `analytics:${userId}:${range}`,
  bioPage: (slug: string) => `bio:slug:${slug}`,
  automations: (userId: string) => `automations:list:${userId}`,
  paymentSession: (sessionId: string) => `payment:session:${sessionId}`,
  rateLimitApi: (userId: string) => `rl:api:${userId}`,
  rateLimitAuth: (ip: string) => `rl:auth:${ip}`,
  abandonedCheckout: (userId: string) => `checkout:abandoned:${userId}`,
  whatsappReminder: (userId: string, type: string) => `reminder:wa:${userId}:${type}`,
  emailReminder: (userId: string, type: string) => `reminder:email:${userId}:${type}`,
  twoFaVerified: (sessionKey: string) => `2fa:verified:${sessionKey}`,
};

export async function closeRedis(): Promise<void> {
  if (redisInstance) {
    await redisInstance.quit();
    redisInstance = null;
  }
}


//note : // Supabase v2 guarantees jti in all access tokens (UUID per issuance).
// If you ever migrate auth providers, verify jti is present before assuming it.