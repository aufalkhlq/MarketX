const NodeCache = require('node-cache');

// Create a new cache instance. 
// stdTTL is the default time to live in seconds. We'll set a default of 300 (5 mins) 
const cache = new NodeCache({ stdTTL: 300, checkperiod: 60 });

console.log('✅ Connected to In-Memory Node Cache');

// Proxy methods to mimic the old Redis API so we don't have to rewrite the service files
const safeRedisClient = {
  get: async (key) => {
    try {
      const value = cache.get(key);
      return value !== undefined ? value : null;
    } catch (err) {
      console.error('Cache GET error:', err);
      return null;
    }
  },
  set: async (key, value) => {
    try {
      // For standard 'set' without expiration, set TTL to 0 (unlimited)
      cache.set(key, value, 0);
      return true;
    } catch (err) {
      console.error('Cache SET error:', err);
      return null;
    }
  },
  setEx: async (key, ex, value) => {
    try {
      // node-cache takes TTL in seconds, same as redis setEx
      cache.set(key, value, ex);
      return true;
    } catch (err) {
      console.error('Cache SETEX error:', err);
      return null;
    }
  }
};

module.exports = safeRedisClient;
