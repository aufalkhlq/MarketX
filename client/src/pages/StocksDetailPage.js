import React, { useState, useEffect, useMemo } from 'react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { api } from '../services/api';
import TradingSignalCard from '../components/TradingSignalCard';
import './TradFiDetail.css';

const fmtIDR = (n) => n != null ? new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n) : '—';
const fmtShortIDR = (n) => {
  if (n == null) return '—';
  if (n >= 1e12) return `Rp ${(n / 1e12).toFixed(2)}T`;
  if (n >= 1e9) return `Rp ${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `Rp ${(n / 1e6).toFixed(2)}M`;
  return fmtIDR(n);
};

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', padding: '0.5rem', borderRadius: '4px' }}>
        <p style={{ margin: '0 0 0.25rem', color: 'var(--text-muted)', fontSize: '0.75rem' }}>{new Date(label).toLocaleDateString()}</p>
        <p style={{ margin: 0, fontWeight: 'bold', fontFamily: 'var(--font-mono)' }}>{fmtIDR(payload[0].value)}</p>
      </div>
    );
  }
  return null;
};

export default function StocksDetailPage({ symbol, onBack }) {
  const [detail, setDetail] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [days, setDays] = useState(90); // Default 3 months for stocks

  useEffect(() => {
    if (!symbol) return;
    setLoading(true);
    
    Promise.all([
      api.getIDStockDetail(symbol).catch(() => null),
      api.getIDStockHistory(symbol, days).catch(() => ({ data: [] }))
    ]).then(([detailRes, histRes]) => {
      if (detailRes && detailRes.data) {
        setDetail(detailRes.data);
      }
      if (histRes && Array.isArray(histRes.data)) {
        setHistory(histRes.data.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp)));
      }
      setLoading(false);
    });
  }, [symbol, days]);

  // --- TA Calculations ---
  const analytics = useMemo(() => {
    if (loading || history.length < 14) return null;
    
    const closes = history.map(h => h.close);
    const highs = history.map(h => h.high);
    const lows = history.map(h => h.low);
    const current = closes[closes.length - 1];

    // 1. RSI (14 period)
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

    // 2. SMA 20 & 50
    const sma = (period) => {
      if (closes.length < period) return null;
      const slice = closes.slice(-period);
      return slice.reduce((a, b) => a + b, 0) / period;
    };
    const sma20 = sma(20);
    const sma50 = sma(50);
    
    // 3. ATR (14 period)
    let trSum = 0;
    for (let i = closes.length - 14; i < closes.length; i++) {
      const hl = highs[i] - lows[i];
      const hc = Math.abs(highs[i] - closes[i - 1]);
      const lc = Math.abs(lows[i] - closes[i - 1]);
      trSum += Math.max(hl, hc, lc);
    }
    const atr = trSum / 14;

    // 4. Volume Pressure (Up volume vs Down volume over the period)
    let upVol = 0;
    let downVol = 0;
    for (let i = 1; i < history.length; i++) {
      const diff = history[i].close - history[i-1].close;
      if (diff > 0) upVol += history[i].volume;
      else if (diff < 0) downVol += history[i].volume;
    }
    const totalVol = upVol + downVol || 1;
    const upVolPct = (upVol / totalVol) * 100;

    return { rsi, sma20, sma50, atr, current, upVolPct };
  }, [history]);

  if (!symbol) return null;

  const chartColor = detail?.changePercent >= 0 ? '#10b981' : '#ef4444';

  if (loading) return (
    <div className="page-wrapper">
      <div className="page-loading">
        <div className="page-loading-spinner" />
        <span>Loading {symbol} details...</span>
      </div>
    </div>
  );

  return (
    <div className="page-wrapper page-container tfd-page">
      <button className="cdp-back-btn" onClick={onBack}>← Back to Stocks</button>

      <div className="tfd-header card">
        <div className="tfd-title" style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', alignItems: 'flex-start' }}>
          <h1 style={{ margin: 0 }}>{symbol}</h1>
          <span style={{ fontSize: '1rem', color: 'var(--text-muted)', fontWeight: '600' }}>{detail?.name || 'Indonesian Stock'}</span>
        </div>
        <div className="tfd-price-block">
          <div className="tfd-price">{fmtIDR(detail?.price)}</div>
          <div className={`tfd-change ${detail?.changePercent >= 0 ? 'positive' : 'negative'}`}>
            {detail?.changePercent >= 0 ? '▲' : '▼'} {Math.abs(detail?.changePercent || 0).toFixed(2)}%
          </div>
        </div>
      </div>

      <div className="tfd-layout">
        <div className="tfd-main">
          {/* Chart */}
          <div className="card">
            <div className="cdp-chart-header" style={{ marginBottom: '1rem' }}>
              <h3 className="card-title" style={{ margin: 0 }}>Daily Price Trend</h3>
              <div className="cdp-timeframes">
                {[30, 90, 180, 365].map(d => (
                  <button 
                    key={d} 
                    className={`cdp-tf-btn ${days === d ? 'active' : ''}`}
                    onClick={() => setDays(d)}
                  >
                    {d}D
                  </button>
                ))}
              </div>
            </div>
            
            <div style={{ height: 300 }}>
              {loading ? (
                <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>Loading chart data...</div>
              ) : history.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={history}>
                    <defs>
                      <linearGradient id="colorS" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={chartColor} stopOpacity={0.4}/>
                        <stop offset="95%" stopColor={chartColor} stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <XAxis 
                      dataKey="timestamp" 
                      tickFormatter={(t) => new Date(t).toLocaleDateString([], {month:'short', day:'numeric'})}
                      stroke="var(--text-muted)" fontSize={11} tickLine={false} axisLine={false} minTickGap={30}
                    />
                    <YAxis domain={['auto', 'auto']} hide={true} />
                    <Tooltip content={<CustomTooltip />} />
                    <Area type="monotone" dataKey="price" stroke={chartColor} strokeWidth={2} fillOpacity={1} fill="url(#colorS)" />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>No historical data available</div>
              )}
            </div>
          </div>

          {/* Comprehensive Fundamentals & Quotes Details */}
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
            
            {/* Price Action Section */}
            <div>
              <h3 className="card-title" style={{ borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem', marginBottom: '1rem' }}>Price Action</h3>
              <div className="cdp-market-info-grid" style={{ rowGap: '1.5rem' }}>
                <div className="mi-item">
                  <span className="mi-label">Daily High</span>
                  <span className="mi-value positive">{detail?.high ? fmtIDR(detail.high) : '—'}</span>
                </div>
                <div className="mi-item">
                  <span className="mi-label">Daily Low</span>
                  <span className="mi-value negative">{detail?.low ? fmtIDR(detail.low) : '—'}</span>
                </div>
                <div className="mi-item">
                  <span className="mi-label">52-Week High</span>
                  <span className="mi-value">{detail?.fiftyTwoWeekHigh ? fmtIDR(detail.fiftyTwoWeekHigh) : '—'}</span>
                </div>
                <div className="mi-item">
                  <span className="mi-label">52-Week Low</span>
                  <span className="mi-value">{detail?.fiftyTwoWeekLow ? fmtIDR(detail.fiftyTwoWeekLow) : '—'}</span>
                </div>
                <div className="mi-item">
                  <span className="mi-label">50-Day Avg</span>
                  <span className="mi-value">{detail?.fiftyDayAverage ? fmtIDR(detail.fiftyDayAverage) : '—'}</span>
                </div>
                <div className="mi-item">
                  <span className="mi-label">200-Day Avg</span>
                  <span className="mi-value">{detail?.twoHundredDayAverage ? fmtIDR(detail.twoHundredDayAverage) : '—'}</span>
                </div>
              </div>
            </div>

            {/* Valuation Section */}
            <div>
              <h3 className="card-title" style={{ borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem', marginBottom: '1rem' }}>Valuation Metrics</h3>
              <div className="cdp-market-info-grid" style={{ rowGap: '1.5rem' }}>
                <div className="mi-item">
                  <span className="mi-label">Market Cap</span>
                  <span className="mi-value">{detail?.marketCap ? fmtShortIDR(detail.marketCap) : '—'}</span>
                </div>
                <div className="mi-item">
                  <span className="mi-label">Trailing P/E</span>
                  <span className="mi-value">{detail?.pe ? detail.pe.toFixed(2) : '—'}</span>
                </div>
                <div className="mi-item">
                  <span className="mi-label">Forward P/E</span>
                  <span className="mi-value">{detail?.forwardPE ? detail.forwardPE.toFixed(2) : '—'}</span>
                </div>
                <div className="mi-item">
                  <span className="mi-label">P/B Ratio</span>
                  <span className="mi-value">{detail?.pb ? detail.pb.toFixed(2) : '—'}</span>
                </div>
                <div className="mi-item">
                  <span className="mi-label">Book Value / Share</span>
                  <span className="mi-value">{detail?.bookValue ? fmtIDR(detail.bookValue) : '—'}</span>
                </div>
                <div className="mi-item">
                  <span className="mi-label">Dividend Yield</span>
                  <span className="mi-value positive">{detail?.dividend ? `${detail.dividend}%` : '—'}</span>
                </div>
              </div>
            </div>

            {/* Fundamentals Section */}
            <div>
              <h3 className="card-title" style={{ borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem', marginBottom: '1rem' }}>Fundamentals</h3>
              <div className="cdp-market-info-grid" style={{ rowGap: '1.5rem' }}>
                <div className="mi-item">
                  <span className="mi-label">Sector</span>
                  <span className="mi-value" style={{ fontSize: '1rem' }}>{detail?.sector || '—'}</span>
                </div>
                <div className="mi-item">
                  <span className="mi-label">Volume</span>
                  <span className="mi-value">{detail?.volume ? detail.volume.toLocaleString() : '—'}</span>
                </div>
                <div className="mi-item">
                  <span className="mi-label">Shares Outstanding</span>
                  <span className="mi-value">{detail?.sharesOutstanding ? (detail.sharesOutstanding/1e9).toFixed(2) + 'B' : '—'}</span>
                </div>
                <div className="mi-item">
                  <span className="mi-label">Trailing EPS</span>
                  <span className="mi-value">{detail?.eps ? fmtIDR(detail.eps) : '—'}</span>
                </div>
                <div className="mi-item">
                  <span className="mi-label">Forward EPS</span>
                  <span className="mi-value">{detail?.epsForward ? fmtIDR(detail.epsForward) : '—'}</span>
                </div>
                <div className="mi-item">
                  <span className="mi-label">Div Rate (Annual)</span>
                  <span className="mi-value">{detail?.dividendRate ? fmtIDR(detail.dividendRate) : '—'}</span>
                </div>
              </div>
            </div>

          </div>
          
          {/* --- Algorithmic Trading Setup --- */}
          {analytics && (
            <TradingSignalCard 
              analytics={analytics} 
              assetName={symbol} 
              isSpotOnly={true} 
              formatter={fmtIDR} 
            />
          )}
        </div>

        {/* Analytics Sidebar */}
        <div className="tfd-sidebar">
          {analytics ? (
            <>
              {/* RSI Oscillator */}
              <div className="card tfd-analytics-card">
                <div className="tfd-analytics-header">
                  <h3 className="tfd-analytics-title">RSI Momentum (14D)</h3>
                  <p className="tfd-analytics-sub">Relative Strength Index identifies overbought ({'>'}70) or oversold ({'<'}30) conditions.</p>
                </div>
                <div className="rsi-track">
                  <div className="rsi-zones" />
                  <div className="rsi-marker" style={{ left: `${Math.min(100, Math.max(0, analytics.rsi))}%` }} />
                </div>
                <div className="rsi-labels">
                  <span>Oversold</span>
                  <span>Neutral</span>
                  <span>Overbought</span>
                </div>
                <div className={`rsi-value ${analytics.rsi > 70 ? 'negative' : analytics.rsi < 30 ? 'positive' : ''}`} style={{textAlign:'center'}}>
                  {analytics.rsi.toFixed(1)}
                  {analytics.rsi > 70 && <span style={{fontSize:'0.8rem', display:'block', color:'var(--red)'}}>Contrarian Sell Risk</span>}
                  {analytics.rsi < 30 && <span style={{fontSize:'0.8rem', display:'block', color:'var(--green)'}}>Contrarian Buy Setup</span>}
                </div>
              </div>

              {/* Trend Strength */}
              <div className="card tfd-analytics-card">
                <div className="tfd-analytics-header">
                  <h3 className="tfd-analytics-title">Trend Strength (SMA)</h3>
                  <p className="tfd-analytics-sub">Price position relative to 20-day and 50-day Simple Moving Averages.</p>
                </div>
                <div className="trend-grid">
                  <div className="trend-block">
                    <div className="trend-lbl">Price vs SMA-20</div>
                    <div className={`trend-val ${analytics.current > analytics.sma20 ? 'positive' : 'negative'}`}>
                      {analytics.current > analytics.sma20 ? 'BULLISH' : 'BEARISH'}
                    </div>
                  </div>
                  <div className="trend-block">
                    <div className="trend-lbl">Price vs SMA-50</div>
                    <div className={`trend-val ${analytics.current > analytics.sma50 ? 'positive' : 'negative'}`}>
                      {analytics.current > analytics.sma50 ? 'BULLISH' : 'BEARISH'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Volume Pressure */}
              <div className="card tfd-analytics-card">
                <div className="tfd-analytics-header">
                  <h3 className="tfd-analytics-title">Volume Pressure ({days}D)</h3>
                  <p className="tfd-analytics-sub">Accumulation vs Distribution based on daily volume profile.</p>
                </div>
                <div className="vol-bar">
                  <div className="vol-buy" style={{ width: `${analytics.upVolPct}%` }} />
                  <div className="vol-sell" style={{ width: `${100 - analytics.upVolPct}%` }} />
                </div>
                <div className="vol-stats">
                  <span className="positive">Buy Vol {analytics.upVolPct.toFixed(1)}%</span>
                  <span className="negative">Sell Vol {(100 - analytics.upVolPct).toFixed(1)}%</span>
                </div>
              </div>

              {/* Volatility */}
              <div className="card tfd-analytics-card">
                <div className="tfd-analytics-header">
                  <h3 className="tfd-analytics-title">Volatility (ATR)</h3>
                  <p className="tfd-analytics-sub">14-day Average True Range measures average daily price movement.</p>
                </div>
                <div className="atr-val" style={{textAlign:'center'}}>
                  {fmtIDR(analytics.atr)} / day
                </div>
              </div>
            </>
          ) : !loading && (
            <div className="card"><p className="cdp-muted">Not enough historical data to compute analytics.</p></div>
          )}
        </div>
      </div>
    </div>
  );
}
