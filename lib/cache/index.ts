import "server-only";
import { Redis } from "@upstash/redis";

/**
 * Distributed cache boundary (Upstash Redis).
 *
 * Optional by design: the client is only constructed when both env vars are
 * present. Without them every call is a no-op — `cacheGet` returns null and
 * `cacheSet` does nothing — so dev, preview, and CI run with zero Redis config
 * and simply fall back to the Next.js data cache. Nothing here should ever be
 * able to fail a request, so every operation is wrapped: a Redis outage
 * degrades to a cache miss, never a 500.
 *
 * This sits *in front of* the Next.js `revalidate` tier rather than replacing
 * it. Redis is shared across instances and survives redeploys; Next's data
 * cache is per-instance and cleared on deploy.
 */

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

/**
 * Stable, collision-resistant key fragment for a query + variables pair.
 *
 * Two FNV-1a passes with different offset bases, concatenated to 64 bits. Not
 * cryptographic — it only needs to be deterministic across instances and cheap.
 * 64 bits rather than 32 because a collision here would serve one query's
 * response to a different query, and 32 bits is only ~4B slots (birthday
 * collisions become plausible in the thousands of keys).
 */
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
