// Bounded in-memory TTL cache with per-namespace/user invalidation.
// Designed with a clean get/set/del/invalidatePrefix API so it can be swapped
// for Redis in multi-node deployments without changing controllers or routes.

const config = require('../config/appConfig');

class MemoryCache {
  constructor({ maxEntries = 500, defaultTtlMs = 30000 } = {}) {
    this.maxEntries = maxEntries;
    this.defaultTtlMs = defaultTtlMs;
    this.store = new Map();
    this.stats = { hits: 0, misses: 0, sets: 0, invalidations: 0 };
  }

  get(key) {
    const entry = this.store.get(key);
    if (!entry) {
      this.stats.misses += 1;
      return undefined;
    }
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      this.stats.misses += 1;
      return undefined;
    }
    // Refresh recency (simple LRU via Map insertion order)
    this.store.delete(key);
    this.store.set(key, entry);
    this.stats.hits += 1;
    return entry.value;
  }

  set(key, value, ttlMs = this.defaultTtlMs) {
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) this.store.delete(oldestKey);
    }
    this.store.set(key, {
      value,
      expiresAt: Date.now() + ttlMs,
    });
    this.stats.sets += 1;
  }

  del(key) {
    if (this.store.delete(key)) this.stats.invalidations += 1;
  }

  invalidatePrefix(prefix) {
    let count = 0;
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) {
        this.store.delete(key);
        count += 1;
      }
    }
    this.stats.invalidations += count;
    return count;
  }

  invalidateUser(userId) {
    if (userId === undefined || userId === null) return 0;
    return this.invalidatePrefix(`u:${userId}:`);
  }

  clear() {
    this.store.clear();
  }

  getStats() {
    return {
      ...this.stats,
      size: this.store.size,
      maxEntries: this.maxEntries,
    };
  }
}

const cache = new MemoryCache({
  maxEntries: config.cache.maxEntries,
  defaultTtlMs: config.cache.defaultTtlMs,
});

module.exports = cache;
module.exports.MemoryCache = MemoryCache;
