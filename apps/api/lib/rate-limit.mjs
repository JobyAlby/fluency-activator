export function createRateLimiter({ windowMs = 60_000, max = 60, maxKeys = 10_000, nowFn = Date.now } = {}) {
  const buckets = new Map();

  function pruneExpired(now) {
    if (buckets.size < maxKeys) return;
    for (const [key, entry] of buckets.entries()) {
      if (entry.resetAt <= now) {
        buckets.delete(key);
      }
      if (buckets.size < maxKeys * 0.8) break;
    }
    if (buckets.size >= maxKeys) {
      const oldestKey = buckets.keys().next().value;
      if (oldestKey !== undefined) buckets.delete(oldestKey);
    }
  }

  return {
    check(rawKey) {
      const key = String(rawKey || "anonymous");
      const now = nowFn();
      const existing = buckets.get(key);

      if (!existing || existing.resetAt <= now) {
        pruneExpired(now);
        const resetAt = now + windowMs;
        buckets.set(key, { count: 1, resetAt });
        return { allowed: true, remaining: Math.max(0, max - 1), retryAfterSeconds: 0 };
      }

      if (existing.count >= max) {
        const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
        return { allowed: false, remaining: 0, retryAfterSeconds };
      }

      existing.count += 1;
      return { allowed: true, remaining: Math.max(0, max - existing.count), retryAfterSeconds: 0 };
    },
  };
}

export function getClientIp(request) {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  return realIp || "local";
}

export function enforceRateLimit(limiter, key) {
  const result = limiter.check(key);
  if (result.allowed) return null;

  return Response.json(
    {
      error: {
        code: "RATE_LIMITED",
        message: "Too many requests. Wait a moment and try again.",
      },
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(result.retryAfterSeconds),
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}
