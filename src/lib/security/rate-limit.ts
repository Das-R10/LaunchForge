interface Bucket {
  timestamps: number[];
}

export class RateLimitError extends Error {
  status = 429;
  retryAfterSec: number;
  constructor(retryAfterSec: number) {
    super(`Too many requests. Please retry in ${retryAfterSec} seconds.`);
    this.retryAfterSec = retryAfterSec;
  }
}

const buckets = new Map<string, Bucket>();

export function checkRateLimit(
  key: string,
  limit = 40,
  windowMs = 60_000
): { allowed: boolean; remaining: number; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - windowMs;
  const bucket = buckets.get(key) || { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);

  if (bucket.timestamps.length >= limit) {
    const oldest = bucket.timestamps[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    buckets.set(key, bucket);
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  bucket.timestamps.push(now);
  buckets.set(key, bucket);
  return {
    allowed: true,
    remaining: Math.max(0, limit - bucket.timestamps.length),
    retryAfterSec: 0,
  };
}

export function enforceRateLimit(key: string, limit = 40, windowMs = 60_000) {
  const result = checkRateLimit(key, limit, windowMs);
  if (!result.allowed) {
    throw new RateLimitError(result.retryAfterSec);
  }
}
