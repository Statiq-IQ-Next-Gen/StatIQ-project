type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

/** Per-process limiter for authenticated, metered AI routes. */
export function consumeRateLimit(key: string, limit = 10, windowMs = 60_000, now = Date.now()): { allowed: boolean; retryAfterSeconds: number } {
  if (!key || !Number.isInteger(limit) || limit < 1 || !Number.isInteger(windowMs) || windowMs < 1) {
    throw new RangeError("A key, positive limit, and positive window are required");
  }
  let bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + windowMs };
    buckets.set(key, bucket);
  }
  if (buckets.size > 10_000) {
    for (const [bucketKey, value] of buckets) if (value.resetAt <= now) buckets.delete(bucketKey);
  }
  if (bucket.count >= limit) {
    return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)) };
  }
  bucket.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}
