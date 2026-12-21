const cache = require('../utils/cache');
const config = require('../config/appConfig');

/**
 * Cache authenticated GET responses per user + URL.
 * Sets X-Cache: HIT|MISS and Cache-Control headers.
 */
function cacheResponse({ ttlMs = config.cache.defaultTtlMs, scope = 'user' } = {}) {
  return (req, res, next) => {
    if (!config.cache.enabled || req.method !== 'GET') {
      return next();
    }

    const userPart = scope === 'user' && req.user ? `u:${req.user.id}:` : 'global:';
    const key = `${userPart}${req.baseUrl}${req.url}`;

    const cached = cache.get(key);
    if (cached !== undefined) {
      res.setHeader('X-Cache', 'HIT');
      res.setHeader('Cache-Control', `private, max-age=${Math.floor(ttlMs / 1000)}`);
      return res.json(cached);
    }

    res.setHeader('X-Cache', 'MISS');
    const originalJson = res.json.bind(res);
    res.json = (body) => {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        cache.set(key, body, ttlMs);
        res.setHeader('Cache-Control', `private, max-age=${Math.floor(ttlMs / 1000)}`);
      }
      return originalJson(body);
    };

    return next();
  };
}

/**
 * Invalidate cached entries for the authenticated user after a successful mutation.
 */
function invalidateUserCache() {
  return (req, res, next) => {
    res.on('finish', () => {
      if (req.user && res.statusCode >= 200 && res.statusCode < 300) {
        cache.invalidateUser(req.user.id);
      }
    });
    next();
  };
}

module.exports = { cacheResponse, invalidateUserCache };
