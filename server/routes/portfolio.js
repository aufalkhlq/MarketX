const express = require('express');
const router = express.Router();
const redisClient = require('../config/redis');

// Get portfolio
router.get('/', async (req, res) => {
  try {
    const userId = req.query.userId || 'default';
    const portfolio = await redisClient.get(`portfolio:${userId}`);
    res.json(portfolio ? JSON.parse(portfolio) : []);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add to portfolio
router.post('/add', async (req, res) => {
  try {
    const { userId = 'default', type, symbol, quantity, entryPrice, name } = req.body;
    const portfolioKey = `portfolio:${userId}`;

    let portfolio = [];
    try {
      const existing = await redisClient.get(portfolioKey);
      if (existing) {
        portfolio = JSON.parse(existing);
      }
    } catch (err) {
      console.log('Error getting portfolio:', err);
    }

    const existingIndex = portfolio.findIndex(item => item.symbol === symbol && item.type === type);
    
    const entry = {
      type,
      symbol,
      name,
      quantity: parseFloat(quantity),
      entryPrice: parseFloat(entryPrice),
      totalCost: parseFloat(quantity) * parseFloat(entryPrice),
      addedAt: new Date().toISOString()
    };

    if (existingIndex >= 0) {
      // Update existing entry
      portfolio[existingIndex].quantity += entry.quantity;
      portfolio[existingIndex].totalCost += entry.totalCost;
    } else {
      portfolio.push(entry);
    }

    try {
      await redisClient.set(portfolioKey, JSON.stringify(portfolio));
    } catch (err) {
      console.log('Error saving portfolio:', err);
    }

    res.json({ success: true, portfolio });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Remove from portfolio
router.post('/remove', async (req, res) => {
  try {
    const { userId = 'default', type, symbol } = req.body;
    const portfolioKey = `portfolio:${userId}`;

    let portfolio = [];
    try {
      const existing = await redisClient.get(portfolioKey);
      if (existing) {
        portfolio = JSON.parse(existing);
      }
    } catch (err) {
      console.log('Error getting portfolio:', err);
    }

    portfolio = portfolio.filter(item => !(item.symbol === symbol && item.type === type));

    try {
      await redisClient.set(portfolioKey, JSON.stringify(portfolio));
    } catch (err) {
      console.log('Error saving portfolio:', err);
    }

    res.json({ success: true, portfolio });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update portfolio entry
router.post('/update', async (req, res) => {
  try {
    const { userId = 'default', type, symbol, quantity, entryPrice } = req.body;
    const portfolioKey = `portfolio:${userId}`;

    let portfolio = [];
    try {
      const existing = await redisClient.get(portfolioKey);
      if (existing) {
        portfolio = JSON.parse(existing);
      }
    } catch (err) {
      console.log('Error getting portfolio:', err);
    }

    const existingIndex = portfolio.findIndex(item => item.symbol === symbol && item.type === type);
    
    if (existingIndex >= 0) {
      portfolio[existingIndex].quantity = parseFloat(quantity);
      portfolio[existingIndex].entryPrice = parseFloat(entryPrice);
      portfolio[existingIndex].totalCost = parseFloat(quantity) * parseFloat(entryPrice);
    }

    try {
      await redisClient.set(portfolioKey, JSON.stringify(portfolio));
    } catch (err) {
      console.log('Error saving portfolio:', err);
    }

    res.json({ success: true, portfolio });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
