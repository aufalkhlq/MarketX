/**
 * Risk Management & Screener Service
 * Calculates risk/reward ratios, position sizing, and screening criteria
 */

class RiskManagementService {
  /**
   * Calculate complete trade setup with risk/reward
   */
  static calculateTradeSetup(price, rsi, support, resistance, volatility = 0.02) {
    const entry = price;
    
    // Dynamic stop loss based on volatility
    const stopLoss = support * (1 - volatility * 2);
    
    // Dynamic target based on resistance and risk/reward preference
    const firstTarget = resistance;
    const riskAmount = entry - stopLoss;
    const secondTarget = entry + (riskAmount * 2);
    const thirdTarget = entry + (riskAmount * 3);

    const scenarios = [
      {
        scenario: 'Conservative',
        stopLoss: parseFloat(stopLoss.toFixed(2)),
        target: parseFloat(firstTarget.toFixed(2)),
        riskRewardRatio: ((firstTarget - entry) / riskAmount).toFixed(2)
      },
      {
        scenario: 'Moderate',
        stopLoss: parseFloat(stopLoss.toFixed(2)),
        target: parseFloat(secondTarget.toFixed(2)),
        riskRewardRatio: ((secondTarget - entry) / riskAmount).toFixed(2)
      },
      {
        scenario: 'Aggressive',
        stopLoss: parseFloat(stopLoss.toFixed(2)),
        target: parseFloat(thirdTarget.toFixed(2)),
        riskRewardRatio: ((thirdTarget - entry) / riskAmount).toFixed(2)
      }
    ];

    return {
      entry: parseFloat(entry.toFixed(2)),
      risk: parseFloat(riskAmount.toFixed(2)),
      scenarios
    };
  }

  /**
   * Calculate position size for different account sizes
   */
  static calculatePositionSizing(entry, stopLoss, accountSize, riskPercentage = 0.02) {
    const riskAmount = accountSize * riskPercentage;
    const riskPerUnit = Math.abs(entry - stopLoss);

    if (riskPerUnit === 0) return 0;

    const shares = Math.floor(riskAmount / riskPerUnit);
    const investedAmount = shares * entry;

    return {
      shares,
      investedAmount: parseFloat(investedAmount.toFixed(2)),
      riskAmount: parseFloat(riskAmount.toFixed(2)),
      potentialLoss: parseFloat((shares * riskPerUnit).toFixed(2))
    };
  }

  /**
   * Identify breakeven and profit targets
   */
  static calculateTargets(entry, stopLoss, accountRisk = 1000) {
    const riskAmount = Math.abs(entry - stopLoss);
    
    // Standard Fibonacci levels
    const target1 = entry + riskAmount;
    const target2 = entry + (riskAmount * 1.618);
    const target3 = entry + (riskAmount * 2.618);

    return {
      breakEven: parseFloat(entry.toFixed(2)),
      quickProfit: parseFloat((entry + riskAmount * 0.5).toFixed(2)),
      target1: parseFloat(target1.toFixed(2)),
      target1Risk: parseFloat((riskAmount / 1).toFixed(2)),
      target2: parseFloat(target2.toFixed(2)),
      target2Risk: parseFloat((riskAmount * 1.618 / 1).toFixed(2)),
      target3: parseFloat(target3.toFixed(2)),
      target3Risk: parseFloat((riskAmount * 2.618 / 1).toFixed(2))
    };
  }

  /**
   * Screen stocks based on multiple criteria
   */
  static screenStocks(stocks, criteria = {}) {
    let filtered = [...stocks];

    // Filter by technical signal
    if (criteria.minSignalScore) {
      filtered = filtered.filter(s => (s.signalScore || 0) >= criteria.minSignalScore);
    }

    // Filter by RSI
    if (criteria.rsiRange) {
      filtered = filtered.filter(s => {
        const rsi = s.rsi || 50;
        return rsi >= criteria.rsiRange[0] && rsi <= criteria.rsiRange[1];
      });
    }

    // Filter by price range
    if (criteria.priceRange) {
      filtered = filtered.filter(s => {
        const price = s.price || 0;
        return price >= criteria.priceRange[0] && price <= criteria.priceRange[1];
      });
    }

    // Filter by volume
    if (criteria.minVolume) {
      filtered = filtered.filter(s => (s.volume || 0) >= criteria.minVolume);
    }

    // Filter by sector
    if (criteria.sectors && criteria.sectors.length > 0) {
      filtered = filtered.filter(s => criteria.sectors.includes(s.sector));
    }

    // Filter by pattern signals
    if (criteria.patterns && criteria.patterns.length > 0) {
      filtered = filtered.filter(s => {
        if (!s.patterns) return false;
        return criteria.patterns.some(p => 
          s.patterns.some(sp => sp.name.includes(p))
        );
      });
    }

    // Filter by trend direction
    if (criteria.trendDirection) {
      filtered = filtered.filter(s => {
        if (criteria.trendDirection === 'up') {
          return (s.changePercent || 0) > 0 && (s.ma20 || 0) > (s.ma50 || 0);
        } else if (criteria.trendDirection === 'down') {
          return (s.changePercent || 0) < 0 && (s.ma20 || 0) < (s.ma50 || 0);
        }
        return true;
      });
    }

    // Sort by relevance (signal strength)
    filtered.sort((a, b) => (b.signalScore || 0) - (a.signalScore || 0));

    return filtered;
  }

  /**
   * Calculate order flow metrics
   */
  static analyzeOrderFlow(prices, volumes, high, low) {
    if (!prices || prices.length < 20) return null;

    const recent20 = prices.slice(-20);
    const recentVolumes = volumes.slice(-20);

    let buyPressure = 0;
    let sellPressure = 0;

    for (let i = 1; i < recent20.length; i++) {
      const priceChange = recent20[i] - recent20[i - 1];
      const volume = recentVolumes[i];

      if (priceChange > 0) {
        buyPressure += volume;
      } else {
        sellPressure += volume;
      }
    }

    const totalVolume = buyPressure + sellPressure;
    const buyPercent = (buyPressure / totalVolume * 100).toFixed(2);
    const imbalance = buyPercent - 50;

    return {
      buyVolume: Math.floor(buyPressure),
      sellVolume: Math.floor(sellPressure),
      buyPercent: parseFloat(buyPercent),
      imbalance: parseFloat(imbalance.toFixed(2)),
      dominance: Math.abs(imbalance) > 15 ? (imbalance > 0 ? 'Strong Buy' : 'Strong Sell') : 'Balanced'
    };
  }

  /**
   * Generate trading watchlist rules
   */
  static createWatchlistRule(stock, ruleType = 'breakout') {
    const rules = {
      breakout: {
        name: 'Breakout Alert',
        description: `Alert when ${stock.symbol} breaks above ${stock.resistance?.toFixed(2)}`,
        triggerPrice: stock.resistance * 1.005,
        action: 'BUY',
        stopLoss: stock.support,
        takeProfit: stock.resistance * 1.05
      },
      reversal: {
        name: 'Reversal Alert',
        description: `Alert when ${stock.symbol} reverts to ${stock.support?.toFixed(2)}`,
        triggerPrice: stock.support,
        action: 'BUY',
        stopLoss: stock.support * 0.98,
        takeProfit: stock.support * 1.05
      },
      momentum: {
        name: 'Momentum Alert',
        description: `Alert when ${stock.symbol} shows momentum above MA20`,
        triggerPrice: stock.ma20,
        action: 'WATCH',
        stopLoss: stock.support,
        takeProfit: stock.resistance
      },
      volume: {
        name: 'Volume Surge Alert',
        description: `Alert when volume exceeds 1.5x average`,
        triggerVolume: (stock.avgVolume || stock.volume) * 1.5,
        action: 'WATCH',
        stopLoss: stock.support,
        takeProfit: stock.resistance
      }
    };

    return rules[ruleType] || rules.breakout;
  }

  /**
   * Calculate win-rate statistics for signals
   */
  static calculateSignalStats(historicalSignals = []) {
    if (historicalSignals.length === 0) {
      return {
        totalSignals: 0,
        winRate: 0,
        lossRate: 0,
        avgWin: 0,
        avgLoss: 0,
        profitFactor: 0
      };
    }

    const wins = historicalSignals.filter(s => s.result === 'win');
    const losses = historicalSignals.filter(s => s.result === 'loss');

    const totalWins = wins.reduce((sum, w) => sum + (w.profit || 0), 0);
    const totalLosses = losses.reduce((sum, l) => sum + (l.loss || 0), 0);

    return {
      totalSignals: historicalSignals.length,
      wins: wins.length,
      losses: losses.length,
      winRate: ((wins.length / historicalSignals.length) * 100).toFixed(2),
      lossRate: ((losses.length / historicalSignals.length) * 100).toFixed(2),
      avgWin: totalWins > 0 ? (totalWins / wins.length).toFixed(2) : 0,
      avgLoss: totalLosses > 0 ? (totalLosses / losses.length).toFixed(2) : 0,
      profitFactor: totalLosses > 0 ? (totalWins / totalLosses).toFixed(2) : 0
    };
  }
}

module.exports = RiskManagementService;
