import React, { useState, useEffect, useMemo } from 'react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { api } from '../services/api';
import TradingSignalCard from '../components/TradingSignalCard';
import './TradFiDetail.css';

const fmtPrice = (n, isGold = false) => n != null ? new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: isGold ? 2 : 4 }).format(n) : '—';

const CustomTooltip = ({ active, payload, label, isGold }) => {
  if (active && payload && payload.length) {
    return (
      <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', padding: '0.5rem', borderRadius: '4px' }}>
        <p style={{ margin: '0 0 0.25rem', color: 'var(--text-muted)', fontSize: '0.75rem' }}>{new Date(label).toLocaleDateString()}</p>
        <p style={{ margin: 0, fontWeight: 'bold', fontFamily: 'var(--font-mono)' }}>{fmtPrice(payload[0].value, isGold)}</p>
      </div>
    );
  }
  return null;
};

export default function ForexDetailPage({ pairId, onBack }) {
  const [detail, setDetail] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [days, setDays] = useState(30);

  const isGold = pairId?.includes('XAU') || pairId?.includes('XAG');

  useEffect(() => {
    if (!pairId) return;
    setLoading(true);
    
    // Fetch current quote and history in parallel
    Promise.all([
      api.getForexPair(pairId).catch(() => null),
      api.getForexHistory(pairId, days).catch(() => ({ data: [] }))
    ]).then(([detailRes, histRes]) => {
      // The API returns an array for getForexData if passed multiple, or object if single. 
      // Need to handle both. Actually our router for /api/forex/:pair returns a single object.
      if (detailRes && detailRes.data) {
        setDetail(detailRes.data);
      }
      if (histRes && Array.isArray(histRes.data)) {
        setHistory(histRes.data.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp)));
      }
      setLoading(false);
    });
  }, [pairId, days]);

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

    return { rsi, sma20, sma50, atr, current };
  }, [history]);

  if (!pairId) return null;

  const chartColor = detail?.changePercent >= 0 ? '#10b981' : '#ef4444';

  if (loading) return (
    <div className="page-wrapper">
      <div className="page-loading">
        <div className="page-loading-spinner" />
        <span>Loading {pairId} details...</span>
      </div>
    </div>
  );

  return (
    <div className="page-wrapper page-container tfd-page">
      <button className="cdp-back-btn" onClick={onBack}>← Back to Forex</button>

      <div className="tfd-header card">
        <div className="tfd-title" style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', alignItems: 'flex-start' }}>
          <h1 style={{ margin: 0 }}>{pairId}</h1>
          {isGold && <div style={{background:'var(--yellow)', color:'#000', padding:'2px 6px', borderRadius:'4px', fontSize:'0.75rem', fontWeight:'bold'}}>Commodity</div>}
        </div>
        <div className="tfd-price-block">
          <div className="tfd-price">{fmtPrice(detail?.price, isGold)}</div>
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
                      <linearGradient id="colorF" x1="0" y1="0" x2="0" y2="1">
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
                    <Tooltip content={<CustomTooltip isGold={isGold} />} />
                    <Area type="monotone" dataKey="price" stroke={chartColor} strokeWidth={2} fillOpacity={1} fill="url(#colorF)" />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>No historical data available</div>
              )}
            </div>
          </div>

          {/* Market Info Details */}
          <div className="card">
            <h3 className="card-title">Quote Details</h3>
            <div className="cdp-market-info-grid">
              <div className="mi-item">
                <span className="mi-label">Bid</span>
                <span className="mi-value">{detail?.bid ? fmtPrice(detail.bid, isGold) : '—'}</span>
              </div>
              <div className="mi-item">
                <span className="mi-label">Ask</span>
                <span className="mi-value">{detail?.ask ? fmtPrice(detail.ask, isGold) : '—'}</span>
              </div>
              <div className="mi-item">
                <span className="mi-label">Spread</span>
                <span className="mi-value" style={{color:'var(--yellow)'}}>
                  {detail?.ask && detail?.bid ? (detail.ask - detail.bid).toFixed(isGold ? 2 : 4) : '—'}
                </span>
              </div>
              <div className="mi-item">
                <span className="mi-label">Daily High</span>
                <span className="mi-value positive">{detail?.high ? fmtPrice(detail.high, isGold) : '—'}</span>
              </div>
              <div className="mi-item">
                <span className="mi-label">Daily Low</span>
                <span className="mi-value negative">{detail?.low ? fmtPrice(detail.low, isGold) : '—'}</span>
              </div>
            </div>
          </div>
          
          {/* --- Algorithmic Trading Setup --- */}
          {analytics && (
            <TradingSignalCard 
              analytics={analytics} 
              assetName={pairId} 
              isSpotOnly={false} 
              formatter={(val) => fmtPrice(val, isGold)} 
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

              {/* Volatility */}
              <div className="card tfd-analytics-card">
                <div className="tfd-analytics-header">
                  <h3 className="tfd-analytics-title">Volatility (ATR)</h3>
                  <p className="tfd-analytics-sub">14-day Average True Range measures average daily price movement.</p>
                </div>
                <div className="atr-val" style={{textAlign:'center'}}>
                  {fmtPrice(analytics.atr, isGold)} / day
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
