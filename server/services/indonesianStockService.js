const redisClient = require('../config/redis');

const YahooFinance = require('yahoo-finance2').default;
const yahooFinance = new YahooFinance();

const CACHE_DURATION = 60; // 1 minute
const BATCH_SIZE = 50;     // Yahoo Finance batch limit

// Full IDX stock list — LQ45, IDX80, and major IDX-listed companies
const INDONESIAN_STOCKS = require('./indonesian_stocks.json');

class IndonesianStockService {
  static async getMarketOverview() {
    const cacheKey = 'id-stocks:overview';
    try {
      const cached = await redisClient.get(cacheKey);
      if (cached) return JSON.parse(cached);
    } catch (err) {}

    try {
      const result = await yahooFinance.quote('^JKSE');
      
      // Fetch 30-day history for the chart
      let history = [];
      try {
        const period1 = new Date();
        period1.setDate(period1.getDate() - 30);
        const histData = await yahooFinance.historical('^JKSE', {
          period1, period2: new Date(), interval: '1d'
        });
        history = histData.map(r => ({
          timestamp: r.date.toISOString(),
          price: r.close
        }));
      } catch (histErr) {
        console.warn('Failed to fetch ^JKSE history:', histErr.message);
      }

      const data = {
        index: 'IHSG (Indeks Harga Saham Gabungan)',
        currentValue: result.regularMarketPrice,
        previousClose: result.regularMarketPreviousClose,
        change: result.regularMarketChange,
        changePercent: result.regularMarketChangePercent,
        high52week: result.fiftyTwoWeekHigh,
        low52week: result.fiftyTwoWeekLow,
        volume: result.regularMarketVolume,
        timestamp: new Date().toISOString(),
        history
      };
      try { await redisClient.setEx(cacheKey, CACHE_DURATION, JSON.stringify(data)); } catch (e) {}
      return data;
    } catch (error) {
      console.error('Error fetching market overview:', error.message);
      throw error;
    }
  }

  // Fetch all IDX stocks in batches of 50 to avoid rate limits
  static async getTopStocks(limit = 9999) {
    const symbols = [...new Set(Object.keys(INDONESIAN_STOCKS))].slice(0, limit);
    const cacheKey = `id-stocks:all:${symbols.length}`;
    try {
      const cached = await redisClient.get(cacheKey);
      if (cached) return JSON.parse(cached);
    } catch (err) {}

    try {
      const allResults = [];
      for (let i = 0; i < symbols.length; i += BATCH_SIZE) {
        const batch = symbols.slice(i, i + BATCH_SIZE);
        const querySymbols = batch.map(s => `${s}.JK`);
        try {
          const results = await yahooFinance.quote(querySymbols);
          const list = Array.isArray(results) ? results : [results];
          batch.forEach(symbol => {
            const info = INDONESIAN_STOCKS[symbol];
            const res = list.find(r => r.symbol === `${symbol}.JK`);
            if (!res || !res.regularMarketPrice) return;
            allResults.push({
              symbol, name: info.name, sector: info.sector, board: info.board,
              price: res.regularMarketPrice,
              previousClose: res.regularMarketPreviousClose,
              change: res.regularMarketChange,
              changePercent: res.regularMarketChangePercent,
              volume: res.regularMarketVolume,
              marketCap: res.marketCap,
              pe: res.trailingPE || res.forwardPE,
              pb: res.priceToBook,
              eps: res.epsTrailingTwelveMonths,
              low52week: res.fiftyTwoWeekLow,
              high52week: res.fiftyTwoWeekHigh,
              dividend: res.trailingAnnualDividendYield ? (res.trailingAnnualDividendYield * 100).toFixed(2) : null
            });
          });
        } catch (batchErr) {
          console.warn(`Batch ${i} failed: ${batchErr.message}`);
        }
      }
      try { await redisClient.setEx(cacheKey, CACHE_DURATION, JSON.stringify(allResults)); } catch (e) {}
      return allResults;
    } catch (error) {
      console.error('Error fetching all stocks:', error.message);
      throw error;
    }
  }

  // Works for ANY .JK symbol, not just the list above
  static async getStockDetail(symbol) {
    const cacheKey = `id-stocks:detail:${symbol}`;
    try {
      const cached = await redisClient.get(cacheKey);
      if (cached) return JSON.parse(cached);
    } catch (err) {}

    try {
      const info = INDONESIAN_STOCKS[symbol.toUpperCase()] || { name: symbol, sector: 'Unknown' };
      const res = await yahooFinance.quote(`${symbol.toUpperCase()}.JK`);

      const data = {
        symbol: symbol.toUpperCase(),
        name: res.longName || info.name,
        sector: info.sector,
        board: info.board,
        price: res.regularMarketPrice,
        previousClose: res.regularMarketPreviousClose,
        open: res.regularMarketOpen,
        high: res.regularMarketDayHigh,
        low: res.regularMarketDayLow,
        change: res.regularMarketChange,
        changePercent: res.regularMarketChangePercent,
        volume: res.regularMarketVolume,
        marketCap: res.marketCap,
        pe: res.trailingPE || res.forwardPE,
        forwardPE: res.forwardPE,
        pb: res.priceToBook,
        bookValue: res.bookValue,
        dividend: res.trailingAnnualDividendYield ? (res.trailingAnnualDividendYield * 100).toFixed(2) : null,
        dividendRate: res.dividendRate,
        eps: res.epsTrailingTwelveMonths,
        epsForward: res.epsForward,
        sharesOutstanding: res.sharesOutstanding,
        fiftyTwoWeekHigh: res.fiftyTwoWeekHigh,
        fiftyTwoWeekLow: res.fiftyTwoWeekLow,
        fiftyDayAverage: res.fiftyDayAverage,
        twoHundredDayAverage: res.twoHundredDayAverage,
        timestamp: new Date().toISOString()
      };

      try { await redisClient.setEx(cacheKey, CACHE_DURATION, JSON.stringify(data)); } catch (e) {}
      return data;
    } catch (error) {
      console.error('Error fetching stock detail:', error.message);
      throw error;
    }
  }

  static async searchStocks(query) {
    const upperQuery = query.toUpperCase();
    return Object.entries(INDONESIAN_STOCKS)
      .filter(([symbol, info]) =>
        symbol.includes(upperQuery) || info.name.toUpperCase().includes(upperQuery)
      )
      .map(([symbol, info]) => ({ symbol, name: info.name, sector: info.sector, board: info.board }))
      .slice(0, 20);
  }

  static async getHistoricalData(symbol, days = 30) {
    const cacheKey = `id-stocks:history:${symbol}:${days}`;
    try {
      const cached = await redisClient.get(cacheKey);
      if (cached) return JSON.parse(cached);
    } catch (err) {}

    try {
      const period1 = new Date();
      period1.setDate(period1.getDate() - days);
      const results = await yahooFinance.historical(`${symbol.toUpperCase()}.JK`, {
        period1, period2: new Date(), interval: '1d'
      });

      const data = results.map(r => ({
        timestamp: r.date.toISOString(),
        open: r.open, high: r.high, low: r.low, close: r.close,
        price: r.close,
        volume: r.volume || 0
      }));

      try { await redisClient.setEx(cacheKey, 3600, JSON.stringify(data)); } catch (e) {}
      return data;
    } catch (error) {
      console.error('Error fetching historical stock data:', error.message);
      return [];
    }
  }

  /**
   * Get market movers: top gainers, losers, and most active stocks
   */
  static async getMarketMovers() {
    const cacheKey = 'id-stocks:movers';
    try {
      const cached = await redisClient.get(cacheKey);
      if (cached) return JSON.parse(cached);
    } catch (err) {}

    try {
      const allStocks = await this.getTopStocks();

      // Filter out low-price penny stocks and invalid data
      const validStocks = allStocks.filter(s => 
        s.price >= 100 && 
        s.changePercent != null && 
        s.volume != null
      );

      // Sort and get top gainers
      const gainers = validStocks
        .sort((a, b) => (b.changePercent || 0) - (a.changePercent || 0))
        .slice(0, 10)
        .map((s, idx) => ({
          rank: idx + 1,
          symbol: s.symbol,
          name: s.name,
          sector: s.sector,
          price: s.price,
          change: s.change,
          changePercent: s.changePercent,
          volume: s.volume,
          marketCap: s.marketCap,
          trend: 'up'
        }));

      // Sort and get top losers
      const losers = validStocks
        .sort((a, b) => (a.changePercent || 0) - (b.changePercent || 0))
        .slice(0, 10)
        .map((s, idx) => ({
          rank: idx + 1,
          symbol: s.symbol,
          name: s.name,
          sector: s.sector,
          price: s.price,
          change: s.change,
          changePercent: s.changePercent,
          volume: s.volume,
          marketCap: s.marketCap,
          trend: 'down'
        }));

      // Sort and get most active by volume
      const mostActive = validStocks
        .sort((a, b) => (b.volume || 0) - (a.volume || 0))
        .slice(0, 10)
        .map((s, idx) => ({
          rank: idx + 1,
          symbol: s.symbol,
          name: s.name,
          sector: s.sector,
          price: s.price,
          change: s.change,
          changePercent: s.changePercent,
          volume: s.volume,
          marketCap: s.marketCap,
          trend: s.changePercent >= 0 ? 'up' : 'down'
        }));

      const data = {
        gainers,
        losers,
        mostActive,
        timestamp: new Date().toISOString(),
        count: validStocks.length
      };

      try { await redisClient.setEx(cacheKey, 300, JSON.stringify(data)); } catch (e) {}
      return data;
    } catch (error) {
      console.error('Error fetching market movers:', error.message);
      throw error;
    }
  }
}

module.exports = IndonesianStockService;
