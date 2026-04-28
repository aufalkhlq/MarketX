const express = require('express');
const router = express.Router();
const redisClient = require('../config/redis');

// Get watchlist
router.get('/', async (req, res) => {
  try {
    const userId = req.query.userId || 'default';
    const watchlist = await redisClient.get(`watchlist:${userId}`);
    res.json(watchlist ? JSON.parse(watchlist) : []);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add to watchlist
router.post('/add', async (req, res) => {
  try {
    const { userId = 'default', type, symbol, name } = req.body;
    const watchlistKey = `watchlist:${userId}`;
    
    let watchlist = [];
    try {
      const existing = await redisClient.get(watchlistKey);
      if (existing) {
        watchlist = JSON.parse(existing);
      }
    } catch (err) {
      console.log('Error getting watchlist:', err);
    }

    // Check if already exists
    const exists = watchlist.some(item => item.symbol === symbol && item.type === type);
    if (exists) {
      return res.status(400).json({ error: 'Already in watchlist' });
    }

    watchlist.push({ type, symbol, name, addedAt: new Date().toISOString() });

    try {
      await redisClient.set(watchlistKey, JSON.stringify(watchlist));
    } catch (err) {
      console.log('Error saving watchlist:', err);
    }

    res.json({ success: true, watchlist });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Remove from watchlist
router.post('/remove', async (req, res) => {
  try {
    const { userId = 'default', type, symbol } = req.body;
    const watchlistKey = `watchlist:${userId}`;

    let watchlist = [];
    try {
      const existing = await redisClient.get(watchlistKey);
      if (existing) {
        watchlist = JSON.parse(existing);
      }
    } catch (err) {
      console.log('Error getting watchlist:', err);
    }

    watchlist = watchlist.filter(item => !(item.symbol === symbol && item.type === type));

    try {
      await redisClient.set(watchlistKey, JSON.stringify(watchlist));
    } catch (err) {
      console.log('Error saving watchlist:', err);
    }

    res.json({ success: true, watchlist });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
