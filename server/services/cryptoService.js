const axios = require('axios');
const redisClient = require('../config/redis');

const CACHE_DURATION = 300; // 5 minutes

class CryptoService {
  /**
   * Get top cryptocurrencies
   */
  static async getTopCryptos(limit = 50) {
    const GLOBAL_LIMIT = 100;
    const cacheKey = `crypto:top:unified`;
    const staleCacheKey = `crypto:top:unified:stale`;
    
    try {
      // Try to get from active cache
      const cached = await redisClient.get(cacheKey);
      if (cached) {
        const data = JSON.parse(cached);
        return data.slice(0, limit);
      }
    } catch (err) {
      console.log('Cache get error:', err);
    }

    try {
      const response = await axios.get('https://api.coingecko.com/api/v3/coins/markets', {
        params: {
          vs_currency: 'usd',
          order: 'market_cap_desc',
          per_page: GLOBAL_LIMIT,
          page: 1,
          sparkline: true,
          price_change_percentage: '1h,24h,7d'
        }
      });

      const data = response.data.map(coin => ({
        id: coin.id,
        symbol: coin.symbol.toUpperCase(),
        name: coin.name,
        price: coin.current_price,
        marketCap: coin.market_cap,
        volume24h: coin.total_volume,
        priceChange1h: coin.price_change_percentage_1h_in_currency,
        priceChange24h: coin.price_change_percentage_24h,
        priceChange7d: coin.price_change_percentage_7d_in_currency,
        sparkline: coin.sparkline_in_7d?.price || [],
        image: coin.image,
        ath: coin.ath,
        atl: coin.atl,
        circulatingSupply: coin.circulating_supply,
        totalSupply: coin.total_supply,
        maxSupply: coin.max_supply,
        rank: coin.market_cap_rank
      }));

      // Cache the data and set a stale fallback
      try {
        await redisClient.setEx(cacheKey, CACHE_DURATION, JSON.stringify(data));
        // Save stale version without expiration for 429 fallbacks
        await redisClient.set(staleCacheKey, JSON.stringify(data));
      } catch (err) {
        console.log('Cache set error:', err);
      }

      return data.slice(0, limit);
    } catch (error) {
      if (error.response && error.response.status === 429) {
        console.warn('CoinGecko 429 rate limit hit. Attempting to serve stale data.');
        try {
          const stale = await redisClient.get(staleCacheKey);
          if (stale) {
             const data = JSON.parse(stale);
             return data.slice(0, limit);
          }
        } catch(e) {
           console.log('Error reading stale cache:', e);
        }
        console.warn('No stale cache available. Returning empty array to prevent crash.');
        return [];
      }
      console.error('Error fetching crypto data:', error.message);
      return []; // Always return empty array on failure instead of crashing
    }
  }

  /**
   * Get specific cryptocurrency details
   */
  static async getCryptoDetail(coinId) {
    const cacheKey = `crypto:detail:${coinId}`;

    try {
      const cached = await redisClient.get(cacheKey);
      if (cached) {
        return JSON.parse(cached);
      }
    } catch (err) {
      console.log('Cache get error:', err);
    }

    try {
      const response = await axios.get(`https://api.coingecko.com/api/v3/coins/${coinId}`, {
        params: {
          localization: false,
          tickers: false,
          market_data: true,
          community_data: false,
          developer_data: false
        }
      });

      const data = {
        id: response.data.id,
        symbol: response.data.symbol.toUpperCase(),
        name: response.data.name,
        description: response.data.description?.en || '',
        image: response.data.image?.large,
        links: response.data.links,
        hashing_algorithm: response.data.hashing_algorithm,
        genesis_date: response.data.genesis_date,
        price: response.data.market_data?.current_price?.usd,
        marketCap: response.data.market_data?.market_cap?.usd,
        fullyDilutedValuation: response.data.market_data?.fully_diluted_valuation?.usd,
        volume24h: response.data.market_data?.total_volume?.usd,
        high24h: response.data.market_data?.high_24h?.usd,
        low24h: response.data.market_data?.low_24h?.usd,
        priceChange1h: response.data.market_data?.price_change_percentage_1h_in_currency?.usd,
        priceChange24h: response.data.market_data?.price_change_percentage_24h,
        priceChange7d: response.data.market_data?.price_change_percentage_7d,
        ath: response.data.market_data?.ath?.usd,
        atl: response.data.market_data?.atl?.usd,
        totalSupply: response.data.market_data?.total_supply,
        maxSupply: response.data.market_data?.max_supply,
        circulatingSupply: response.data.market_data?.circulating_supply
      };

      try {
        await redisClient.setEx(cacheKey, CACHE_DURATION, JSON.stringify(data));
      } catch (err) {
        console.log('Cache set error:', err);
      }

      return data;
    } catch (error) {
      if (error.response && error.response.status === 429) {
         console.warn(`CoinGecko 429 rate limit hit for detail ${coinId}.`);
      } else {
         console.error('Error fetching crypto detail:', error.message);
      }
      return { id: coinId, name: coinId, symbol: coinId, price: 0, marketCap: 0, volume24h: 0, description: 'Data unavailable due to API limits.' };
    }
  }

  /**
   * Search cryptocurrencies
   */
  static async searchCrypto(query) {
    try {
      const response = await axios.get('https://api.coingecko.com/api/v3/search', {
        params: { query }
      });

      return response.data.coins.slice(0, 10).map(coin => ({
        id: coin.id,
        name: coin.name,
        symbol: coin.symbol.toUpperCase(),
        image: coin.large
      }));
    } catch (error) {
      if (error.response && error.response.status === 429) {
         console.warn(`CoinGecko 429 rate limit hit for search.`);
      } else {
         console.error('Error searching crypto:', error.message);
      }
      return [];
    }
  }
  /**
   * Get historical market data (OHLCV/prices)
   */
  static async getCryptoHistory(coinId, days = 7) {
    const cacheKey = `crypto:history:${coinId}:${days}`;
    
    try {
      const cached = await redisClient.get(cacheKey);
      if (cached) return JSON.parse(cached);
    } catch (err) {
      console.log('Cache get error:', err);
    }

    try {
      const response = await axios.get(`https://api.coingecko.com/api/v3/coins/${coinId}/market_chart`, {
        params: {
          vs_currency: 'usd',
          days: days
        }
      });

      // Format data for recharts
      // response.data.prices is array of [timestamp, price]
      const data = response.data.prices.map(([timestamp, price]) => ({
        timestamp,
        price
      }));

      try {
        await redisClient.setEx(cacheKey, CACHE_DURATION, JSON.stringify(data));
      } catch (err) {
        console.log('Cache set error:', err);
      }

      return data;
    } catch (error) {
      if (error.response && error.response.status === 429) {
         console.warn(`CoinGecko 429 rate limit hit for history ${coinId}.`);
      } else {
         console.error('Error fetching crypto history:', error.message);
      }
      return [];
    }
  }

  /**
   * Get Binance Futures data (Open Interest, Funding Rate, Mark Price)
   */
  static async getCryptoFutures(symbol) {
    if (!symbol) return null;
    const ticker = `${symbol.toUpperCase()}USDT`;
    const cacheKey = `crypto:futures:${ticker}`;

    try {
      const cached = await redisClient.get(cacheKey);
      if (cached) return JSON.parse(cached);
    } catch (err) {
      console.log('Cache get error:', err);
    }

    try {
      // Fetch Premium Index (Funding Rate, Mark Price, Index Price)
      const premiumRes = await axios.get(`https://fapi.binance.com/fapi/v1/premiumIndex`, {
        params: { symbol: ticker },
        timeout: 5000
      });
      
      // Fetch Open Interest
      const oiRes = await axios.get(`https://fapi.binance.com/fapi/v1/openInterest`, {
        params: { symbol: ticker },
        timeout: 5000
      });

      const data = {
        symbol: ticker,
        markPrice: parseFloat(premiumRes.data.markPrice),
        indexPrice: parseFloat(premiumRes.data.indexPrice),
        fundingRate: parseFloat(premiumRes.data.lastFundingRate),
        nextFundingTime: premiumRes.data.nextFundingTime,
        openInterest: parseFloat(oiRes.data.openInterest)
      };

      try {
        await redisClient.setEx(cacheKey, 60, JSON.stringify(data)); // Cache for 60 seconds
      } catch (err) {
        console.log('Cache set error:', err);
      }

      return data;
    } catch (error) {
      // If the coin doesn't have a USDT perpetual contract, Binance returns 400 or 404
      if (error.response && error.response.status === 400) {
        console.log(`No Binance Futures contract found for ${ticker}`);
      } else {
        console.error(`Error fetching Binance Futures for ${ticker}:`, error.message);
      }
      return null;
    }
  }

  /**
   * Get Binance Futures Aggregated Trades (Exchange Whales)
   */
  static async getCryptoTrades(symbol, limit = 1000) {
    if (!symbol) return [];
    const ticker = `${symbol.toUpperCase()}USDT`;

    try {
      const response = await axios.get(`https://fapi.binance.com/fapi/v1/aggTrades`, {
        params: { symbol: ticker, limit: limit },
        timeout: 5000
      });
      
      const trades = response.data.map(t => {
        const price = parseFloat(t.p);
        const qty = parseFloat(t.q);
        const isBuyerMaker = t.m;
        const isBuy = !isBuyerMaker; // If buyer is taker, it's a market BUY
        const usdValue = price * qty;
        
        return {
          id: t.a,
          price,
          qty,
          usdValue,
          isBuy,
          timestamp: t.T
        };
      });

      // We don't cache this as it's real-time order flow
      return trades;
    } catch (error) {
      if (error.response && error.response.status === 400) {
        console.log(`No trades found for ${ticker}`);
      } else {
        console.error(`Error fetching trades for ${ticker}:`, error.message);
      }
      return [];
    }
  }

  /**
   * Get Order Book Depth from Binance Spot
   */
  static async getOrderBookDepth(symbol) {
    if (!symbol) return null;
    const ticker = `${symbol.toUpperCase()}USDT`;
    try {
      const response = await axios.get('https://api.binance.com/api/v3/depth', {
        params: { symbol: ticker, limit: 20 },
        timeout: 5000
      });
      
      // Aggregate bid/ask volumes within 0.5% of mid price
      const bids = response.data.bids.map(([price, qty]) => ({ price: parseFloat(price), qty: parseFloat(qty) }));
      const asks = response.data.asks.map(([price, qty]) => ({ price: parseFloat(price), qty: parseFloat(qty) }));
      
      const totalBidVol = bids.reduce((s, b) => s + b.qty * b.price, 0);
      const totalAskVol = asks.reduce((s, a) => s + a.qty * a.price, 0);
      const totalVol = totalBidVol + totalAskVol;
      
      return {
        bids: bids.slice(0, 12),
        asks: asks.slice(0, 12),
        bidPct: totalVol > 0 ? (totalBidVol / totalVol) * 100 : 50,
        askPct: totalVol > 0 ? (totalAskVol / totalVol) * 100 : 50,
        totalBidUSD: totalBidVol,
        totalAskUSD: totalAskVol
      };
    } catch (error) {
      if (error.response?.status !== 400) {
        console.error(`Error fetching depth for ${ticker}:`, error.message);
      }
      return null;
    }
  }

  /**
   * Get Open Interest History from Binance Futures (last 24h, 1h intervals)
   */
  static async getOIHistory(symbol) {
    if (!symbol) return [];
    const ticker = `${symbol.toUpperCase()}USDT`;
    try {
      const response = await axios.get('https://fapi.binance.com/fapi/v1/openInterestHist', {
        params: { symbol: ticker, period: '1h', limit: 24 },
        timeout: 5000
      });
      return response.data.map(d => ({
        timestamp: d.timestamp,
        oi: parseFloat(d.sumOpenInterest),
        oiUSD: parseFloat(d.sumOpenInterestValue)
      }));
    } catch (error) {
      if (error.response?.status !== 400) {
        console.error(`Error fetching OI history for ${ticker}:`, error.message);
      }
      return [];
    }
  }

  /**
   * Get Funding Rate History from Binance Futures (last 20 periods)
   */
  static async getFundingHistory(symbol) {
    if (!symbol) return [];
    const ticker = `${symbol.toUpperCase()}USDT`;
    try {
      const response = await axios.get('https://fapi.binance.com/fapi/v1/fundingRate', {
        params: { symbol: ticker, limit: 20 },
        timeout: 5000
      });
      return response.data.map(d => ({
        timestamp: d.fundingTime,
        rate: parseFloat(d.fundingRate)
      }));
    } catch (error) {
      if (error.response?.status !== 400) {
        console.error(`Error fetching funding history for ${ticker}:`, error.message);
      }
      return [];
    }
  }

  /**
   * Get Long/Short Account Ratio from Binance Futures
   */
  static async getLongShortRatio(symbol) {
    if (!symbol) return null;
    const ticker = `${symbol.toUpperCase()}USDT`;
    try {
      const [globalRes, topRes] = await Promise.allSettled([
        axios.get('https://fapi.binance.com/futures/data/globalLongShortAccountRatio', {
          params: { symbol: ticker, period: '1h', limit: 12 },
          timeout: 5000
        }),
        axios.get('https://fapi.binance.com/futures/data/topLongShortAccountRatio', {
          params: { symbol: ticker, period: '1h', limit: 1 },
          timeout: 5000
        })
      ]);

      const history = globalRes.status === 'fulfilled'
        ? globalRes.value.data.map(d => ({
            timestamp: d.timestamp,
            longPct: parseFloat(d.longAccount) * 100,
            shortPct: parseFloat(d.shortAccount) * 100,
            ratio: parseFloat(d.longShortRatio)
          }))
        : [];

      const topTraders = topRes.status === 'fulfilled' && topRes.value.data[0]
        ? {
            longPct: parseFloat(topRes.value.data[0].longAccount) * 100,
            shortPct: parseFloat(topRes.value.data[0].shortAccount) * 100
          }
        : null;

      return { history, topTraders, current: history[history.length - 1] || null };
    } catch (error) {
      if (error.response?.status !== 400) {
        console.error(`Error fetching L/S ratio for ${ticker}:`, error.message);
      }
      return null;
    }
  }
}

module.exports = CryptoService;
