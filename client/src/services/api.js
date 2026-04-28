import axios from 'axios';
import io from 'socket.io-client';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';
const WS_URL = process.env.REACT_APP_WS_URL || 'http://localhost:5000';

// API calls
export const api = {
  // Crypto
  getCryptoTop: (limit = 50) => axios.get(`${API_URL}/crypto/top?limit=${limit}`),
  getCryptoDetail: (coinId) => axios.get(`${API_URL}/crypto/${coinId}`),
  getCryptoHistory: (coinId, days = 7) => axios.get(`${API_URL}/crypto/${coinId}/history?days=${days}`),
  searchCrypto: (query) => axios.get(`${API_URL}/crypto/search/${query}`),
  getCryptoFearGreed: () => axios.get(`${API_URL}/crypto/fear-greed`),
  getCryptoWhales: (page = 1, limit = 100) => axios.get(`${API_URL}/crypto/whales?page=${page}&limit=${limit}`),
  getCryptoFutures: (coinId, symbol) => axios.get(`${API_URL}/crypto/${coinId}/futures?symbol=${symbol}`),
  getCryptoTrades: (coinId, symbol, limit = 1000) => axios.get(`${API_URL}/crypto/${coinId}/trades?symbol=${symbol}&limit=${limit}`),
  getOrderBookDepth: (coinId, symbol) => axios.get(`${API_URL}/crypto/${coinId}/depth?symbol=${symbol}`),
  getOIHistory: (coinId, symbol) => axios.get(`${API_URL}/crypto/${coinId}/oi-history?symbol=${symbol}`),
  getFundingHistory: (coinId, symbol) => axios.get(`${API_URL}/crypto/${coinId}/funding-history?symbol=${symbol}`),
  getLongShortRatio: (coinId, symbol) => axios.get(`${API_URL}/crypto/${coinId}/ls-ratio?symbol=${symbol}`),

  // Forex
  getForexPairs: (pairs) => axios.get(`${API_URL}/forex/pairs${pairs ? `?pairs=${pairs}` : ''}`),
  getForexPair: (pair) => axios.get(`${API_URL}/forex/${pair}`),
  getForexHistory: (pair, days = 7) => axios.get(`${API_URL}/forex/${pair}/history?days=${days}`),

  // Indonesian Stocks
  getIDMarketOverview: () => axios.get(`${API_URL}/stocks/id/overview`),
  getIDTopStocks: (limit = 10) => axios.get(`${API_URL}/stocks/id/top?limit=${limit}`),
  getIDStockDetail: (symbol) => axios.get(`${API_URL}/stocks/id/${symbol}`),
  searchIDStocks: (query) => axios.get(`${API_URL}/stocks/id/search/${query}`),
  getIDStockHistory: (symbol, days = 30) => axios.get(`${API_URL}/stocks/id/${symbol}/history?days=${days}`),
  getMarketMovers: () => axios.get(`${API_URL}/stocks/id/movers/all`),
  getLiveScanner: () => axios.get(`${API_URL}/scanner/live`),

  // Watchlist
  getWatchlist: (userId) => axios.get(`${API_URL}/watchlist?userId=${userId}`),
  addToWatchlist: (userId, type, symbol, name) => 
    axios.post(`${API_URL}/watchlist/add`, { userId, type, symbol, name }),
  removeFromWatchlist: (userId, type, symbol) =>
    axios.post(`${API_URL}/watchlist/remove`, { userId, type, symbol }),

  // Portfolio
  getPortfolio: (userId) => axios.get(`${API_URL}/portfolio?userId=${userId}`),
  addToPortfolio: (userId, type, symbol, quantity, entryPrice, name) =>
    axios.post(`${API_URL}/portfolio/add`, { userId, type, symbol, quantity, entryPrice, name }),
  removeFromPortfolio: (userId, type, symbol) =>
    axios.post(`${API_URL}/portfolio/remove`, { userId, type, symbol }),
  updatePortfolio: (userId, type, symbol, quantity, entryPrice) =>
    axios.post(`${API_URL}/portfolio/update`, { userId, type, symbol, quantity, entryPrice }),

  // Trading Analysis (Phase 1, 2, 3)
  getTradingAnalysis: (symbol) => axios.get(`${API_URL}/trading/analyze/${symbol}`),
  screenStocks: (criteria) => {
    const params = new URLSearchParams();
    Object.entries(criteria).forEach(([k, v]) => {
      if (v !== '' && v != null) params.append(k, Array.isArray(v) ? JSON.stringify(v) : v);
    });
    return axios.get(`${API_URL}/trading/screen?${params}`);
  },
  getTradingSignals: () => axios.get(`${API_URL}/trading/signals`),
  createWatchlistRule: (symbol, ruleType) => 
    axios.post(`${API_URL}/trading/watchlist-rule`, { symbol, ruleType })
};

// Socket.io
export const socket = io(WS_URL, {
  transports: ['websocket', 'polling']
});

export default { api, socket };
