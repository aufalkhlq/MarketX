const express = require('express');
const router = express.Router();
const IndonesianStockService = require('../services/indonesianStockService');
const TechnicalAnalysisService = require('../services/technicalAnalysisService');
const PatternDetectionService = require('../services/patternDetectionService');
const RiskManagementService = require('../services/riskManagementService');
const redisClient = require('../config/redis');

// Helper: rolling TA chart data per date
function buildChartData(history) {
  const closes = history.map(d => d.price || d.close);
  const volumes = history.map(d => d.volume || 0);
  const k20 = 2 / (20 + 1), k50 = 2 / (50 + 1);

  return history.map((d, i) => {
    const slice = closes.slice(0, i + 1);

    // RSI 14
    let rsi = null;
    if (slice.length >= 15) {
      let gains = 0, losses = 0;
      for (let j = slice.length - 14; j < slice.length; j++) {
        const diff = slice[j] - slice[j - 1];
        if (diff > 0) gains += diff; else losses -= diff;
      }
      const avgG = gains / 14, avgL = losses / 14;
      rsi = avgL === 0 ? 100 : parseFloat((100 - 100 / (1 + avgG / avgL)).toFixed(2));
    }

    // EMA MA20
    let ma20 = null;
    if (slice.length >= 20) {
      let ema = slice.slice(0, 20).reduce((a, b) => a + b, 0) / 20;
      for (let j = 20; j < slice.length; j++) ema = slice[j] * k20 + ema * (1 - k20);
      ma20 = parseFloat(ema.toFixed(0));
    }

    // EMA MA50
    let ma50 = null;
    if (slice.length >= 50) {
      let ema = slice.slice(0, 50).reduce((a, b) => a + b, 0) / 50;
      for (let j = 50; j < slice.length; j++) ema = slice[j] * k50 + ema * (1 - k50);
      ma50 = parseFloat(ema.toFixed(0));
    }

    return {
      date: new Date(d.timestamp || d.date).toLocaleDateString('id-ID', { month: 'short', day: 'numeric' }),
      price: Math.round(d.price || d.close),
      volume: d.volume || 0,
      rsi,
      ma20,
      ma50,
    };
  });
}

/**
 * GET /api/trading/analyze/:symbol
 */
router.get('/analyze/:symbol', async (req, res) => {
  try {
    let historyResponse = await IndonesianStockService.getHistoricalData(req.params.symbol, 200);

    if (!historyResponse || historyResponse.length < 30) {
      return res.status(404).json({ error: 'Insufficient historical data for this symbol' });
    }

    const prices = historyResponse.map(d => d.price || d.close);
    const volumes = historyResponse.map(d => d.volume);

    let currentData;
    try {
      currentData = await IndonesianStockService.getStockDetail(req.params.symbol);
    } catch (err) {
      currentData = {
        symbol: req.params.symbol,
        name: req.params.symbol,
        price: prices[prices.length - 1],
        change: prices[prices.length - 1] - prices[prices.length - 2],
        changePercent: ((prices[prices.length - 1] - prices[prices.length - 2]) / prices[prices.length - 2]) * 100,
        sector: 'Unknown'
      };
    }

    const rsi = TechnicalAnalysisService.calculateRSI(prices, 14);
    const macd = TechnicalAnalysisService.calculateMACD(prices);
    const mas = TechnicalAnalysisService.calculateMovingAverages(prices);
    const supportResistance = TechnicalAnalysisService.calculateSupportResistance(prices, 60);
    const volumeAnalysis = TechnicalAnalysisService.analyzeVolumeTrend(prices, volumes);
    const patterns = PatternDetectionService.detectPatterns(historyResponse);
    const trend = PatternDetectionService.analyzeTrendStrength(prices);
    const patternSentiment = PatternDetectionService.getPatternSentiment(patterns);
    const tradingSignal = TechnicalAnalysisService.generateTradingSignal(currentData.price, rsi, macd, mas, supportResistance, volumes);
    const tradeSetup = RiskManagementService.calculateTradeSetup(currentData.price, rsi, supportResistance.support, supportResistance.resistance);
    const targets = RiskManagementService.calculateTargets(currentData.price, supportResistance.support);
    const orderFlow = RiskManagementService.analyzeOrderFlow(prices, volumes, currentData.high || Math.max(...prices.slice(-20)), currentData.low || Math.min(...prices.slice(-20)));

    // Build rolling chart data
    const chartData = buildChartData(historyResponse);

    const analysis = {
      stock: {
        symbol: currentData.symbol,
        name: currentData.name,
        price: currentData.price,
        change: currentData.change,
        changePercent: currentData.changePercent,
        sector: currentData.sector,
        open: currentData.open,
        high: currentData.high,
        low: currentData.low,
        volume: currentData.volume,
        marketCap: currentData.marketCap,
      },
      technicals: { rsi, macd, movingAverages: mas, supportResistance },
      volume: volumeAnalysis,
      patterns: { detected: patterns, sentiment: patternSentiment, trend },
      trading: { signal: tradingSignal, setup: tradeSetup, targets, orderFlow },
      chartData,
      timestamp: new Date().toISOString()
    };

    res.json(analysis);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/trading/screen  — sequential batching + cache
 */
router.get('/screen', async (req, res) => {
  const cacheKey = `trading:screen:${JSON.stringify(req.query)}`;
  try {
    const cached = await redisClient.get(cacheKey);
    if (cached) return res.json(JSON.parse(cached));
  } catch (e) {}

  try {
    const criteria = {
      minSignalScore: parseInt(req.query.minScore) || 4,
      rsiRange: req.query.rsiRange ? JSON.parse(req.query.rsiRange) : [0, 100],
      minVolume: parseInt(req.query.minVolume) || 500000,
      sector: req.query.sector || '',
      trendDirection: req.query.trend || null
    };

    // Use a curated liquid list instead of all stocks
    const LIQUID_SYMBOLS = [
      'BBCA','BBRI','BMRI','BBNI','TLKM','ASII','BYAN','TPIA','AMMN','GOTO',
      'BREN','ADRO','SMGR','UNVR','ICBP','INDF','KLBF','SIDO','MAPI','BTPN',
      'ANTM','INCO','MDKA','PTBA','PGAS','MEDC','ELSA','AKRA','TINS','HRUM',
      'JSMR','WSKT','WIKA','PTPP','ADHI','SMRA','CTRA','BSDE','PWON','LPKR',
      'ITMG','BUMI','DOID','BRPT','JPFA','MAIN','CPIN','AALI','LSIP','DSNG'
    ];

    const enhancedStocks = [];
    for (const sym of LIQUID_SYMBOLS) {
      try {
        const stockList = await IndonesianStockService.getTopStocks(9999);
        const stockInfo = stockList.find(s => s.symbol === sym);
        if (!stockInfo) continue;

        if (criteria.sector && stockInfo.sector !== criteria.sector) continue;
        if ((stockInfo.volume || 0) < criteria.minVolume) continue;

        const history = await IndonesianStockService.getHistoricalData(sym, 120);
        if (!history || history.length < 30) continue;

        const prices = history.map(d => d.price || d.close);
        const volumes = history.map(d => d.volume);

        const rsi = TechnicalAnalysisService.calculateRSI(prices);
        const macd = TechnicalAnalysisService.calculateMACD(prices);
        const mas = TechnicalAnalysisService.calculateMovingAverages(prices);
        const sr = TechnicalAnalysisService.calculateSupportResistance(prices, 40);

        const rsiVal = rsi || 50;
        if (rsiVal < criteria.rsiRange[0] || rsiVal > criteria.rsiRange[1]) continue;

        const signal = TechnicalAnalysisService.generateTradingSignal(stockInfo.price, rsi, macd, mas, sr, volumes);
        const signalScore = signal.score + 5; // Normalize to 0-10

        enhancedStocks.push({
          ...stockInfo,
          rsi: rsiVal,
          macd,
          ma20: mas.ma20,
          ma50: mas.ma50,
          signal: signal.signal,
          signalScore,
          support: sr?.support,
          resistance: sr?.resistance,
        });
      } catch (e) {
        // Skip failed symbols
      }
    }

    const screened = enhancedStocks
      .filter(s => (s.signalScore || 0) >= criteria.minSignalScore)
      .sort((a, b) => (b.signalScore || 0) - (a.signalScore || 0));

    const result = { total: screened.length, criteria, stocks: screened };

    try { await redisClient.setEx(cacheKey, 300, JSON.stringify(result)); } catch (e) {}
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/trading/signals
 */
router.get('/signals', async (req, res) => {
  try {
    const allStocks = await IndonesianStockService.getTopStocks(50);
    const signals = await Promise.all(
      allStocks.slice(0, 30).map(async (stock) => {
        try {
          const history = await IndonesianStockService.getHistoricalData(stock.symbol, 100);
          const prices = history.map(d => d.price || d.close);
          const volumes = history.map(d => d.volume);
          const rsi = TechnicalAnalysisService.calculateRSI(prices);
          const macd = TechnicalAnalysisService.calculateMACD(prices);
          const mas = TechnicalAnalysisService.calculateMovingAverages(prices);
          const sr = TechnicalAnalysisService.calculateSupportResistance(prices);
          const signal = TechnicalAnalysisService.generateTradingSignal(stock.price, rsi, macd, mas, sr, volumes);
          return { symbol: stock.symbol, name: stock.name, sector: stock.sector, price: stock.price, changePercent: stock.changePercent, ...signal };
        } catch (err) { return null; }
      })
    );

    const validSignals = signals
      .filter(s => s && ['STRONG BUY', 'BUY', 'STRONG SELL', 'SELL'].includes(s.signal))
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, 20);

    res.json(validSignals);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
