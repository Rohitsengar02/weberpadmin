import { Redis } from '@upstash/redis';

// A single-instance deployment can run with only PostgreSQL and process memory.
const redisUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
export const redis = redisUrl && redisToken && process.env.CACHE_MODE !== 'memory'
  ? new Redis({ url: redisUrl, token: redisToken, retry: false, signal: () => AbortSignal.timeout(1200) })
  : null;

// Default TTL: 30 minutes = 1800 seconds
export const DEFAULT_CACHE_TTL = 1800;

// ============================================================================
// LEVEL 1: ULTRA-FAST IN-PROCESS RAM CACHE (0ms sub-millisecond latency)
// ============================================================================
type Entry = { data: unknown; expiry: number };
declare global {
  var mayaCache: Map<string, Entry> | undefined;
  var mayaLoads: Map<string, Promise<unknown>> | undefined;
}
const memoryCache = globalThis.mayaCache ??= new Map<string, Entry>();
const loads = globalThis.mayaLoads ??= new Map<string, Promise<unknown>>();

// Share concurrent misses across route bundles. Invalidation detaches older work
// so a query that started before a write cannot repopulate the cache afterwards.
export async function readSnapshot<T>(key: string, load: () => Promise<T>, refresh = false, ttl = 15) {
  if (!refresh) {
    const hit = getMemoryCache<T>(key);
    if (hit !== null) return { data: hit, source: 'memory' };
    const pending = loads.get(key) as Promise<T> | undefined;
    if (pending) return { data: await pending, source: 'shared' };
  }
  const task = load();
  loads.set(key, task);
  try {
    const data = await task;
    if (loads.get(key) === task) setMemoryCache(key, data, ttl);
    return { data, source: 'postgres' };
  } finally {
    if (loads.get(key) === task) loads.delete(key);
  }
}

export function getMemoryCache<T = any>(key: string): T | null {
  const item = memoryCache.get(key);
  if (!item) return null;
  if (Date.now() > item.expiry) {
    memoryCache.delete(key);
    return null;
  }
  return item.data as T;
}

export function setMemoryCache(key: string, data: any, ttlSeconds: number = DEFAULT_CACHE_TTL): void {
  if (!memoryCache.has(key) && memoryCache.size >= 500) {
    const firstKey = memoryCache.keys().next().value;
    if (firstKey) memoryCache.delete(firstKey);
  }
  memoryCache.set(key, { data, expiry: Date.now() + (ttlSeconds * 1000) });
}

export function delMemoryCache(key: string): void {
  loads.delete(key);
  memoryCache.delete(key);
}

export function delMemoryCachePattern(pattern: string): void {
  const regex = new RegExp('^' + pattern.replace(/\*/g, '.*') + '$');
  for (const k of loads.keys()) {
    if (regex.test(k)) loads.delete(k);
  }
  for (const k of memoryCache.keys()) {
    if (regex.test(k)) {
      memoryCache.delete(k);
    }
  }
}

// ============================================================================
// LEVEL 2: MULTI-TIER CACHE (L1 In-Memory RAM + L2 Upstash Redis Cloud)
// ============================================================================

// Avoid holding page requests behind a slow network cache. Keep the original
// expiry policy for values loaded from Redis and skip it briefly after timeouts.
let retryAfter = 0;
export async function getCache<T = any>(key: string): Promise<T | null> {
  const memoryHit = getMemoryCache<T>(key);
  if (memoryHit !== null) return memoryHit;
  if (!redis || Date.now() < retryAfter) return null;

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const deadline = new Promise<null>(resolve => {
      timer = setTimeout(() => {
        retryAfter = Date.now() + 10_000;
        resolve(null);
      }, 180);
    });
    const data = await Promise.race([redis.get<T>(key), deadline]);
    if (data != null) setMemoryCache(key, data, 1);
    return data ?? null;
  } catch {
    retryAfter = Date.now() + 10_000;
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Store item in both L1 RAM and L2 Upstash Redis
 */
export async function setCache(key: string, value: any, ttlSeconds: number = DEFAULT_CACHE_TTL): Promise<void> {
  // 1. Instantly write to L1 RAM Cache
  setMemoryCache(key, value, ttlSeconds);

  // 2. Non-blocking write to L2 Upstash Redis
  redis?.set(key, value, { ex: ttlSeconds }).catch(err => {
    console.warn(`[Redis Cache] SET failed for key: ${key}`, err);
  });
}

/**
 * Delete one or more specific keys from both L1 and L2 caches
 */
export async function delCache(...keys: string[]): Promise<void> {
  try {
    if (!keys || keys.length === 0) return;
    const validKeys = keys.filter(Boolean);
    validKeys.forEach(k => delMemoryCache(k));
    if (validKeys.includes('master:branches')) delMemoryCache('students:list:directory');

    if (redis && validKeys.length > 0) {
      await redis.del(...validKeys);
    }
  } catch (err) {
    console.warn(`[Redis Cache] DEL failed for keys: ${keys.join(', ')}`, err);
  }
}

/**
 * Delete all keys matching a prefix or wildcard pattern from both L1 and L2 caches
 */
export async function delCachePattern(pattern: string): Promise<void> {
  try {
    delMemoryCachePattern(pattern);
    if (/^(students:|master:(apps|courses)|transport:|fee:transactions)/.test(pattern)) {
      delMemoryCache('fee:bundle:master');
      delMemoryCache('dashboard:reports:summary');
      delMemoryCache('students:list:directory');
    }
    if (!redis) return;
    const keys = await redis.keys(pattern);
    if (keys && keys.length > 0) {
      await redis.del(...keys);
    }
  } catch (err) {
    console.warn(`[Redis Cache] DEL pattern failed for: ${pattern}`, err);
  }
}

export const invalidatePattern = delCachePattern;

/**
 * Generic Cache-aside helper:
 * Returns cached data if available; otherwise executes fetcher, caches result for 30m, and returns it.
 */
export async function cachedOrFetch<T>(
  key: string,
  fetcher: () => Promise<T>,
  ttlSeconds: number = DEFAULT_CACHE_TTL
): Promise<T> {
  const cached = await getCache<T>(key);
  if (cached !== null && cached !== undefined) {
    return cached;
  }

  const freshData = await fetcher();
  if (freshData !== null && freshData !== undefined) {
    await setCache(key, freshData, ttlSeconds);
  }
  return freshData;
}
