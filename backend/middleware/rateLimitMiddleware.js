/**
 * Simple in-memory per-user sliding-window rate limiter for AI endpoints.
 * Prevents accidental spam and protects Gemini API quota.
 */
const buckets = new Map();

export function createUserRateLimiter({ windowMs = 60_000, maxRequests = 20 } = {}) {
  return (req, res, next) => {
    const key = req.user?.id || req.ip || 'anon';
    const now = Date.now();
    const history = (buckets.get(key) || []).filter((ts) => now - ts < windowMs);

    if (history.length >= maxRequests) {
      const retryAfterSec = Math.ceil((windowMs - (now - history[0])) / 1000);
      res.set('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        success: false,
        code: 'RATE_LIMITED',
        message: `Too many AI requests. Please wait ${retryAfterSec}s before trying again.`
      });
    }

    history.push(now);
    buckets.set(key, history);
    return next();
  };
}

// Periodically clean stale keys so memory stays bounded
setInterval(() => {
  const now = Date.now();
  for (const [key, list] of buckets.entries()) {
    const fresh = list.filter((ts) => now - ts < 120_000);
    if (fresh.length === 0) buckets.delete(key);
    else buckets.set(key, fresh);
  }
}, 120_000).unref?.();
