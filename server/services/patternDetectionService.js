/**
 * Pattern Detection Service
 * Identifies price action patterns, breakouts, reversals, and trend confirmations
 */

class PatternDetectionService {
  /**
   * Detect all patterns in price data
   */
  static detectPatterns(priceData) {
    if (!priceData || priceData.length < 10) return [];

    const prices = priceData.map(p => p.price || p.close);
    const volumes = priceData.map(p => p.volume);
    const patterns = [];

    // Detect all pattern types
    const breakout = this.detectBreakout(prices, 20);
    if (breakout) patterns.push(breakout);

    const reversal = this.detectReversal(prices);
    if (reversal) patterns.push(reversal);

    const doubleTop = this.detectDoubleTopBottom(prices, true);
    if (doubleTop) patterns.push(doubleTop);

    const doubleBottom = this.detectDoubleTopBottom(prices, false);
    if (doubleBottom) patterns.push(doubleBottom);

    const trianglePattern = this.detectTriangle(prices);
    if (trianglePattern) patterns.push(trianglePattern);

    const volumePattern = this.detectVolumePattern(prices, volumes);
    if (volumePattern) patterns.push(volumePattern);

    return patterns;
  }

  /**
   * Detect breakout patterns
   */
  static detectBreakout(prices, lookback = 20) {
    if (prices.length < lookback) return null;

    const recent = prices.slice(-lookback);
    const historical = prices.slice(-40, -lookback);

    const recentHigh = Math.max(...recent);
    const recentLow = Math.min(...recent);
    const historicalHigh = Math.max(...historical);
    const historicalLow = Math.min(...historical);

    const currentPrice = prices[prices.length - 1];
    const prevPrice = prices[prices.length - 2];

    // Breakout above
    if (currentPrice > historicalHigh && prevPrice <= historicalHigh) {
      return {
        name: 'Breakout Above',
        type: 'bullish',
        strength: 'High',
        confidence: Math.min(95, 50 + (recentHigh - historicalHigh) / historicalHigh * 100),
        description: `Price broke above ${historicalHigh.toFixed(2)}`
      };
    }

    // Breakdown below
    if (currentPrice < historicalLow && prevPrice >= historicalLow) {
      return {
        name: 'Breakdown Below',
        type: 'bearish',
        strength: 'High',
        confidence: Math.min(95, 50 + (historicalLow - recentLow) / historicalLow * 100),
        description: `Price broke below ${historicalLow.toFixed(2)}`
      };
    }

    return null;
  }

  /**
   * Detect reversal patterns
   */
  static detectReversal(prices) {
    if (prices.length < 5) return null;

    const last = prices[prices.length - 1];
    const prev1 = prices[prices.length - 2];
    const prev2 = prices[prices.length - 3];
    const prev3 = prices[prices.length - 4];
    const prev4 = prices[prices.length - 5];

    // Hammer pattern (bullish reversal)
    const bodySize = Math.abs(last - prev1);
    const lowerWick = Math.min(last, prev1);
    const upperWick = Math.max(last, prev1);

    if (bodySize > 0 && (lowerWick - prices.slice(-5).reduce((a, b) => Math.min(a, b))) > bodySize * 2) {
      return {
        name: 'Hammer (Reversal)',
        type: 'bullish',
        strength: 'Medium',
        confidence: 70,
        description: 'Potential bullish reversal at support'
      };
    }

    // Engulfing pattern
    if (last > prev1 && prev2 < prev3 && last > prev3) {
      return {
        name: 'Bullish Engulfing',
        type: 'bullish',
        strength: 'High',
        confidence: 75,
        description: 'Current candle engulfs previous candle - bullish reversal'
      };
    }

    return null;
  }

  /**
   * Detect double top/bottom patterns
   */
  static detectDoubleTopBottom(prices, isTop = true) {
    if (prices.length < 15) return null;

    const recent = prices.slice(-15);
    const findPeak = isTop ? 
      (arr) => Math.max(...arr) : 
      (arr) => Math.min(...arr);

    const peak1Idx = recent.indexOf(findPeak(recent.slice(0, 7)));
    const peak1 = recent[peak1Idx];

    if (peak1Idx < 3) return null;

    const peak2Idx = recent.indexOf(findPeak(recent.slice(peak1Idx + 3)));
    const peak2 = recent[peak2Idx];

    if (peak2Idx <= peak1Idx + 3) return null;

    // Check if peaks are similar (within 2%)
    const similarity = Math.abs(peak1 - peak2) / peak1 < 0.02;

    if (similarity) {
      return {
        name: isTop ? 'Double Top' : 'Double Bottom',
        type: isTop ? 'bearish' : 'bullish',
        strength: 'High',
        confidence: 80,
        description: isTop ? 
          'Bearish double top - expect downside' : 
          'Bullish double bottom - expect upside'
      };
    }

    return null;
  }

  /**
   * Detect triangle patterns (consolidation)
   */
  static detectTriangle(prices) {
    if (prices.length < 20) return null;

    const recent = prices.slice(-20);
    const max = Math.max(...recent);
    const min = Math.min(...recent);
    const range = max - min;

    // If price range is tightening (consolidation)
    const firstHalf = recent.slice(0, 10);
    const secondHalf = recent.slice(10);

    const firstRange = Math.max(...firstHalf) - Math.min(...firstHalf);
    const secondRange = Math.max(...secondHalf) - Math.min(...secondHalf);

    if (secondRange < firstRange * 0.6) {
      return {
        name: 'Triangle (Consolidation)',
        type: 'neutral',
        strength: 'Medium',
        confidence: 60,
        description: 'Price consolidating - breakout imminent'
      };
    }

    return null;
  }

  /**
   * Detect volume patterns
   */
  static detectVolumePattern(prices, volumes) {
    if (prices.length < 20 || volumes.length < 20) return null;

    const avgVolume = volumes.slice(-20).reduce((a, b) => a + b) / 20;
    const currentVolume = volumes[volumes.length - 1];
    const priceChange = ((prices[prices.length - 1] - prices[prices.length - 2]) / 
                         prices[prices.length - 2]) * 100;

    // Volume surge on price move
    if (currentVolume > avgVolume * 1.5 && Math.abs(priceChange) > 2) {
      return {
        name: 'Volume Surge',
        type: priceChange > 0 ? 'bullish' : 'bearish',
        strength: 'High',
        confidence: 85,
        description: 'Strong volume confirmation of price move'
      };
    }

    // Volume drying up (potential reversal)
    if (currentVolume < avgVolume * 0.5) {
      return {
        name: 'Volume Drying Up',
        type: 'neutral',
        strength: 'Low',
        confidence: 50,
        description: 'Low volume - potential reversal or consolidation'
      };
    }

    return null;
  }

  /**
   * Analyze trend strength
   */
  static analyzeTrendStrength(prices) {
    if (prices.length < 50) return null;

    const recent20 = prices.slice(-20);
    const prev20 = prices.slice(-40, -20);

    const recentAvg = recent20.reduce((a, b) => a + b) / 20;
    const prevAvg = prev20.reduce((a, b) => a + b) / 20;

    const trend = recentAvg > prevAvg ? 'Uptrend' : 'Downtrend';
    const strength = Math.abs((recentAvg - prevAvg) / prevAvg) * 100;

    return {
      trend,
      strength: parseFloat(strength.toFixed(2)),
      direction: recentAvg > prevAvg ? 'Bullish' : 'Bearish'
    };
  }

  /**
   * Get overall pattern sentiment
   */
  static getPatternSentiment(patterns) {
    if (!patterns || patterns.length === 0) return 'Neutral';

    const bullishCount = patterns.filter(p => p.type === 'bullish').length;
    const bearishCount = patterns.filter(p => p.type === 'bearish').length;

    if (bullishCount > bearishCount * 1.5) return 'Strongly Bullish';
    if (bullishCount > bearishCount) return 'Bullish';
    if (bearishCount > bullishCount * 1.5) return 'Strongly Bearish';
    if (bearishCount > bullishCount) return 'Bearish';
    return 'Neutral';
  }
}

module.exports = PatternDetectionService;
