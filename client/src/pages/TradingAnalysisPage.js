import React, { useState, useEffect, useCallback } from 'react';
import {
  ComposedChart, AreaChart, Area, Line, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ReferenceLine
} from 'recharts';
import { api } from '../services/api';
import './TradingAnalysisPage.css';

const fmtIDR = (v) => v == null ? 'Rp —' : `Rp ${Math.round(v).toLocaleString('id-ID')}`;
const fmtVol = (v) => {
  if (!v) return '—';
  if (v >= 1e9) return `${(v / 1e9).toFixed(1)}B`;
  if (v >= 1e6) return `${(v / 1e6).toFixed(1)}M`;
  return `${(v / 1e3).toFixed(0)}K`;
};

const SIGNAL_COLOR = {
  'STRONG BUY': '#10b981', BUY: '#3b82f6', HOLD: '#f59e0b', SELL: '#f97316', 'STRONG SELL': '#ef4444'
};

const IDX_SECTORS = [
  'Finance','Mining','Energy','Agriculture','Property','Construction',
  'Technology','Healthcare','Consumer Goods','Automotive','Transportation',
  'Retail','Chemicals','Basic Materials','Telecommunications'
];

const TradingAnalysisPage = ({ symbol, onBack, onStockClick }) => {
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [currentSymbol, setCurrentSymbol] = useState(symbol || 'BBCA');
  const [searchInput, setSearchInput] = useState(symbol || 'BBCA');

  const loadAnalysis = useCallback(async () => {
    if (!currentSymbol) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.getTradingAnalysis(currentSymbol);
      setAnalysis(res.data);
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    } finally {
      setLoading(false);
    }
  }, [currentSymbol]);

  useEffect(() => { loadAnalysis(); }, [loadAnalysis]);

  const handleSearch = () => {
    const sym = searchInput.trim().toUpperCase().replace('.JK', '');
    if (sym) setCurrentSymbol(sym);
  };

  if (loading) return (
    <div className="page-wrapper">
      <div className="page-loading">
        <div className="page-loading-spinner" />
        <span>Analysing {currentSymbol}...</span>
      </div>
    </div>
  );

  const { stock, technicals, patterns = {}, trading, volume = {}, chartData = [] } = analysis || {};
  const signal = trading?.signal || {};
  const sigColor = SIGNAL_COLOR[signal.signal] || 'var(--text-muted)';

  // Last 80 data points for chart legibility
  const chartSlice = chartData.slice(-80);

  return (
    <div className="page-wrapper page-container tad-page">
      {/* Search Bar */}
      <div className="tad-search-bar">
        {onBack && (
          <button className="tad-back-btn" onClick={onBack}>← Back</button>
        )}
        <input
          className="tad-search-input"
          type="text"
          value={searchInput}
          onChange={e => setSearchInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleSearch()}
          placeholder="Enter symbol (e.g. BBCA, TLKM, ASII)"
        />
        <button className="tad-search-btn" onClick={handleSearch}>Analyse</button>
      </div>

      {error && (
        <div className="tad-error card">
          ⚠️ {error} — Try a different symbol or check your connection.
        </div>
      )}

      {analysis && stock && (
        <>
          {/* Header */}
          <div className="tad-header card">
            <div className="tad-stock-info">
              <div className="tad-title-row">
                <h1>{stock.symbol}</h1>
                <span className="tad-sector-badge">{stock.sector || 'IDX'}</span>
              </div>
              <p className="tad-company-name">{stock.name}</p>
              <div className="tad-price-row">
                <span className="tad-price">{fmtIDR(stock.price)}</span>
                <span className="tad-change" style={{ color: (stock.changePercent || 0) >= 0 ? 'var(--green)' : 'var(--red)' }}>
                  {(stock.changePercent || 0) >= 0 ? '▲' : '▼'} {Math.abs(stock.changePercent || 0).toFixed(2)}%
                </span>
              </div>
              <div className="tad-ohlcv">
                <span>O: {fmtIDR(stock.open)}</span>
                <span>H: {fmtIDR(stock.high)}</span>
                <span>L: {fmtIDR(stock.low)}</span>
                <span>Vol: {fmtVol(stock.volume)}</span>
                <span>MCap: {fmtVol(stock.marketCap)}</span>
              </div>
            </div>

            <div className="tad-signal-card" style={{ borderColor: sigColor }}>
              <div className="tad-signal-badge" style={{ background: sigColor }}>
                {signal.signal || 'N/A'}
              </div>
              <div className="tad-signal-meta">
                <div className="tad-score-bar">
                  <div className="tad-score-fill" style={{ width: `${Math.abs(signal.score || 0) * 10}%`, background: sigColor }} />
                </div>
                <div className="tad-signal-reasons">
                  {(signal.reasons || []).map((r, i) => (
                    <span key={i} className="tad-reason-tag">✓ {r}</span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Key Levels */}
          <div className="tad-levels-row">
            <div className="card tad-level-card resistance">
              <div className="tad-level-label">Resistance</div>
              <div className="tad-level-value">{fmtIDR(technicals?.supportResistance?.resistance)}</div>
            </div>
            <div className="card tad-level-card pivot">
              <div className="tad-level-label">Pivot Point</div>
              <div className="tad-level-value">{fmtIDR(technicals?.supportResistance?.pivot)}</div>
            </div>
            <div className="card tad-level-card support">
              <div className="tad-level-label">Support</div>
              <div className="tad-level-value">{fmtIDR(technicals?.supportResistance?.support)}</div>
            </div>
            <div className="card tad-level-card">
              <div className="tad-level-label">RSI (14)</div>
              <div className="tad-level-value" style={{
                color: (technicals?.rsi || 50) < 30 ? 'var(--green)' : (technicals?.rsi || 50) > 70 ? 'var(--red)' : 'var(--text-primary)'
              }}>
                {(technicals?.rsi || 0).toFixed(1)}
                <span className="tad-level-sub">
                  {technicals?.rsi < 30 ? ' Oversold' : technicals?.rsi > 70 ? ' Overbought' : ' Neutral'}
                </span>
              </div>
            </div>
            <div className="card tad-level-card">
              <div className="tad-level-label">MACD</div>
              <div className="tad-level-value" style={{ color: technicals?.macd?.bullish ? 'var(--green)' : 'var(--red)' }}>
                {technicals?.macd?.bullish ? '▲ Bullish' : '▼ Bearish'}
                <span className="tad-level-sub">{(technicals?.macd?.histogram || 0).toFixed(1)}</span>
              </div>
            </div>
          </div>

          {/* Price & MA Chart */}
          {chartSlice.length > 0 && (
            <div className="card tad-chart-card">
              <h3 className="card-title">Price Action & Moving Averages</h3>
              <ResponsiveContainer width="100%" height={320}>
                <ComposedChart data={chartSlice} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                  <defs>
                    <linearGradient id="priceGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} interval="preserveStartEnd" />
                  <YAxis
                    tickFormatter={v => `${(v / 1000).toFixed(0)}k`}
                    tick={{ fontSize: 10, fill: 'var(--text-muted)' }}
                    width={55}
                  />
                  <Tooltip
                    formatter={(v, name) => [fmtIDR(v), name]}
                    contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8 }}
                    labelStyle={{ color: 'var(--text-muted)' }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Area type="monotone" dataKey="price" name="Price" stroke="#3b82f6" fill="url(#priceGrad)" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="ma20" name="MA20" stroke="#f59e0b" strokeWidth={1.5} dot={false} connectNulls />
                  <Line type="monotone" dataKey="ma50" name="MA50" stroke="#ef4444" strokeWidth={1.5} dot={false} connectNulls />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* RSI Chart + Volume Chart side by side */}
          <div className="tad-two-col">
            {chartSlice.length > 0 && (
              <div className="card tad-chart-card">
                <h3 className="card-title">RSI (14) — Momentum</h3>
                <ResponsiveContainer width="100%" height={160}>
                  <AreaChart data={chartSlice.filter(d => d.rsi != null)} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                    <defs>
                      <linearGradient id="rsiGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis dataKey="date" tick={{ fontSize: 9, fill: 'var(--text-muted)' }} interval="preserveStartEnd" />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 9, fill: 'var(--text-muted)' }} width={30} />
                    <Tooltip contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8 }} />
                    <ReferenceLine y={70} stroke="#ef4444" strokeDasharray="4 2" label={{ value: 'OB 70', fill: '#ef4444', fontSize: 9 }} />
                    <ReferenceLine y={30} stroke="#10b981" strokeDasharray="4 2" label={{ value: 'OS 30', fill: '#10b981', fontSize: 9 }} />
                    <Area type="monotone" dataKey="rsi" name="RSI" stroke="#8b5cf6" fill="url(#rsiGrad)" strokeWidth={2} dot={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}

            {chartSlice.length > 0 && (
              <div className="card tad-chart-card">
                <h3 className="card-title">Volume</h3>
                <ResponsiveContainer width="100%" height={160}>
                  <BarChart data={chartSlice} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis dataKey="date" tick={{ fontSize: 9, fill: 'var(--text-muted)' }} interval="preserveStartEnd" />
                    <YAxis tickFormatter={v => `${(v / 1e6).toFixed(0)}M`} tick={{ fontSize: 9, fill: 'var(--text-muted)' }} width={40} />
                    <Tooltip formatter={v => fmtVol(v)} contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8 }} />
                    <Bar dataKey="volume" name="Volume" fill="#3b82f6" opacity={0.7} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Trade Setup */}
          {trading?.setup && (
            <div className="card">
              <h3 className="card-title">Risk / Reward Scenarios</h3>
              <div className="tad-scenarios">
                {trading.setup.scenarios?.map((sc, i) => {
                  const rr = parseFloat(sc.riskRewardRatio);
                  return (
                    <div key={i} className="tad-scenario-card">
                      <div className="tad-sc-name">{sc.scenario}</div>
                      <div className="tad-sc-grid">
                        <div><span>Entry</span><strong>{fmtIDR(stock.price)}</strong></div>
                        <div><span>Stop Loss</span><strong style={{ color: 'var(--red)' }}>{fmtIDR(sc.stopLoss)}</strong></div>
                        <div><span>Target</span><strong style={{ color: 'var(--green)' }}>{fmtIDR(sc.target)}</strong></div>
                        <div><span>R:R</span><strong style={{ color: rr >= 2 ? 'var(--green)' : rr >= 1 ? 'var(--yellow)' : 'var(--red)' }}>1 : {rr}</strong></div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Volume Analysis */}
          {volume && (
            <div className="card">
              <h3 className="card-title">Volume Analysis</h3>
              <div className="tad-vol-grid">
                <div className="tad-vol-item"><span>Current Volume</span><strong>{fmtVol(volume.currentVolume)}</strong></div>
                <div className="tad-vol-item"><span>20-day Average</span><strong>{fmtVol(volume.avgVolume)}</strong></div>
                <div className="tad-vol-item">
                  <span>Vol Ratio</span>
                  <strong style={{ color: volume.volumeRatio > 1.5 ? 'var(--green)' : 'var(--text-primary)' }}>
                    {(volume.volumeRatio || 0).toFixed(2)}×
                  </strong>
                </div>
                <div className="tad-vol-item">
                  <span>Trend</span>
                  <strong style={{ color: volume.volumeTrend === 'Increasing' ? 'var(--green)' : 'var(--text-muted)' }}>
                    {volume.volumeTrend || '—'}
                  </strong>
                </div>
              </div>
            </div>
          )}

          {/* Patterns */}
          {patterns?.detected?.length > 0 && (
            <div className="card">
              <h3 className="card-title">Detected Patterns</h3>
              <div className="tad-patterns">
                {patterns.detected.map((p, i) => (
                  <div key={i} className={`tad-pattern-badge ${p.type}`}>
                    {p.name}
                    {p.strength && <span className="tad-pattern-str">{p.strength}</span>}
                  </div>
                ))}
              </div>
              {patterns.sentiment && (
                <p className="tad-pattern-sentiment">
                  Overall Sentiment: <strong style={{ color: patterns.sentiment.toLowerCase().includes('bull') ? 'var(--green)' : patterns.sentiment.toLowerCase().includes('bear') ? 'var(--red)' : 'var(--text-muted)' }}>{patterns.sentiment}</strong>
                </p>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default TradingAnalysisPage;
