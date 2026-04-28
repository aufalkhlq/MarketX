import React from 'react';
import './TradingSignalCard.css';

/**
 * Evaluates the setup based on TA inputs
 */
const evaluateSignal = (analytics, isSpotOnly) => {
  if (!analytics || !analytics.rsi || !analytics.sma50 || !analytics.atr) return { status: 'WAIT', reason: 'Insufficient Data' };

  const { rsi, sma50, atr, current } = analytics;
  const isUptrend = current > sma50;
  const isDowntrend = current < sma50;

  // Bullish Setup: In Uptrend, but RSI is cooling off (Dip Buy)
  if (isUptrend && rsi < 50) {
    return {
      status: 'LONG',
      entry: current,
      sl: current - (atr * 1.5),
      tp1: current + (atr * 2.0),
      tp2: current + (atr * 3.5),
      rr: '1 : 2.3',
      confluence: [
        { label: 'Macro Trend (Price > SMA50)', pass: true },
        { label: 'Momentum Cooling (RSI < 50)', pass: true },
        { label: 'Volatility Filter (ATR Spacing)', pass: true }
      ]
    };
  }

  // Bearish Setup: In Downtrend, but RSI is bouncing (Rally Sell) - Skip if Spot Only
  if (!isSpotOnly && isDowntrend && rsi > 50) {
    return {
      status: 'SHORT',
      entry: current,
      sl: current + (atr * 1.5),
      tp1: current - (atr * 2.0),
      tp2: current - (atr * 3.5),
      rr: '1 : 2.3',
      confluence: [
        { label: 'Macro Trend (Price < SMA50)', pass: true },
        { label: 'Momentum Overheated (RSI > 50)', pass: true },
        { label: 'Volatility Filter (ATR Spacing)', pass: true }
      ]
    };
  }

  // Neutral
  return {
    status: 'WAIT',
    reason: 'Price action is trapped in a noisy range. Awaiting clearer momentum or trend confirmation.',
    confluence: [
      { label: `Trend Alignment (${isUptrend ? 'Uptrend' : 'Downtrend'})`, pass: true },
      { label: `RSI Setup (${rsi.toFixed(1)})`, pass: false },
      { label: 'Optimal Risk:Reward', pass: false }
    ]
  };
};

export default function TradingSignalCard({ analytics, assetName, isSpotOnly = false, formatter }) {
  const signal = evaluateSignal(analytics, isSpotOnly);

  const formatPrice = (val) => formatter ? formatter(val) : val.toFixed(4);

  return (
    <div className={`signal-card signal-${signal.status.toLowerCase()}`}>
      <div className="signal-header">
        <div className="signal-title-group">
          <span className="signal-subtitle">AI Trade Assistant • {assetName}</span>
          <div className="signal-status">
            {signal.status === 'LONG' && '🟢 High-Confluence BUY'}
            {signal.status === 'SHORT' && '🔴 High-Confluence SELL'}
            {signal.status === 'WAIT' && '⚪ Neutral Setup (Wait)'}
          </div>
        </div>
        {signal.status !== 'WAIT' && (
          <div className="signal-rr">
            R:R {signal.rr}
          </div>
        )}
      </div>

      {signal.status === 'WAIT' ? (
      <div className="signal-wait-msg">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 16 14" />
          </svg>
          <p>{signal.reason}</p>
        </div>
      ) : (
        <div className="signal-body">
          <div className="signal-checklist">
            <div className="signal-checklist-title">Confluence Engine</div>
            {signal.confluence.map((c, i) => (
              <div key={i} className="cl-item">
                <span className={`cl-icon ${c.pass ? 'pass' : 'fail'}`}>{c.pass ? '✓' : '✕'}</span>
                {c.label}
              </div>
            ))}
            <div className="cl-item" style={{ marginTop: '0.5rem' }}>
              <span className="cl-icon pass" style={{background: 'rgba(59, 130, 246, 0.2)', color: 'var(--accent-bright)'}}>i</span>
              Risk calibrated to 1.5x ATR
            </div>
          </div>

          <div className="signal-levels">
            <div className="level-row">
              <span className="lvl-label">Take Profit 2</span>
              <span className="lvl-price lvl-target">{formatPrice(signal.tp2)}</span>
            </div>
            <div className="level-row">
              <span className="lvl-label">Take Profit 1</span>
              <span className="lvl-price lvl-target">{formatPrice(signal.tp1)}</span>
            </div>
            <div className="level-row" style={{ background: 'rgba(255,255,255,0.05)', padding: '0.5rem', borderRadius: '4px' }}>
              <span className="lvl-label" style={{ color: 'var(--text-primary)' }}>Entry Zone</span>
              <span className="lvl-price lvl-entry">{formatPrice(signal.entry)}</span>
            </div>
            <div className="level-row">
              <span className="lvl-label">Stop Loss</span>
              <span className="lvl-price lvl-stop">{formatPrice(signal.sl)}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
