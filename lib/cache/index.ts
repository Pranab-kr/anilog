import "server-only";
import { Redis } from "@upstash/redis";

/** Distributed cache boundary (Upstash Redis). */

const url = process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN;

const redis = url && token ? new Redis({ url, token }) : null;

/** True when Upstash is configured — lets callers skip building cache keys. */
export const isCacheEnabled = redis !== null;

/** Read a cached value. Returns null on miss, misconfiguration, or any error. */
export async function cacheGet<T>(key: string): Promise<T | null> {
  if (!redis) return null;
  try {
    // Upstash deserializes JSON automatically on the way out.
    return (await redis.get<T>(key)) ?? null;
  } catch (error) {
    console.error(`[cache] get failed for ${key}:`, error);
    return null;
  }
}

/** Write a value with a TTL. Silently no-ops when unconfigured or on error. */
export async function cacheSet<T>(
  key: string,
  value: T,
  ttlSeconds: number,
): Promise<void> {
  if (!redis) return;
  try {
    await redis.set(key, value, { ex: ttlSeconds });
  } catch (error) {
    console.error(`[cache] set failed for ${key}:`, error);
  }
}

/** Stable, collision-resistant key fragment for a query + variables pair. */
export function hashKey(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = Math.imul(h2 ^ c, 0x85ebca6b);
  }
  // >>> 0 coerces to unsigned before hex conversion.
  const hex = (n: number) => (n >>> 0).toString(16).padStart(8, "0");
  return hex(h1) + hex(h2);
}
