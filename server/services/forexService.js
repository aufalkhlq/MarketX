const axios = require('axios');
const redisClient = require('../config/redis');

const YahooFinance = require('yahoo-finance2').default;
const yahooFinance = new YahooFinance();

const CACHE_DURATION = 300; // 5 minutes

class ForexService {
  /**
   * Get forex pairs data
   */
  static async getForexData(pairs = ['XAUUSD', 'EURUSD', 'GBPUSD']) {
    const cacheKey = `forex:data:all:${pairs.join(',')}`;

    try {
      const cached = await redisClient.get(cacheKey);
      if (cached) return JSON.parse(cached);
    } catch (err) { console.log('Cache get error:', err); }

    try {
      const symbolsToFetch = pairs.map(p => p === 'XAUUSD' ? 'GC=F' : `${p}=X`);
      const results = await yahooFinance.quote(symbolsToFetch);

      const data = pairs.map((pair, index) => {
        const res = results.find(r => r.symbol === (pair === 'XAUUSD' ? 'GC=F' : `${pair}=X`));
        if (!res) {
          return { pair, error: 'Not found' };
        }
        return {
          pair,
          bid: res.bid || res.regularMarketPrice,
          ask: res.ask || res.regularMarketPrice,
          price: res.regularMarketPrice,
          change: res.regularMarketChange,
          changePercent: res.regularMarketChangePercent,
          high: res.regularMarketDayHigh,
          timestamp: new Date().toISOString()
        };
      });

      try { await redisClient.setEx(cacheKey, CACHE_DURATION, JSON.stringify(data)); }
      catch (err) { console.log('Cache set error:', err); }

      return data;
    } catch (error) {
      console.error('Error fetching forex data:', error.message);
      throw error;
    }
  }

  /**
   * Get specific forex pair data
   */
  static async getPairData(pair) {
    const results = await ForexService.getForexData([pair]);
    return results[0];
  }

  /**
   * Get historical forex data
   */
  static async getHistoricalData(pair, days = 30) {
    const cacheKey = `forex:history:${pair}:${days}`;

    try {
      const cached = await redisClient.get(cacheKey);
      if (cached) return JSON.parse(cached);
    } catch (err) { console.log('Cache get error:', err); }

    try {
      const symbolToFetch = pair === 'XAUUSD' ? 'GC=F' : `${pair}=X`;
      const period1 = new Date();
      period1.setDate(period1.getDate() - days);
      const period2 = new Date();

      const results = await yahooFinance.historical(symbolToFetch, {
        period1,
        period2,
        interval: '1d'
      });

      const data = results.map(r => ({
        timestamp: r.date.toISOString(),
        open: r.open,
        high: r.high,
        low: r.low,
        close: r.close,
        price: r.close, // Add for compatibility with charting component expectations
        volume: r.volume || 0
      }));

      try { await redisClient.setEx(cacheKey, 3600, JSON.stringify(data)); } // Cache 1 hour
      catch (err) { console.log('Cache set error:', err); }

      return data;
    } catch (error) {
      console.error('Error fetching historical forex data:', error.message);
      // Return empty array instead of throwing to prevent crashing UI
      return [];
    }
  }
}

module.exports = ForexService;
