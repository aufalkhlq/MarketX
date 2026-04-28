const express = require('express');
const router = express.Router();
const axios = require('axios');
const CryptoService = require('../services/cryptoService');

// Get top cryptocurrencies
router.get('/top', async (req, res) => {
  try {
    const limit = req.query.limit || 50;
    const data = await CryptoService.getTopCryptos(limit);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Global market data (proxy to avoid CORS)
router.get('/global', async (req, res) => {
  try {
    const response = await axios.get('https://api.coingecko.com/api/v3/global');
    res.json(response.data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Fear & Greed Index (proxy)
router.get('/fear-greed', async (req, res) => {
  try {
    const response = await axios.get('https://api.alternative.me/fng/');
    res.json(response.data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


// Get cryptocurrency historical whales
router.get('/whales', async (req, res) => {
  try {
    const fs = require('fs');
    const path = require('path');
    const file = path.join(__dirname, '../data/whales_history.json');
    
    let history = [];
    if (fs.existsSync(file)) {
      history = JSON.parse(fs.readFileSync(file, 'utf8'));
    }
    
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 100;
    const startIndex = (page - 1) * limit;
    const endIndex = page * limit;
    
    const paginatedHistory = history.slice(startIndex, endIndex);
    
    res.json({
      data: paginatedHistory,
      total: history.length,
      page,
      limit,
      totalPages: Math.ceil(history.length / limit)
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get cryptocurrency detail
router.get('/:coinId', async (req, res) => {
  try {
    const data = await CryptoService.getCryptoDetail(req.params.coinId);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get cryptocurrency history
router.get('/:coinId/history', async (req, res) => {
  try {
    const days = req.query.days || 7;
    const data = await CryptoService.getCryptoHistory(req.params.coinId, days);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get cryptocurrency Binance Futures data
router.get('/:coinId/futures', async (req, res) => {
  try {
    const symbol = req.query.symbol;
    if (!symbol) return res.status(400).json({ error: 'Symbol query parameter is required' });
    
    const data = await CryptoService.getCryptoFutures(symbol);
    if (!data) return res.status(404).json({ error: 'Futures data not found for this symbol' });
    
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get cryptocurrency Binance Aggregated Trades
router.get('/:coinId/trades', async (req, res) => {
  try {
    const symbol = req.query.symbol;
    const limit = parseInt(req.query.limit) || 1000;
    if (!symbol) return res.status(400).json({ error: 'Symbol query parameter is required' });
    
    const trades = await CryptoService.getCryptoTrades(symbol, limit);
    res.json(trades);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Order Book Depth
router.get('/:coinId/depth', async (req, res) => {
  try {
    const { symbol } = req.query;
    if (!symbol) return res.status(400).json({ error: 'Symbol required' });
    const data = await CryptoService.getOrderBookDepth(symbol);
    if (!data) return res.status(404).json({ error: 'Depth not available' });
    res.json(data);
  } catch (error) { res.status(500).json({ error: error.message }); }
});

// Open Interest History
router.get('/:coinId/oi-history', async (req, res) => {
  try {
    const { symbol } = req.query;
    if (!symbol) return res.status(400).json({ error: 'Symbol required' });
    const data = await CryptoService.getOIHistory(symbol);
    res.json(data);
  } catch (error) { res.status(500).json({ error: error.message }); }
});

// Funding Rate History
router.get('/:coinId/funding-history', async (req, res) => {
  try {
    const { symbol } = req.query;
    if (!symbol) return res.status(400).json({ error: 'Symbol required' });
    const data = await CryptoService.getFundingHistory(symbol);
    res.json(data);
  } catch (error) { res.status(500).json({ error: error.message }); }
});

// Long/Short Ratio
router.get('/:coinId/ls-ratio', async (req, res) => {
  try {
    const { symbol } = req.query;
    if (!symbol) return res.status(400).json({ error: 'Symbol required' });
    const data = await CryptoService.getLongShortRatio(symbol);
    if (!data) return res.status(404).json({ error: 'L/S ratio not available' });
    res.json(data);
  } catch (error) { res.status(500).json({ error: error.message }); }
});

// Search cryptocurrencies
router.get('/search/:query', async (req, res) => {
  try {
    const data = await CryptoService.searchCrypto(req.params.query);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
