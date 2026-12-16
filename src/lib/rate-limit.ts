/**
 * Per-caller rate limiting for `/api/chat`, a public endpoint that spends real
 * money on every call.
 *
 * In production the counter lives in a Workers `ratelimits` binding
 * (`limitRequest`), shared by every isolate and free of storage. Without the
 * binding (plain `next dev`) or if it fails, `rateLimit` keeps a fixed-window
 * counter in module memory, which on Workers means per isolate.
 */

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

// Stop the map from growing without bound in a long-lived isolate.
const MAX_TRACKED_KEYS = 5000;

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  /** Seconds until the window resets. Zero when the request was allowed. */
  retryAfter: number;
}

/**
 * @param key      Identifier to throttle on (usually the client IP).
 * @param limit    Allowed requests per window.
 * @param windowMs Window length in milliseconds.
 */
export function rateLimit(key: string, limit = 10, windowMs = 60_000): RateLimitResult {
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || now >= bucket.resetAt) {
    if (buckets.size >= MAX_TRACKED_KEYS) {
      for (const [existingKey, value] of buckets) {
        if (now >= value.resetAt) buckets.delete(existingKey);
      }
      if (buckets.size >= MAX_TRACKED_KEYS) buckets.clear();
    }
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1, retryAfter: 0 };
  }

  if (bucket.count >= limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfter: Math.ceil((bucket.resetAt - now) / 1000),
    };
  }

  bucket.count += 1;
  return { allowed: true, remaining: limit - bucket.count, retryAfter: 0 };
}

/** Shape of a Workers `ratelimits` binding (`env.CHAT_LIMITER`). */
export interface RateLimiterBinding {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

/**
 * Throttles `key` through the native binding when there is one, and through the
 * in-memory limiter otherwise. `limit` and `windowMs` must match the binding's
 * `simple` config in wrangler.jsonc; here they only drive the fallback and the
 * Retry-After hint (the binding does not report when its window resets).
 */
export async function limitRequest(
  limiter: RateLimiterBinding | null | undefined,
  key: string,
  limit = 10,
  windowMs = 60_000
): Promise<Pick<RateLimitResult, 'allowed' | 'retryAfter'>> {
  if (limiter) {
    try {
      const { success } = await limiter.limit({ key });
      return success ? { allowed: true, retryAfter: 0 } : { allowed: false, retryAfter: Math.ceil(windowMs / 1000) };
    } catch (error) {
      console.warn('Rate limit binding failed, using the in-memory limiter:', error);
    }
  }
  const { allowed, retryAfter } = rateLimit(key, limit, windowMs);
  return { allowed, retryAfter };
}

/** Best-effort client IP from the proxy headers Cloudflare/Vercel set. */
export function clientIp(request: Request): string {
  return (
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-real-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown'
  );
}

/** Exposed for tests. */
export function __resetRateLimiter() {
  buckets.clear();
}
