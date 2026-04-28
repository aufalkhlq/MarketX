import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import './StockScreenerPage.css';

const fmtIDR = (v) => v == null ? '—' : `Rp ${Math.round(v).toLocaleString('id-ID')}`;
const fmtVol = (v) => {
  if (!v) return '—';
  if (v >= 1e9) return `${(v / 1e9).toFixed(1)}B`;
  if (v >= 1e6) return `${(v / 1e6).toFixed(1)}M`;
  return `${(v / 1e3).toFixed(0)}K`;
};

const IDX_SECTORS = [
  'Finance', 'Mining', 'Energy', 'Agriculture', 'Property', 'Construction',
  'Technology', 'Healthcare', 'Consumer Goods', 'Automotive', 'Transportation',
  'Retail', 'Chemicals', 'Basic Materials', 'Telecommunications'
];

const SIGNAL_COLOR = {
  'STRONG BUY': '#10b981', BUY: '#3b82f6', HOLD: '#f59e0b', SELL: '#f97316', 'STRONG SELL': '#ef4444'
};
const SCORE_BG = (s) => {
  if (s >= 8) return 'rgba(16,185,129,0.2)';
  if (s >= 6) return 'rgba(59,130,246,0.2)';
  if (s >= 4) return 'rgba(245,158,11,0.2)';
  return 'rgba(239,68,68,0.15)';
};

const StockScreenerPage = ({ onStockClick }) => {
  const [stocks, setStocks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [sortField, setSortField] = useState('signalScore');
  const [sortDir, setSortDir] = useState('desc');

  const [filters, setFilters] = useState({
    minScore: 4,
    rsiRange: [0, 100],
    minVolume: 500000,
    sector: '',
    trend: ''
  });

  useEffect(() => { loadScreens(); }, []);

  const loadScreens = async (f = filters) => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.screenStocks({
        minScore: f.minScore,
        rsiRange: f.rsiRange,
        minVolume: f.minVolume,
        sector: f.sector,
        trend: f.trend,
      });
      setStocks(response.data.stocks || []);
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    } finally {
      setLoading(false);
    }
  };

  const set = (field, value) => setFilters(f => ({ ...f, [field]: value }));

  const getRSILabel = (rsi) => {
    if (!rsi) return { label: 'N/A', color: 'var(--text-muted)' };
    if (rsi < 30) return { label: `${rsi.toFixed(1)} (OS)`, color: 'var(--green)' };
    if (rsi > 70) return { label: `${rsi.toFixed(1)} (OB)`, color: 'var(--red)' };
    return { label: rsi.toFixed(1), color: 'var(--text-secondary)' };
  };

  const handleSort = (field) => {
    if (sortField === field) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortField(field); setSortDir('desc'); }
  };

  const sorted = [...stocks].sort((a, b) => {
    const av = a[sortField] ?? 0, bv = b[sortField] ?? 0;
    return sortDir === 'asc' ? av - bv : bv - av;
  });

  const SortTh = ({ field, children }) => (
    <th onClick={() => handleSort(field)} className="sortable-th">
      {children} {sortField === field ? (sortDir === 'asc' ? '↑' : '↓') : '⇅'}
    </th>
  );

  return (
    <div className="page-wrapper page-container scr-page">
      {/* Header */}
      <div className="scr-header">
        <div>
          <h1 className="scr-title">Stock Screener</h1>
          <p className="scr-subtitle">IDX stocks filtered by technical criteria — click any row to open full analysis</p>
        </div>
        <button className="scr-refresh-btn" onClick={() => loadScreens()} disabled={loading}>
          {loading ? '⏳ Scanning...' : '🔍 Run Screen'}
        </button>
      </div>

      {/* Filter Panel */}
      <div className="card scr-filters">
        <div className="scr-filter-grid">

          <div className="scr-filter-group">
            <label>Min Signal Score</label>
            <div className="scr-slider-row">
              <input type="range" min={1} max={10} value={filters.minScore}
                onChange={e => set('minScore', +e.target.value)} />
              <span className="scr-slider-val">{filters.minScore}/10</span>
            </div>
          </div>

          <div className="scr-filter-group">
            <label>RSI Min</label>
            <input type="number" min={0} max={100} value={filters.rsiRange[0]}
              className="scr-num-input"
              onChange={e => set('rsiRange', [+e.target.value, filters.rsiRange[1]])} />
          </div>

          <div className="scr-filter-group">
            <label>RSI Max</label>
            <input type="number" min={0} max={100} value={filters.rsiRange[1]}
              className="scr-num-input"
              onChange={e => set('rsiRange', [filters.rsiRange[0], +e.target.value])} />
          </div>

          <div className="scr-filter-group">
            <label>Min Volume</label>
            <select className="scr-select" value={filters.minVolume}
              onChange={e => set('minVolume', +e.target.value)}>
              <option value={0}>Any</option>
              <option value={500000}>500K+</option>
              <option value={1000000}>1M+</option>
              <option value={5000000}>5M+</option>
              <option value={10000000}>10M+</option>
            </select>
          </div>

          <div className="scr-filter-group">
            <label>Sector</label>
            <select className="scr-select" value={filters.sector}
              onChange={e => set('sector', e.target.value)}>
              <option value="">All Sectors</option>
              {IDX_SECTORS.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>

          <div className="scr-filter-group">
            <label>Trend</label>
            <select className="scr-select" value={filters.trend}
              onChange={e => set('trend', e.target.value)}>
              <option value="">All Trends</option>
              <option value="up">Uptrend</option>
              <option value="down">Downtrend</option>
            </select>
          </div>

        </div>
        <button className="scr-apply-btn" onClick={() => loadScreens()} disabled={loading}>
          Apply Filters
        </button>
      </div>

      {/* Error */}
      {error && <div className="scr-error">⚠️ {error}</div>}

      {/* Stats row */}
      {!loading && stocks.length > 0 && (
        <div className="scr-stats-row">
          <div className="scr-stat">
            <span>Results</span><strong>{stocks.length}</strong>
          </div>
          <div className="scr-stat">
            <span>Buy Signals</span>
            <strong style={{ color: 'var(--green)' }}>
              {stocks.filter(s => s.signal?.includes('BUY')).length}
            </strong>
          </div>
          <div className="scr-stat">
            <span>Sell Signals</span>
            <strong style={{ color: 'var(--red)' }}>
              {stocks.filter(s => s.signal?.includes('SELL')).length}
            </strong>
          </div>
          <div className="scr-stat">
            <span>Avg RSI</span>
            <strong>{(stocks.reduce((s, x) => s + (x.rsi || 50), 0) / stocks.length).toFixed(1)}</strong>
          </div>
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="page-loading">
          <div className="page-loading-spinner" />
          <span>Scanning liquid IDX stocks...</span>
        </div>
      )}

      {/* Table */}
      {!loading && sorted.length > 0 && (
        <div className="card scr-table-container">
          <table className="scr-table">
            <thead>
              <tr>
                <th>Symbol</th>
                <th>Name</th>
                <th>Sector</th>
                <SortTh field="price">Price</SortTh>
                <SortTh field="changePercent">Change</SortTh>
                <SortTh field="rsi">RSI</SortTh>
                <th>Signal</th>
                <SortTh field="signalScore">Score</SortTh>
                <SortTh field="volume">Volume</SortTh>
                <th>MA20</th>
                <th>MA50</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map(stock => {
                const rsiInfo = getRSILabel(stock.rsi);
                return (
                  <tr key={stock.symbol} className="scr-row"
                    onClick={() => onStockClick && onStockClick(stock.symbol)}>
                    <td className="scr-symbol">{stock.symbol}</td>
                    <td className="scr-name">{stock.name}</td>
                    <td><span className="scr-sector-tag">{stock.sector || '—'}</span></td>
                    <td className="scr-price">{fmtIDR(stock.price)}</td>
                    <td className={stock.changePercent >= 0 ? 'scr-pos' : 'scr-neg'}>
                      {stock.changePercent >= 0 ? '+' : ''}{(stock.changePercent || 0).toFixed(2)}%
                    </td>
                    <td style={{ color: rsiInfo.color, fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                      {rsiInfo.label}
                    </td>
                    <td>
                      <span className="scr-signal-badge"
                        style={{ background: SIGNAL_COLOR[stock.signal] + '25', color: SIGNAL_COLOR[stock.signal], borderColor: SIGNAL_COLOR[stock.signal] + '60' }}>
                        {stock.signal || 'HOLD'}
                      </span>
                    </td>
                    <td>
                      <div className="scr-score-chip" style={{ background: SCORE_BG(stock.signalScore) }}>
                        {(stock.signalScore || 5).toFixed(1)}
                      </div>
                    </td>
                    <td className="scr-vol">{fmtVol(stock.volume)}</td>
                    <td className="scr-ma">{fmtIDR(stock.ma20)}</td>
                    <td className="scr-ma">{fmtIDR(stock.ma50)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {!loading && sorted.length === 0 && !error && (
        <div className="scr-empty card">
          <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>🔍</div>
          <p>No stocks match your criteria.</p>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Try lowering the Min Score or broadening the RSI range.</p>
        </div>
      )}
    </div>
  );
};

export default StockScreenerPage;
