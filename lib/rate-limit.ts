import { Redis } from '@upstash/redis';
import { Ratelimit } from '@upstash/ratelimit';

const redis = process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
  ? new Redis({ url: process.env.UPSTASH_REDIS_REST_URL, token: process.env.UPSTASH_REDIS_REST_TOKEN }) : null;
const limiters = new Map<string, Ratelimit>();
const memory = new Map<string, { count: number; reset: number }>();

/** Distributed limiter when Upstash is configured; bounded in-process fallback for local development. */
export async function allowRequest(key: string, limit = 8, windowSeconds = 60): Promise<boolean> {
  if (redis) {
    let limiter = limiters.get(`${limit}:${windowSeconds}`);
    if (!limiter) {
      limiter = new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(limit, `${windowSeconds} s`), prefix: 'hadaf:rl' });
      limiters.set(`${limit}:${windowSeconds}`, limiter);
    }
    const result = await limiter.limit(key);
    return result.success;
  }
  const now = Date.now();
  const current = memory.get(key);
  if (!current || current.reset <= now) {
    memory.set(key, { count: 1, reset: now + windowSeconds * 1000 });
    return true;
  }
  if (current.count >= limit) return false;
  current.count += 1;
  if (memory.size > 5000) for (const [k, v] of memory) if (v.reset <= now) memory.delete(k);
  return true;
}
