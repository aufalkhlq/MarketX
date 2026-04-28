const express = require('express');
const router = express.Router();
const ScannerService = require('../services/scannerService');

// GET /api/scanner/live
router.get('/live', (req, res) => {
  try {
    const setups = ScannerService.getLiveSetups();
    res.json({ success: true, count: setups.length, data: setups });
  } catch (error) {
    console.error('Error fetching live setups:', error.message);
    res.status(500).json({ success: false, message: 'Server error fetching live setups' });
  }
});

module.exports = router;
