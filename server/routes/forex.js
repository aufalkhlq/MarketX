const express = require('express');
const router = express.Router();
const ForexService = require('../services/forexService');

// Get all forex pairs
router.get('/pairs', async (req, res) => {
  try {
    const pairs = req.query.pairs ? req.query.pairs.split(',') : ['XAUUSD', 'EURUSD', 'GBPUSD'];
    const data = await ForexService.getForexData(pairs);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get specific forex pair
router.get('/:pair', async (req, res) => {
  try {
    const data = await ForexService.getPairData(req.params.pair);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get historical data for a pair
router.get('/:pair/history', async (req, res) => {
  try {
    const days = req.query.days || 7;
    const data = await ForexService.getHistoricalData(req.params.pair, days);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
