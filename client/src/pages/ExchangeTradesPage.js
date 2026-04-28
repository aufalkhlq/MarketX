import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import './ExchangeTradesPage.css';

const fmtPrice = (n) => n != null
  ? new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2 }).format(n)
  : '—';

const fmtUSD = (n) => {
  if (n == null) return '—';
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(2)}K`;
  return `$${n.toFixed(2)}`;
};

export default function ExchangeTradesPage({ coin, onBack }) {
  const [trades, setTrades] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all'); // 'all' | 'buy' | 'sell'
  const [minUSD, setMinUSD] = useState(50000);
  const [page, setPage] = useState(1);
  const perPage = 50;

  useEffect(() => {
    if (!coin?.symbol) return;
    setLoading(true);
    api.getCryptoTrades(coin.id, coin.symbol, 1000)
      .then(res => {
        if (Array.isArray(res.data)) {
          const large = res.data.filter(t => t.usdValue >= 50000).reverse();
          setTrades(large);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [coin]);

  const filtered = trades.filter(t => {
    if (t.usdValue < minUSD) return false;
    if (filter === 'buy') return t.isBuy;
    if (filter === 'sell') return !t.isBuy;
    return true;
  });

  const totalPages = Math.ceil(filtered.length / perPage);
  const page_trades = filtered.slice((page - 1) * perPage, page * perPage);

  const buyCount = trades.filter(t => t.isBuy).length;
  const sellCount = trades.filter(t => !t.isBuy).length;
  const buyVol = trades.filter(t => t.isBuy).reduce((s, t) => s + t.usdValue, 0);
  const sellVol = trades.filter(t => !t.isBuy).reduce((s, t) => s + t.usdValue, 0);
  const totalVol = buyVol + sellVol || 1;
  const buyPct = (buyVol / totalVol) * 100;

  return (
    <div className="etp-page page-wrapper page-container">
      {/* Header */}
      <div className="etp-header">
        <button className="cdp-back-btn" onClick={onBack}>← Back to {coin?.name}</button>
        <div className="etp-title-block">
          {coin?.image && <img src={coin.image} alt={coin.name} className="etp-coin-img" />}
          <div>
            <h1 className="etp-title">{coin?.name} — Exchange Whale Trades</h1>
            <p className="etp-sub">Large orders ({'>'} $50k) from Binance Futures — {trades.length} captured</p>
          </div>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="etp-stats-row">
        <div className="etp-stat etp-stat-buy">
          <div className="etp-stat-val">{buyCount}</div>
          <div className="etp-stat-lbl">Buy Orders</div>
          <div className="etp-stat-vol">{fmtUSD(buyVol)}</div>
        </div>
        <div className="etp-pressure-wrap">
          <div className="etp-pressure-bar">
            <div className="etp-bar-buy" style={{ width: `${buyPct}%` }} />
            <div className="etp-bar-sell" style={{ width: `${100 - buyPct}%` }} />
          </div>
          <div className="etp-pressure-label">
            <span className="positive">{buyPct.toFixed(1)}% BUY pressure</span>
            <span className="negative">{(100 - buyPct).toFixed(1)}% SELL pressure</span>
          </div>
        </div>
        <div className="etp-stat etp-stat-sell">
          <div className="etp-stat-val">{sellCount}</div>
          <div className="etp-stat-lbl">Sell Orders</div>
          <div className="etp-stat-vol">{fmtUSD(sellVol)}</div>
        </div>
      </div>

      {/* Filters */}
      <div className="etp-filters">
        <div className="etp-filter-group">
          <span className="etp-filter-label">Direction:</span>
          {['all', 'buy', 'sell'].map(f => (
            <button
              key={f}
              className={`etp-filter-btn ${filter === f ? 'active' : ''} ${f !== 'all' ? f : ''}`}
              onClick={() => { setFilter(f); setPage(1); }}
            >
              {f === 'all' ? 'All' : f === 'buy' ? '🟢 Buys Only' : '🔴 Sells Only'}
            </button>
          ))}
        </div>
        <div className="etp-filter-group">
          <span className="etp-filter-label">Min Size:</span>
          {[50000, 100000, 500000, 1000000].map(m => (
            <button
              key={m}
              className={`etp-filter-btn ${minUSD === m ? 'active' : ''}`}
              onClick={() => { setMinUSD(m); setPage(1); }}
            >
              {fmtUSD(m)}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="etp-loading">
          <div className="page-loading-spinner" />
          <span>Fetching whale trades from Binance...</span>
        </div>
      ) : (
        <>
          <div className="table-shell">
            <table className="data-table etp-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Direction</th>
                  <th>Time</th>
                  <th>Price</th>
                  <th>Quantity</th>
                  <th>USD Value</th>
                  <th>Size Tier</th>
                </tr>
              </thead>
              <tbody>
                {page_trades.length === 0 ? (
                  <tr><td colSpan="7" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem' }}>No trades match the current filter.</td></tr>
                ) : page_trades.map((t, i) => {
                  const globalIdx = (page - 1) * perPage + i + 1;
                  const tier = t.usdValue >= 1000000 ? 'MEGA' : t.usdValue >= 500000 ? 'LARGE' : t.usdValue >= 100000 ? 'MED' : 'STD';
                  const tierColor = tier === 'MEGA' ? '#a855f7' : tier === 'LARGE' ? '#f59e0b' : tier === 'MED' ? '#3b82f6' : 'var(--text-muted)';
                  return (
                    <tr key={t.id} className={t.isBuy ? 'etp-row-buy' : 'etp-row-sell'}>
                      <td style={{ color: 'var(--text-muted)', width: 40 }}>{globalIdx}</td>
                      <td>
                        <span className={`etp-dir-badge ${t.isBuy ? 'buy' : 'sell'}`}>
                          {t.isBuy ? '▲ BUY' : '▼ SELL'}
                        </span>
                      </td>
                      <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        {new Date(t.timestamp).toLocaleTimeString()}
                      </td>
                      <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
                        {fmtPrice(t.price)}
                      </td>
                      <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)' }}>
                        {t.qty.toFixed(4)}
                      </td>
                      <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                        <span className={t.isBuy ? 'positive' : 'negative'}>{fmtUSD(t.usdValue)}</span>
                      </td>
                      <td>
                        <span className="etp-tier" style={{ color: tierColor, borderColor: tierColor }}>
                          {tier}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="etp-pagination">
              <button className="etp-page-btn" onClick={() => setPage(1)} disabled={page === 1}>«</button>
              <button className="etp-page-btn" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>‹</button>
              <span className="etp-page-info">Page {page} of {totalPages} ({filtered.length} trades)</span>
              <button className="etp-page-btn" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}>›</button>
              <button className="etp-page-btn" onClick={() => setPage(totalPages)} disabled={page === totalPages}>»</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
