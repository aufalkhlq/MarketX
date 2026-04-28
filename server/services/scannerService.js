const CryptoService = require('./cryptoService');
const ForexService = require('./forexService');
const IndonesianStockService = require('./indonesianStockService');

const SCAN_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes

class ScannerService {
  constructor() {
    this.liveSetups = [];
    this.intervalId = null;
  }

  start() {
    if (this.intervalId) return;
    console.log('[ScannerService] Starting background market scanner...');
    this.scanMarkets(); // Initial scan
    this.intervalId = setInterval(() => this.scanMarkets(), SCAN_INTERVAL_MS);
  }

  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  getLiveSetups() {
    return this.liveSetups;
  }

  async scanMarkets() {
    console.log('[ScannerService] Running market scan...');
    const newSetups = [];

    try {
      // 1. Scan Crypto (Using 1H timeframes from 7d sparkline)
      const cryptos = await CryptoService.getTopCryptos(100);
      for (const coin of cryptos) {
        if (!coin.sparkline || coin.sparkline.length < 14) continue;
        
        const closes = coin.sparkline;
        const analytics = this.calculateTA(closes);
        const signal = this.evaluateSignal(analytics, false); // Crypto allows shorts
        
        if (signal.status !== 'WAIT') {
          newSetups.push({
            id: coin.id,
            symbol: coin.symbol,
            name: coin.name,
            type: 'crypto',
            status: signal.status,
            price: analytics.current,
            timeframe: '1H',
            timestamp: Date.now()
          });
        }
      }

      // 2. Scan Top 10 Forex Pairs (Using Daily)
      const forexPairs = ['EURUSD=X', 'JPY=X', 'GBPUSD=X', 'AUDUSD=X', 'NZDUSD=X', 'EURJPY=X', 'GBPJPY=X', 'EURGBP=X', 'USDCAD=X', 'USDCHF=X'];
      for (const pair of forexPairs) {
        try {
          const histRes = await ForexService.getForexHistory(pair, 60); // 60 days
          if (!histRes || histRes.length < 14) continue;
          
          const closes = histRes.map(h => h.close).filter(c => c != null);
          const analytics = this.calculateTA(closes);
          const signal = this.evaluateSignal(analytics, false);
          
          if (signal.status !== 'WAIT') {
            newSetups.push({
              id: pair,
              symbol: pair.replace('=X', ''),
              name: pair.replace('=X', ''),
              type: 'forex',
              status: signal.status,
              price: analytics.current,
              timeframe: '1D',
              timestamp: Date.now()
            });
          }
        } catch (e) {}
      }

      // 3. Scan Top IDX Stocks (Using Daily)
      const topIdx = ['BBCA.JK', 'BBRI.JK', 'BMRI.JK', 'BBNI.JK', 'AMMN.JK', 'TLKM.JK', 'ASII.JK', 'TPIA.JK', 'GOTO.JK', 'BREN.JK'];
      for (const sym of topIdx) {
        try {
          // getHistoricalData is defined in IndonesianStockService
          const histRes = await IndonesianStockService.getHistoricalData(sym, '60d');
          if (!histRes || histRes.length < 14) continue;
          
          const closes = histRes.map(h => h.close).filter(c => c != null);
          const analytics = this.calculateTA(closes);
          const signal = this.evaluateSignal(analytics, true); // Stocks are Spot Only
          
          if (signal.status !== 'WAIT') {
            newSetups.push({
              id: sym,
              symbol: sym.replace('.JK', ''),
              name: sym.replace('.JK', ''),
              type: 'idx',
              status: signal.status,
              price: analytics.current,
              timeframe: '1D',
              timestamp: Date.now()
            });
          }
        } catch (e) {}
      }

      this.liveSetups = newSetups.sort((a, b) => b.timestamp - a.timestamp);
      console.log(`[ScannerService] Scan complete. Found ${this.liveSetups.length} live setups.`);
    } catch (err) {
      console.error('[ScannerService] Scan failed:', err.message);
    }
  }

  // Pure TA calculations replicated from frontend
  calculateTA(closes) {
    if (closes.length < 14) return null;
    const current = closes[closes.length - 1];

    // RSI 14
    let gains = 0, losses = 0;
    for (let i = closes.length - 14; i < closes.length; i++) {
      const diff = closes[i] - closes[i - 1];
      if (diff >= 0) gains += diff;
      else losses -= diff;
    }
    const avgGain = gains / 14;
    const avgLoss = losses / 14;
    const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
    const rsi = avgLoss === 0 ? 100 : 100 - (100 / (1 + rs));

    // SMA 50
    const sma = (period) => {
      if (closes.length < period) return null;
      const slice = closes.slice(-period);
      return slice.reduce((a, b) => a + b, 0) / period;
    };
    const sma50 = sma(50) || closes.reduce((a, b) => a + b, 0) / closes.length; // fallback

    // ATR Approximation (1.5 * Average Absolute Change)
    let absChangeSum = 0;
    for (let i = Math.max(1, closes.length - 14); i < closes.length; i++) {
      absChangeSum += Math.abs(closes[i] - closes[i-1]);
    }
    const approxAtr = (absChangeSum / 14) * 1.5;

    return { rsi, sma50, atr: approxAtr || (current * 0.04), current };
  }

  // evaluateSignal replicated from TradingSignalCard
  evaluateSignal(analytics, isSpotOnly) {
    if (!analytics || !analytics.rsi || !analytics.sma50 || !analytics.atr) return { status: 'WAIT' };

    const { rsi, sma50, atr, current } = analytics;
    const isUptrend = current > sma50;
    const isDowntrend = current < sma50;

    // Bullish Setup
    if (isUptrend && rsi < 50) {
      return { status: 'LONG' };
    }

    // Bearish Setup
    if (!isSpotOnly && isDowntrend && rsi > 50) {
      return { status: 'SHORT' };
    }

    return { status: 'WAIT' };
  }
}

module.exports = new ScannerService();
