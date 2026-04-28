import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import './MarketMoversPage.css';

const fmtIDR = (v) =>
  v == null ? 'Rp —' : `Rp ${Math.round(v).toLocaleString('id-ID')}`;

const fmtVol = (v) => {
  if (!v) return '—';
  if (v >= 1e9) return `${(v / 1e9).toFixed(1)}B`;
  if (v >= 1e6) return `${(v / 1e6).toFixed(1)}M`;
  if (v >= 1e3) return `${(v / 1e3).toFixed(1)}K`;
  return v.toLocaleString('id-ID');
};

function MarketMoversPage({ onStockClick }) {
  const [movers, setMovers] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('gainers');

  useEffect(() => {
    fetchMovers();
    const interval = setInterval(fetchMovers, 60000);
    return () => clearInterval(interval);
  }, []);

  const fetchMovers = async () => {
    try {
      setLoading(true);
      const response = await api.getMarketMovers();
      setMovers(response.data);
      setError(null);
    } catch (err) {
      setError('Failed to fetch market movers. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (loading && !movers) {
    return (
      <div className="page-wrapper">
        <div className="page-loading">
          <div className="page-loading-spinner" />
          <span>Loading Market Movers...</span>
        </div>
      </div>
    );
  }

  const MoverRow = ({ stock, trend }) => {
    const isUp = trend === 'up' || (trend === null && (stock.changePercent || 0) >= 0);
    const changeColor = isUp ? 'var(--green)' : 'var(--red)';

    return (
      <tr
        className="mover-row"
        onClick={() => onStockClick && onStockClick(stock.symbol)}
        style={{ cursor: onStockClick ? 'pointer' : 'default' }}
      >
        <td className="rank-cell">#{stock.rank}</td>
        <td className="symbol-cell">
          <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{stock.symbol}</div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' }}>{stock.name}</div>
        </td>
        <td>
          <span className="sector-badge">{stock.sector || '—'}</span>
        </td>
        <td className="price-cell">{fmtIDR(stock.price)}</td>
        <td style={{ color: changeColor, fontWeight: 700, fontFamily: 'var(--font-mono)' }}>
          {isUp ? '▲' : '▼'} {Math.abs(stock.changePercent || 0).toFixed(2)}%
        </td>
        <td className="volume-cell">{fmtVol(stock.volume)}</td>
        <td className="mcap-cell">{fmtVol(stock.marketCap)}</td>
      </tr>
    );
  };

  const tabs = [
    { id: 'gainers', label: '📈 Top Gainers', data: movers?.gainers, trend: 'up' },
    { id: 'losers',  label: '📉 Top Losers',  data: movers?.losers,  trend: 'down' },
    { id: 'active',  label: '🔥 Most Active', data: movers?.mostActive, trend: null },
  ];

  const activeData = tabs.find(t => t.id === activeTab);

  return (
    <div className="page-wrapper page-container">
      {/* Header */}
      <div className="movers-page-header">
        <div>
          <h1 className="movers-title">Market Movers</h1>
          <p className="movers-subtitle">
            IDX Daily Trading Opportunities •{' '}
            {movers?.timestamp && (
              <span>Updated {new Date(movers.timestamp).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</span>
            )}
            {' '}• {movers?.count || 0} stocks tracked
          </p>
        </div>
        <button onClick={fetchMovers} className="movers-refresh-btn" disabled={loading}>
          {loading ? '⏳' : '🔄'} Refresh
        </button>
      </div>

      {error && <div className="movers-error">{error}</div>}

      {movers && (
        <>
          {/* Summary row */}
          <div className="movers-summary-row">
            <div className="summary-card up">
              <div className="summary-card-label">Avg Gain</div>
              <div className="summary-card-value">
                +{(movers.gainers?.reduce((s, g) => s + (g.changePercent || 0), 0) / (movers.gainers?.length || 1)).toFixed(2)}%
              </div>
            </div>
            <div className="summary-card down">
              <div className="summary-card-label">Avg Loss</div>
              <div className="summary-card-value">
                {(movers.losers?.reduce((s, g) => s + (g.changePercent || 0), 0) / (movers.losers?.length || 1)).toFixed(2)}%
              </div>
            </div>
            <div className="summary-card neutral">
              <div className="summary-card-label">Top Volume</div>
              <div className="summary-card-value">{fmtVol(movers.mostActive?.[0]?.volume)}</div>
            </div>
            <div className="summary-card neutral">
              <div className="summary-card-label">Biggest Gainer</div>
              <div className="summary-card-value" style={{ color: 'var(--green)' }}>
                {movers.gainers?.[0]?.symbol} +{movers.gainers?.[0]?.changePercent?.toFixed(2)}%
              </div>
            </div>
          </div>

          {/* Tabs */}
          <div className="movers-tabs">
            {tabs.map(t => (
              <button
                key={t.id}
                className={`movers-tab ${activeTab === t.id ? 'active' : ''}`}
                onClick={() => setActiveTab(t.id)}
              >
                {t.label}
                <span className="tab-count">{t.data?.length || 0}</span>
              </button>
            ))}
          </div>

          {/* Table */}
          <div className="card">
            <table className="movers-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Stock</th>
                  <th>Sector</th>
                  <th>Price</th>
                  <th>Change</th>
                  <th>Volume</th>
                  <th>Market Cap</th>
                </tr>
              </thead>
              <tbody>
                {activeData?.data?.map(stock => (
                  <MoverRow key={stock.symbol} stock={stock} trend={activeData.trend} />
                ))}
              </tbody>
            </table>
          </div>

          {/* Tip */}
          <div className="movers-tip card">
            💡 <strong>Tip:</strong> Click any row to open the full analysis for that stock.
            High volume with large price change = strong momentum.
          </div>
        </>
      )}
    </div>
  );
}

export default MarketMoversPage;
