import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip } from 'recharts';
import { api } from '../services/api';
import './StocksPage.css';

const fmtRp = (n) => {
  if (n == null) return '—';
  if (n >= 1e12) return `Rp ${(n/1e12).toFixed(2)}T`;
  if (n >= 1e9)  return `Rp ${(n/1e9).toFixed(2)}B`;
  if (n >= 1e6)  return `Rp ${(n/1e6).toFixed(2)}M`;
  return `Rp ${n.toLocaleString('id-ID')}`;
};

const getCapTier = (marketCap) => {
  if (!marketCap) return null;
  if (marketCap >= 100e12)  return { label: 'Large', color: 'badge-green' };
  if (marketCap >= 10e12)   return { label: 'Mid',   color: 'badge-blue' };
  return                           { label: 'Small',  color: 'badge-yellow' };
};

/* ── Sector Heatmap ── */
function SectorHeatmap({ stocks }) {
  const sectorMap = useMemo(() => {
    const map = {};
    stocks.forEach(s => {
      if (!s.sector) return;
      if (!map[s.sector]) map[s.sector] = { total: 0, count: 0 };
      map[s.sector].total += s.changePercent || 0;
      map[s.sector].count += 1;
    });
    return Object.entries(map).map(([name, d]) => ({ name, avg: d.total / d.count }))
      .sort((a, b) => b.avg - a.avg);
  }, [stocks]);

  if (sectorMap.length === 0) return null;

  const getHeatColor = (avg) => {
    if (avg >  2) return { bg: 'rgba(16,185,129,0.25)', border: 'rgba(16,185,129,0.5)', text: '#10b981' };
    if (avg >  0) return { bg: 'rgba(16,185,129,0.1)',  border: 'rgba(16,185,129,0.25)', text: '#10b981' };
    if (avg > -2) return { bg: 'rgba(239,68,68,0.1)',   border: 'rgba(239,68,68,0.25)',  text: '#ef4444' };
    return               { bg: 'rgba(239,68,68,0.25)',  border: 'rgba(239,68,68,0.5)',   text: '#ef4444' };
  };

  return (
    <div className="sector-heatmap">
      {sectorMap.map(({ name, avg }) => {
        const col = getHeatColor(avg);
        return (
          <div
            key={name}
            className="sector-chip"
            style={{ background: col.bg, borderColor: col.border, color: col.text }}
            title={`${name}: avg ${avg.toFixed(2)}%`}
          >
            <span className="sc-name">{name}</span>
            <span className="sc-val">{avg >= 0 ? '+' : ''}{avg.toFixed(2)}%</span>
          </div>
        );
      })}
    </div>
  );
}

/* ── IHSG Overview Card ── */
function IHSGCard({ overview }) {
  if (!overview) return null;
  const isUp = (overview.change ?? 0) >= 0;
  return (
    <div className={`ihsg-card ${isUp ? 'ihsg-up' : 'ihsg-down'}`}>
      <div className="ihsg-left">
        <div className="ihsg-index-name">{overview.index}</div>
        <div className="ihsg-value">{overview.currentValue?.toLocaleString('en-US', { minimumFractionDigits: 2 })}</div>
        <div className={`ihsg-change ${isUp ? 'positive' : 'negative'}`}>
          {isUp ? '▲' : '▼'} {Math.abs(overview.change || 0).toFixed(2)} ({overview.changePercent?.toFixed(2)}%)
        </div>
      </div>
      {overview.history && overview.history.length > 0 && (
        <div className="ihsg-middle-chart">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={overview.history}>
              <defs>
                <linearGradient id="colorIHSG" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={isUp ? '#10b981' : '#ef4444'} stopOpacity={0.4}/>
                  <stop offset="95%" stopColor={isUp ? '#10b981' : '#ef4444'} stopOpacity={0}/>
                </linearGradient>
              </defs>
              <XAxis dataKey="timestamp" hide={true} />
              <YAxis domain={['auto', 'auto']} hide={true} />
              <Tooltip
                contentStyle={{ background: '#111827', border: '1px solid #374151', borderRadius: '8px' }}
                itemStyle={{ color: '#f3f4f6' }}
                labelStyle={{ display: 'none' }}
                formatter={(value) => [value.toLocaleString('en-US', { minimumFractionDigits: 2 }), 'Index']}
              />
              <Area 
                type="monotone" 
                dataKey="price" 
                stroke={isUp ? '#10b981' : '#ef4444'} 
                strokeWidth={2} 
                fill="url(#colorIHSG)" 
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
      <div className="ihsg-right">
        <div className="ihsg-stat">
          <span className="ihsg-stat-label">Volume</span>
          <span className="ihsg-stat-val">{overview.volume ? `${(overview.volume/1e9).toFixed(1)}B` : '—'}</span>
        </div>
        <div className="ihsg-stat">
          <span className="ihsg-stat-label">Value</span>
          <span className="ihsg-stat-val">{overview.value ? fmtRp(overview.value) : '—'}</span>
        </div>
        <div className="ihsg-stat">
          <span className="ihsg-stat-label">Freq</span>
          <span className="ihsg-stat-val">{overview.frequency ? `${(overview.frequency/1000).toFixed(0)}K` : '—'}</span>
        </div>
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════ */
export default function StocksPage({ onStockClick }) {
  const [overview, setOverview] = useState(null);
  const [stocks, setStocks]     = useState([]);
  const [loading, setLoading]   = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError]       = useState(null);
  const [search, setSearch]     = useState('');

  const [sortConfig, setSortConfig] = useState({ key: 'marketCap', direction: 'desc' });
  const [currentPage, setCurrentPage] = useState(1);
  const [boardFilter, setBoardFilter] = useState('All');
  const [sectorFilter, setSectorFilter] = useState('All');
  const itemsPerPage = 50;

  const requestSort = (key) => {
    let direction = 'desc';
    if (sortConfig.key === key && sortConfig.direction === 'desc') {
      direction = 'asc';
    }
    setSortConfig({ key, direction });
  };

  const boards = useMemo(() => ['All', ...new Set(stocks.map(s => s.board).filter(Boolean))], [stocks]);
  const sectors = useMemo(() => ['All', ...new Set(stocks.map(s => s.sector).filter(Boolean))], [stocks]);

  const fetchData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true); else setLoading(true);
    try {
      const [overviewRes, stocksRes] = await Promise.all([
        api.getIDMarketOverview(),
        api.getIDTopStocks(9999)
      ]);
      setOverview(overviewRes.data);
      setStocks(stocksRes.data);
      setError(null);
    } catch (err) {
      setError('Failed to fetch Indonesian stock data');
      console.error(err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const filtered = useMemo(() => {
    let result = stocks;

    if (boardFilter !== 'All') result = result.filter(s => s.board === boardFilter);
    if (sectorFilter !== 'All') result = result.filter(s => s.sector === sectorFilter);

    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(s =>
        s.symbol?.toLowerCase().includes(q) ||
        s.name?.toLowerCase().includes(q) ||
        s.sector?.toLowerCase().includes(q) ||
        s.board?.toLowerCase().includes(q)
      );
    }

    if (sortConfig.key) {
      result = [...result].sort((a, b) => {
        let valA = a[sortConfig.key];
        let valB = b[sortConfig.key];
        
        if (valA == null) valA = '';
        if (valB == null) valB = '';

        if (valA < valB) return sortConfig.direction === 'asc' ? -1 : 1;
        if (valA > valB) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
      });
    }

    return result;
  }, [stocks, search, boardFilter, sectorFilter, sortConfig]);

  const totalPages = Math.ceil(filtered.length / itemsPerPage) || 1;
  const paginated = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filtered.slice(start, start + itemsPerPage);
  }, [filtered, currentPage]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, boardFilter, sectorFilter, sortConfig]);

  if (loading) return (
    <div className="page-wrapper">
      <div className="page-loading">
        <div className="page-loading-spinner" />
        <span>Loading Indonesian stocks…</span>
      </div>
    </div>
  );

  return (
    <div className="page-wrapper page-container">
      {/* Header */}
      <div className="page-header">
        <div className="page-title">
          <div className="title-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/>
              <polyline points="16 7 22 7 22 13"/>
            </svg>
          </div>
          <div>
            <h2>IDX Stocks</h2>
            <p className="page-subtitle">Bursa Efek Indonesia — All Listed Stocks</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <select 
            className="search-input" 
            style={{ width: 'auto', paddingRight: '2rem' }}
            value={boardFilter} 
            onChange={e => setBoardFilter(e.target.value)}
          >
            {boards.map(b => <option key={b} value={b}>{b === 'All' ? 'All Boards' : b}</option>)}
          </select>
          <select 
            className="search-input" 
            style={{ width: 'auto', paddingRight: '2rem' }}
            value={sectorFilter} 
            onChange={e => setSectorFilter(e.target.value)}
          >
            {sectors.map(s => <option key={s} value={s}>{s === 'All' ? 'All Sectors' : s}</option>)}
          </select>
          <div className="search-wrap">
            <svg className="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <input
              type="text"
              className="search-input"
              placeholder="Filter stocks…"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <button className={`btn btn-ghost ${refreshing ? 'spinning' : ''}`} onClick={() => fetchData(true)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="23 4 23 10 17 10"/>
              <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
            </svg>
            Refresh
          </button>
        </div>
      </div>

      {error && <div className="error-banner">⚠ {error}</div>}

      {/* IHSG Overview */}
      <IHSGCard overview={overview} />

      {/* Sector Heatmap */}
      {stocks.length > 0 && (
        <div style={{ marginBottom: '1.5rem' }}>
          <div className="section-label" style={{ marginBottom: '0.75rem' }}>Sector Performance</div>
          <SectorHeatmap stocks={stocks} />
        </div>
      )}

      {/* Table */}
      <div className="table-shell">
        <table className="data-table stocks-table">
          <thead>
            <tr>
              <th>#</th>
              <th onClick={() => requestSort('symbol')} style={{ cursor: 'pointer' }}>Symbol {sortConfig.key === 'symbol' ? (sortConfig.direction === 'asc' ? '↑' : '↓') : ''}</th>
              <th onClick={() => requestSort('name')} style={{ cursor: 'pointer' }}>Company {sortConfig.key === 'name' ? (sortConfig.direction === 'asc' ? '↑' : '↓') : ''}</th>
              <th onClick={() => requestSort('sector')} style={{ cursor: 'pointer' }}>Sector {sortConfig.key === 'sector' ? (sortConfig.direction === 'asc' ? '↑' : '↓') : ''}</th>
              <th onClick={() => requestSort('board')} style={{ cursor: 'pointer' }}>Board {sortConfig.key === 'board' ? (sortConfig.direction === 'asc' ? '↑' : '↓') : ''}</th>
              <th onClick={() => requestSort('price')} style={{ textAlign: 'right', cursor: 'pointer' }}>Price (Rp) {sortConfig.key === 'price' ? (sortConfig.direction === 'asc' ? '↑' : '↓') : ''}</th>
              <th onClick={() => requestSort('changePercent')} style={{ textAlign: 'right', cursor: 'pointer' }}>Change {sortConfig.key === 'changePercent' ? (sortConfig.direction === 'asc' ? '↑' : '↓') : ''}</th>
              <th onClick={() => requestSort('volume')} style={{ textAlign: 'right', cursor: 'pointer' }}>Volume {sortConfig.key === 'volume' ? (sortConfig.direction === 'asc' ? '↑' : '↓') : ''}</th>
              <th onClick={() => requestSort('marketCap')} style={{ textAlign: 'right', cursor: 'pointer' }}>Market Cap {sortConfig.key === 'marketCap' ? (sortConfig.direction === 'asc' ? '↑' : '↓') : ''}</th>
              <th onClick={() => requestSort('pe')} style={{ textAlign: 'right', cursor: 'pointer' }}>P/E {sortConfig.key === 'pe' ? (sortConfig.direction === 'asc' ? '↑' : '↓') : ''}</th>
              <th onClick={() => requestSort('pb')} style={{ textAlign: 'right', cursor: 'pointer' }}>P/B {sortConfig.key === 'pb' ? (sortConfig.direction === 'asc' ? '↑' : '↓') : ''}</th>
              <th onClick={() => requestSort('eps')} style={{ textAlign: 'right', cursor: 'pointer' }}>EPS (Rp) {sortConfig.key === 'eps' ? (sortConfig.direction === 'asc' ? '↑' : '↓') : ''}</th>
              <th onClick={() => requestSort('dividend')} style={{ textAlign: 'right', cursor: 'pointer' }}>Yield {sortConfig.key === 'dividend' ? (sortConfig.direction === 'asc' ? '↑' : '↓') : ''}</th>
              <th style={{ textAlign: 'center' }}>52w Range (Rp)</th>
              <th>Tier</th>
            </tr>
          </thead>
          <tbody>
            {paginated.length === 0 ? (
              <tr><td colSpan="15" style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
                No stocks match your search
              </td></tr>
            ) : paginated.map((stock, i) => {
              const isUp = (stock.change ?? 0) >= 0;
              const tier = getCapTier(stock.marketCap);
              const rank = (currentPage - 1) * itemsPerPage + i + 1;
              return (
                <tr key={stock.symbol} onClick={() => onStockClick && onStockClick(stock.symbol)} style={{cursor: 'pointer'}}>
                  <td style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', fontSize: '0.78rem', width: 40 }}>{rank}</td>
                  <td>
                    <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '0.9rem', color: 'var(--accent-bright)' }}>
                      {stock.symbol}
                    </span>
                  </td>
                  <td style={{ fontWeight: 500, color: 'var(--text-primary)', maxWidth: 200 }}>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }}>
                      {stock.name}
                    </span>
                  </td>
                  <td>
                    {stock.sector && stock.sector !== 'Unknown' ? (
                      <span className="badge badge-accent" style={{ fontSize: '0.65rem' }}>{stock.sector}</span>
                    ) : <span style={{ color: 'var(--text-muted)' }}>—</span>}
                  </td>
                  <td>
                    {stock.board ? (
                      <span className="badge badge-outline" style={{ fontSize: '0.65rem', color: 'var(--text-secondary)' }}>{stock.board}</span>
                    ) : <span style={{ color: 'var(--text-muted)' }}>—</span>}
                  </td>
                  <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 600, color: 'var(--text-primary)' }}>
                    {stock.price?.toLocaleString('id-ID') ?? '—'}
                  </td>
                  <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700, color: isUp ? 'var(--green)' : 'var(--red)' }}>
                    <div>{isUp ? '▲' : '▼'} {Math.abs(stock.change || 0).toFixed(0)}</div>
                    <div style={{ fontSize: '0.72rem', opacity: 0.9 }}>({(typeof stock.changePercent === 'number' ? stock.changePercent.toFixed(2) : '—')}%)</div>
                  </td>
                  <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                    {stock.volume ? `${(stock.volume/1e6).toFixed(1)}M` : '—'}
                  </td>
                  <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                    {fmtRp(stock.marketCap)}
                  </td>
                  <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontSize: '0.82rem', color: (typeof stock.pe === 'number' && isFinite(stock.pe)) ? 'var(--text-secondary)' : 'var(--text-muted)' }}>
                    {(typeof stock.pe === 'number' && isFinite(stock.pe)) ? stock.pe.toFixed(1) : '—'}
                  </td>
                  <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontSize: '0.82rem', color: (typeof stock.pb === 'number' && isFinite(stock.pb)) ? 'var(--text-secondary)' : 'var(--text-muted)' }}>
                    {(typeof stock.pb === 'number' && isFinite(stock.pb)) ? stock.pb.toFixed(2) : '—'}
                  </td>
                  <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                    {(typeof stock.eps === 'number' && isFinite(stock.eps)) ? stock.eps.toLocaleString('id-ID', { maximumFractionDigits: 0 }) : '—'}
                  </td>
                  <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                    {stock.dividend ? `${stock.dividend}%` : '—'}
                  </td>
                  <td style={{ textAlign: 'center', fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    {stock.low52week && stock.high52week ? (
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                        <span>{stock.low52week.toLocaleString('id-ID')}</span>
                        <span style={{ fontSize: '0.65rem', opacity: 0.5 }}>to</span>
                        <span>{stock.high52week.toLocaleString('id-ID')}</span>
                      </div>
                    ) : '—'}
                  </td>
                  <td>
                    {tier ? <span className={`badge ${tier.color}`} style={{ fontSize: '0.65rem' }}>{tier.label}</span> : '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        
        {totalPages > 1 && (
          <div className="pagination-controls" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '1rem', gap: '1rem', borderTop: '1px solid var(--border)' }}>
            <button 
              className="btn btn-ghost" 
              disabled={currentPage === 1}
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
            >
              Previous
            </button>
            <span style={{ color: 'var(--text-secondary)' }}>Page {currentPage} of {totalPages}</span>
            <button 
              className="btn btn-ghost" 
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
            >
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
