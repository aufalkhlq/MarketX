import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { api, socket } from '../services/api';
import './CryptoPage.css';

/* ── helpers ── */
const fmtUSD = (n) => {
  if (n == null) return '—';
  if (n >= 1e12) return `$${(n/1e12).toFixed(2)}T`;
  if (n >= 1e9)  return `$${(n/1e9).toFixed(2)}B`;
  if (n >= 1e6)  return `$${(n/1e6).toFixed(2)}M`;
  return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
};

const fmtPrice = (n) => {
  if (n == null) return '—';
  if (n >= 1000)  return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (n >= 1)     return `$${n.toFixed(4)}`;
  return `$${n.toFixed(6)}`;
};

/* ── Inline SVG Sparkline ── */
function Sparkline({ data, positive, width = 80, height = 28 }) {
  if (!data || data.length < 2) return <div className="spark-placeholder" style={{ width, height }} />;
  const w = width, h = height;
  const min = Math.min(...data), max = Math.max(...data);
  const range = max - min || 1;
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * w;
    const y = h - ((v - min) / range) * (h - 4) - 2;
    return `${x},${y}`;
  });
  const color = positive ? '#10b981' : '#ef4444';
  const path  = `M ${pts.join(' L ')}`;
  const fill  = `${path} L ${w},${h + 2} L 0,${h + 2} Z`;
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="sparkline-svg">
      <defs>
        <linearGradient id={`sg-${positive ? 'g' : 'r'}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.35" />
          <stop offset="100%" stopColor={color} stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <path d={fill} fill={`url(#sg-${positive ? 'g' : 'r'})`} />
      <path d={path} stroke={color} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/* ── Change Cell ── */
function ChangeCell({ val }) {
  if (val == null) return <td className="td-change">—</td>;
  const pos = val >= 0;
  return (
    <td className={`td-change ${pos ? 'positive' : 'negative'}`}>
      {pos ? '▲' : '▼'} {Math.abs(val).toFixed(2)}%
    </td>
  );
}

/* ── ATH Distance ── */
function AthPct({ price, ath }) {
  if (!price || !ath) return <td style={{ color: 'var(--text-muted)' }}>—</td>;
  const pct = ((price - ath) / ath) * 100;
  return (
    <td className="td-mono" style={{ color: 'var(--red)', fontSize: '0.8rem' }}>
      {pct.toFixed(1)}%
    </td>
  );
}

/* ── Sort icon ── */
function SortIcon({ col, sortKey, sortDir }) {
  if (col !== sortKey) return <span className="sort-icon sort-inactive">⇅</span>;
  return <span className="sort-icon">{sortDir === 'asc' ? '▲' : '▼'}</span>;
}

/* ── Crypto Detail Modal ── */


/* ── Market Overview Bar ── */
function MarketBar({ coins }) {
  const totalMcap = coins.reduce((s, c) => s + (c.marketCap || 0), 0);
  const totalVol  = coins.reduce((s, c) => s + (c.volume24h || 0), 0);
  const avg24h    = coins.reduce((s, c) => s + (c.priceChange24h || 0), 0) / (coins.length || 1);
  const advancers = coins.filter(c => c.priceChange24h >= 0).length;

  return (
    <div className="market-bar">
      <div className="market-bar-item">
        <span className="mb-label">Market Cap</span>
        <span className="mb-value">{fmtUSD(totalMcap)}</span>
      </div>
      <div className="market-bar-sep" />
      <div className="market-bar-item">
        <span className="mb-label">24h Volume</span>
        <span className="mb-value">{fmtUSD(totalVol)}</span>
      </div>
      <div className="market-bar-sep" />
      <div className="market-bar-item">
        <span className="mb-label">Avg 24h</span>
        <span className={`mb-value ${avg24h >= 0 ? 'positive' : 'negative'}`}>
          {avg24h >= 0 ? '▲' : '▼'} {Math.abs(avg24h).toFixed(2)}%
        </span>
      </div>
      <div className="market-bar-sep" />
      <div className="market-bar-item">
        <span className="mb-label">Advancers</span>
        <span className="mb-value">
          <span className="positive">{advancers}</span>
          <span style={{ color: 'var(--text-muted)' }}> / {coins.length}</span>
        </span>
      </div>
    </div>
  );
}

/* ── Live Whale Tracker ── */
function WhaleTracker() {
  const [alerts, setAlerts] = useState([]);

  useEffect(() => {
    const handleAlert = (alert) => {
      setAlerts(prev => {
        // Prevent duplicates (sometimes WS sends duplicates)
        if (prev.some(a => a.hash === alert.hash)) return prev;
        return [alert, ...prev].slice(0, 5); // Keep last 5
      });
    };

    socket.on('whale_alert', handleAlert);
    return () => socket.off('whale_alert', handleAlert);
  }, []);

  if (alerts.length === 0) return null;

  return (
    <div className="whale-tracker">
      <div className="whale-header">
        <span className="whale-icon">🐳</span>
        <span className="whale-title">Live Whale Activity</span>
        <div className="live-pulse"></div>
      </div>
      <div className="whale-list">
        {alerts.map((alert) => (
          <div key={alert.hash} className="whale-alert-item">
            <div className="wa-amount">
              {alert.amount.toLocaleString(undefined, { maximumFractionDigits: 2 })} {alert.coin}
            </div>
            <div className="wa-hash">
              <a href={`https://www.blockchain.com/btc/tx/${alert.hash}`} target="_blank" rel="noreferrer">
                {alert.hash.substring(0, 8)}...{alert.hash.substring(alert.hash.length - 8)}
              </a>
            </div>
            <div className="wa-time">
              {new Date(alert.timestamp).toLocaleTimeString()}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════ */
export default function CryptoPage({ onCoinClick }) {
  const [cryptos, setCryptos]     = useState([]);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch]       = useState('');
  const [sortKey, setSortKey]     = useState('marketCap');
  const [sortDir, setSortDir]     = useState('desc');
  const [fearGreed, setFearGreed] = useState(null);

  const fetchCryptos = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true); else setLoading(true);
    try {
      const [response, fngRes] = await Promise.all([
        api.getCryptoTop(100),
        api.getCryptoFearGreed().catch(err => { console.error('FNG error', err); return { data: null }; })
      ]);
      setCryptos(response.data);
      if (fngRes?.data?.data?.[0]) {
        setFearGreed(fngRes.data.data[0]);
      }
      setError(null);
    } catch (err) {
      setError('Failed to fetch crypto data. Please try again.');
      console.error(err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { fetchCryptos(); }, [fetchCryptos]);

  const handleSort = (key) => {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setSortDir('desc'); }
  };

  const filtered = useMemo(() => {
    let list = [...cryptos];
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(c =>
        c.name?.toLowerCase().includes(q) ||
        c.symbol?.toLowerCase().includes(q)
      );
    }
    list.sort((a, b) => {
      const av = a[sortKey] ?? -Infinity;
      const bv = b[sortKey] ?? -Infinity;
      return sortDir === 'asc' ? av - bv : bv - av;
    });
    return list;
  }, [cryptos, search, sortKey, sortDir]);

  if (loading) return (
    <div className="page-wrapper">
      <div className="page-loading">
        <div className="page-loading-spinner" />
        <span>Loading cryptocurrencies…</span>
      </div>
    </div>
  );

  const TH = ({ label, col, right = false }) => (
    <th
      className={`sortable ${right ? 'th-right' : ''}`}
      onClick={() => handleSort(col)}
      style={{ textAlign: right ? 'right' : 'left' }}
    >
      {label} <SortIcon col={col} sortKey={sortKey} sortDir={sortDir} />
    </th>
  );

  return (
    <div className="page-wrapper page-container">
      {/* Header */}
      <div className="page-header">
        <div className="page-title">
          <div className="title-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10"/>
              <path d="M9.5 9.5c.5-1 1.5-1.5 2.5-1.5 2 0 3 1 3 2.5s-1 2-3 2.5c2 .5 3 1.5 3 3s-1 2.5-3 2.5c-1 0-2-.5-2.5-1.5"/>
              <line x1="12" y1="6" x2="12" y2="18"/>
            </svg>
          </div>
          <div>
            <h2>Cryptocurrencies</h2>
            <p className="page-subtitle">Top 100 by market capitalization</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <div className="search-wrap">
            <svg className="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <input
              type="text"
              className="search-input"
              placeholder="Search coin…"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
            {search && (
              <button className="search-clear" onClick={() => setSearch('')}>✕</button>
            )}
          </div>
          <button className={`btn btn-ghost ${refreshing ? 'spinning' : ''}`} onClick={() => fetchCryptos(true)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="23 4 23 10 17 10"/>
              <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
            </svg>
            Refresh
          </button>
        </div>
      </div>

      {error && <div className="error-banner">⚠ {error}</div>}

      <div style={{ display: 'flex', gap: '1rem', flexDirection: 'column' }}>
        {/* Market summary bar */}
        {cryptos.length > 0 && <MarketBar coins={cryptos} />}

        {/* Live Whale Tracker */}
        <WhaleTracker />
      </div>

      {/* Table */}
      <div className="table-shell">
        <table className="data-table crypto-table">
          <thead>
            <tr>
              <th className="th-rank">#</th>
              <th>Asset</th>
              <TH label="Price"   col="price"         right />
              <TH label="1h"      col="priceChange1h"  right />
              <TH label="24h"     col="priceChange24h" right />
              <TH label="7d"      col="priceChange7d"  right />
              <th className="th-right">7d Chart</th>
              <TH label="Mkt Cap" col="marketCap"      right />
              <TH label="Volume"  col="volume24h"      right />
              <th className="th-right">Vol/MCap</th>
              <th className="th-right">ATH Dist.</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr><td colSpan="11" style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>No coins match "{search}"</td></tr>
            ) : filtered.map((coin, i) => {
              const volMcap = coin.marketCap ? ((coin.volume24h / coin.marketCap) * 100) : null;
              const pos7d   = (coin.priceChange7d ?? 0) >= 0;
              return (
                <tr key={coin.id} onClick={() => onCoinClick && onCoinClick(coin)} className="clickable-row">
                  {/* Rank */}
                  <td className="td-rank">{i + 1}</td>

                  {/* Asset */}
                  <td>
                    <div className="asset-cell">
                      <img src={coin.image} alt={coin.name} className="coin-img" onError={e => { e.target.style.display='none' }} />
                      <div className="asset-info">
                        <span className="asset-name">{coin.name}</span>
                        <span className="asset-symbol">{coin.symbol}</span>
                      </div>
                    </div>
                  </td>

                  {/* Price */}
                  <td className="td-mono td-right td-price">{fmtPrice(coin.price)}</td>

                  {/* 1h */}
                  <ChangeCell val={coin.priceChange1h} />

                  {/* 24h */}
                  <ChangeCell val={coin.priceChange24h} />

                  {/* 7d */}
                  <ChangeCell val={coin.priceChange7d} />

                  {/* Sparkline */}
                  <td className="td-right">
                    <Sparkline data={coin.sparkline} positive={pos7d} />
                  </td>

                  {/* Market Cap */}
                  <td className="td-mono td-right td-secondary">{fmtUSD(coin.marketCap)}</td>

                  {/* Volume */}
                  <td className="td-mono td-right td-secondary">{fmtUSD(coin.volume24h)}</td>

                  {/* Vol/MCap */}
                  <td className="td-mono td-right" style={{ color: volMcap > 30 ? 'var(--yellow)' : 'var(--text-muted)', fontSize: '0.8rem' }}>
                    {volMcap != null ? `${volMcap.toFixed(1)}%` : '—'}
                  </td>

                  {/* ATH Distance */}
                  <AthPct price={coin.price} ath={coin.ath} />
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {search && (
        <p style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.82rem', marginTop: '1rem' }}>
          Showing {filtered.length} of {cryptos.length} coins
        </p>
      )}
    </div>
  );
}
