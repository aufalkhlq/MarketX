const express = require('express');
const router = express.Router();
const IndonesianStockService = require('../services/indonesianStockService');

// Get market overview
router.get('/overview', async (req, res) => {
  try {
    const data = await IndonesianStockService.getMarketOverview();
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get market movers (gainers, losers, most active)
router.get('/movers/all', async (req, res) => {
  try {
    const data = await IndonesianStockService.getMarketMovers();
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get top stocks
router.get('/top', async (req, res) => {
  try {
    const limit = req.query.limit || 10;
    const data = await IndonesianStockService.getTopStocks(limit);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get specific stock
router.get('/:symbol', async (req, res) => {
  try {
    const data = await IndonesianStockService.getStockDetail(req.params.symbol);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Search stocks
router.get('/search/:query', async (req, res) => {
  try {
    const data = await IndonesianStockService.searchStocks(req.params.query);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get historical data
router.get('/:symbol/history', async (req, res) => {
  try {
    const days = req.query.days || 30;
    const data = await IndonesianStockService.getHistoricalData(req.params.symbol, days);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
