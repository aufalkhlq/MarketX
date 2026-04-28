/**
 * Technical Analysis Service
 * Calculates RSI, MACD, Moving Averages, Support/Resistance, Volume Analysis
 */

class TechnicalAnalysisService {
  /**
   * Calculate RSI (Relative Strength Index)
   * @param {Array} prices - Array of closing prices
   * @param {Number} period - Period (default 14)
   * @returns {Number} RSI value (0-100)
   */
  static calculateRSI(prices, period = 14) {
    if (prices.length < period + 1) return null;

    let gains = 0;
    let losses = 0;

    // Calculate initial average gain and loss
    for (let i = 1; i <= period; i++) {
      const change = prices[i] - prices[i - 1];
      if (change > 0) gains += change;
      else losses += Math.abs(change);
    }

    let avgGain = gains / period;
    let avgLoss = losses / period;

    // Calculate RS and RSI
    for (let i = period + 1; i < prices.length; i++) {
      const change = prices[i] - prices[i - 1];
      if (change > 0) {
        avgGain = (avgGain * (period - 1) + change) / period;
        avgLoss = (avgLoss * (period - 1)) / period;
      } else {
        avgGain = (avgGain * (period - 1)) / period;
        avgLoss = (avgLoss * (period - 1) + Math.abs(change)) / period;
      }
    }

    const rs = avgGain / avgLoss;
    const rsi = 100 - (100 / (1 + rs));
    return parseFloat(rsi.toFixed(2));
  }

  /**
   * Calculate MACD (Moving Average Convergence Divergence)
   */
  static calculateMACD(prices) {
    if (prices.length < 26) return null;

    const ema12 = this.calculateEMA(prices, 12);
    const ema26 = this.calculateEMA(prices, 26);
    const macdLine = ema12 - ema26;

    // Calculate signal line (9-period EMA of MACD)
    let macdValues = [];
    for (let i = 26; i < prices.length; i++) {
      const price12 = this.calculateEMA(prices.slice(0, i + 1), 12);
      const price26 = this.calculateEMA(prices.slice(0, i + 1), 26);
      macdValues.push(price12 - price26);
    }

    const signalLine = this.calculateEMA(macdValues, 9);
    const histogram = macdLine - signalLine;

    return {
      macd: parseFloat(macdLine.toFixed(2)),
      signal: parseFloat(signalLine.toFixed(2)),
      histogram: parseFloat(histogram.toFixed(2)),
      bullish: macdLine > signalLine
    };
  }

  /**
   * Calculate Exponential Moving Average
   */
  static calculateEMA(prices, period) {
    if (prices.length < period) return null;

    const k = 2 / (period + 1);
    let ema = prices.slice(0, period).reduce((a, b) => a + b, 0) / period;

    for (let i = period; i < prices.length; i++) {
      ema = prices[i] * k + ema * (1 - k);
    }

    return ema;
  }

  /**
   * Calculate Simple Moving Averages
   */
  static calculateMovingAverages(prices) {
    return {
      ma20: this.calculateSMA(prices, 20),
      ma50: this.calculateSMA(prices, 50),
      ma200: this.calculateSMA(prices, 200)
    };
  }

  /**
   * Calculate Simple Moving Average
   */
  static calculateSMA(prices, period) {
    if (prices.length < period) return null;
    const sum = prices.slice(-period).reduce((a, b) => a + b, 0);
    return parseFloat((sum / period).toFixed(2));
  }

  /**
   * Calculate Support and Resistance Levels
   */
  static calculateSupportResistance(prices, lookback = 20) {
    if (prices.length < lookback) return null;

    const recent = prices.slice(-lookback);
    const max = Math.max(...recent);
    const min = Math.min(...recent);
    const avg = recent.reduce((a, b) => a + b, 0) / recent.length;

    // Pivot Points
    const pivot = (max + min + prices[prices.length - 1]) / 3;
    const r1 = 2 * pivot - min;
    const s1 = 2 * pivot - max;

    return {
      resistance: parseFloat(r1.toFixed(2)),
      pivot: parseFloat(pivot.toFixed(2)),
      support: parseFloat(s1.toFixed(2)),
      highPrice: parseFloat(max.toFixed(2)),
      lowPrice: parseFloat(min.toFixed(2))
    };
  }

  /**
   * Analyze Volume Trend
   */
  static analyzeVolumeTrend(prices, volumes) {
    if (prices.length < 20 || volumes.length < 20) return null;

    const avgVolume20 = volumes.slice(-20).reduce((a, b) => a + b, 0) / 20;
    const currentVolume = volumes[volumes.length - 1];
    const volumeRatio = (currentVolume / avgVolume20).toFixed(2);

    // Check price-volume correlation
    const recentPrices = prices.slice(-20);
    const recentVolumes = volumes.slice(-20);
    const priceUp = recentPrices[recentPrices.length - 1] > recentPrices[0];
    const volumeUp = recentVolumes[recentVolumes.length - 1] > recentVolumes[0];
    const correlation = (priceUp && volumeUp) || (!priceUp && !volumeUp) ? 'Strong' : 'Weak';

    return {
      currentVolume: Math.floor(currentVolume),
      avgVolume: Math.floor(avgVolume20),
      volumeRatio: parseFloat(volumeRatio),
      priceVolumeCorrelation: correlation,
      volumeTrend: volumeUp ? 'Increasing' : 'Decreasing'
    };
  }

  /**
   * Generate Trading Signal based on all indicators
   */
  static generateTradingSignal(price, rsi, macd, mas, support, volumes) {
    let score = 0;
    const signals = [];

    // RSI signals
    if (rsi < 30) {
      score += 3;
      signals.push('RSI Oversold');
    } else if (rsi > 70) {
      score -= 3;
      signals.push('RSI Overbought');
    } else if (rsi > 50) {
      score += 1;
      signals.push('RSI Bullish');
    } else if (rsi < 50) {
      score -= 1;
      signals.push('RSI Bearish');
    }

    // MACD signals
    if (macd?.bullish) {
      score += 2;
      signals.push('MACD Bullish');
    } else {
      score -= 2;
      signals.push('MACD Bearish');
    }

    // Moving Average signals
    if (price > mas?.ma20) {
      score += 1;
      signals.push('Above MA20');
    } else {
      score -= 1;
      signals.push('Below MA20');
    }

    if (price > mas?.ma50) {
      score += 1;
      signals.push('Above MA50');
    }

    if (price > mas?.ma200) {
      score += 1;
      signals.push('Uptrend (MA200)');
    }

    // Support/Resistance
    if (price <= support?.support * 1.02) {
      score += 2;
      signals.push('At Support');
    }

    if (price >= support?.resistance * 0.98) {
      score -= 2;
      signals.push('At Resistance');
    }

    // Determine signal
    let signal = 'HOLD';
    if (score >= 7) signal = 'STRONG BUY';
    else if (score >= 4) signal = 'BUY';
    else if (score <= -7) signal = 'STRONG SELL';
    else if (score <= -4) signal = 'SELL';

    return {
      signal,
      score,
      confidence: Math.abs(score) * 5,
      reasons: signals
    };
  }

  /**
   * Identify Price Action Patterns
   */
  static identifyPatterns(prices, lookback = 20) {
    if (prices.length < lookback) return [];

    const recent = prices.slice(-lookback);
    const patterns = [];

    // Identify breakout
    const max = Math.max(...recent.slice(-10));
    const min = Math.min(...recent.slice(-10));
    const range = max - min;

    if (prices[prices.length - 1] === max) {
      patterns.push({ name: 'Breakout', type: 'bullish', strength: 'Medium' });
    }

    if (prices[prices.length - 1] === min) {
      patterns.push({ name: 'Breakdown', type: 'bearish', strength: 'Medium' });
    }

    // Double top/bottom detection
    const reversal = this.detectReversal(prices.slice(-15));
    if (reversal) patterns.push(reversal);

    return patterns;
  }

  /**
   * Detect reversal patterns
   */
  static detectReversal(prices) {
    if (prices.length < 5) return null;

    const isDoublingTop = 
      prices[prices.length - 5] === Math.max(...prices.slice(-5)) &&
      prices[prices.length - 2] === Math.max(...prices.slice(-2));

    if (isDoublingTop) {
      return { name: 'Double Top', type: 'bearish', strength: 'High' };
    }

    return null;
  }

  /**
   * Calculate optimal entry and exit with risk/reward
   */
  static calculateRiskReward(currentPrice, support, resistance) {
    const entry = currentPrice;
    const stopLoss = support * 0.98; // 2% below support
    const target = resistance * 1.02; // 2% above resistance

    const risk = entry - stopLoss;
    const reward = target - entry;
    const riskRewardRatio = (reward / risk).toFixed(2);

    return {
      entry: parseFloat(entry.toFixed(2)),
      stopLoss: parseFloat(stopLoss.toFixed(2)),
      target: parseFloat(target.toFixed(2)),
      risk: parseFloat(risk.toFixed(2)),
      reward: parseFloat(reward.toFixed(2)),
      riskRewardRatio: parseFloat(riskRewardRatio),
      positionSizing: this.calculatePositionSize(entry, stopLoss, 1000) // For 1000 risk
    };
  }

  /**
   * Calculate optimal position size based on risk tolerance
   */
  static calculatePositionSize(entry, stopLoss, riskAmount) {
    const riskPerShare = Math.abs(entry - stopLoss);
    if (riskPerShare === 0) return 0;
    return Math.floor(riskAmount / riskPerShare);
  }
}

module.exports = TechnicalAnalysisService;
