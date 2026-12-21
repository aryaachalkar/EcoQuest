// ═══════════════════════════════════════════════════════════════
//  Lightweight Security Headers & Rate Limiter Middleware
//  (Zero extra dependencies; suitable for single-instance deployment)
// ═══════════════════════════════════════════════════════════════

const ApiError = require('../utils/ApiError');

function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-XSS-Protection', '0');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
}

function createRateLimiter({ windowMs = 15 * 60 * 1000, max = 30, message } = {}) {
  const hits = new Map();

  // Periodically prune expired entries so memory does not grow unbounded.
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits.entries()) {
      if (entry.resetAt <= now) {
        hits.delete(key);
      }
    }
  }, windowMs);
  if (typeof timer.unref === 'function') {
    timer.unref();
  }

  return (req, res, next) => {
    // Allow test suite to bypass rate limiting when explicitly in test mode.
    if (process.env.NODE_ENV === 'test') {
      return next();
    }

    const key = req.ip || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();
    let entry = hits.get(key);

    if (!entry || entry.resetAt <= now) {
      entry = { count: 1, resetAt: now + windowMs };
      hits.set(key, entry);
    } else {
      entry.count += 1;
    }

    if (entry.count > max) {
      const retryAfterSec = Math.ceil((entry.resetAt - now) / 1000);
      res.setHeader('Retry-After', String(retryAfterSec));
      return next(
        new ApiError(
          429,
          message || 'Too many requests. Please try again later.'
        )
      );
    }

    next();
  };
}

module.exports = { securityHeaders, createRateLimiter };
