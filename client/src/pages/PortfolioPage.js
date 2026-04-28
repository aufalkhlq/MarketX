import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { api } from '../services/api';
import './PortfolioPage.css';

/* ── SVG Donut Chart ── */
function DonutChart({ slices }) {
  const size = 140, cx = 70, cy = 70, r = 52, strokeWidth = 16;
  const circ = 2 * Math.PI * r;
  const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#3b82f6', '#ef4444', '#8b5cf6', '#06b6d4'];
  let cumulativePct = 0;

  if (!slices || slices.length === 0) return null;

  return (
    <div className="donut-wrap">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {/* track */}
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={strokeWidth} />
        {slices.map((s, i) => {
          const dashLen  = (s.pct / 100) * circ;
          const dashGap  = circ - dashLen;
          const rotation = -90 + (cumulativePct / 100) * 360;
          cumulativePct += s.pct;
          return (
            <circle
              key={i}
              cx={cx} cy={cy} r={r}
              fill="none"
              stroke={COLORS[i % COLORS.length]}
              strokeWidth={strokeWidth}
              strokeDasharray={`${dashLen} ${dashGap}`}
              strokeDashoffset={0}
              transform={`rotate(${rotation} ${cx} ${cy})`}
              strokeLinecap="butt"
            />
          );
        })}
        {/* center text */}
        <text x={cx} y={cy - 6} textAnchor="middle" fontSize="10" fill="rgba(255,255,255,0.4)" fontFamily="'Inter',sans-serif">
          Assets
        </text>
        <text x={cx} y={cy + 10} textAnchor="middle" fontSize="18" fontWeight="700" fill="#f1f5f9" fontFamily="'JetBrains Mono',monospace">
          {slices.length}
        </text>
      </svg>
      <div className="donut-legend">
        {slices.map((s, i) => (
          <div key={i} className="donut-legend-item">
            <span className="donut-dot" style={{ background: COLORS[i % COLORS.length] }} />
            <span className="donut-leg-name">{s.symbol}</span>
            <span className="donut-leg-pct">{s.pct.toFixed(1)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── Type badge colors ── */
const typeColor = {
  crypto: 'badge-accent',
  forex:  'badge-blue',
  stock:  'badge-green'
};

/* ════════════════════════════════════════════════════════ */
export default function PortfolioPage() {
  const [portfolio, setPortfolio] = useState([]);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState(null);
  const [showForm, setShowForm]   = useState(false);
  const [formData, setFormData]   = useState({
    type: 'crypto', symbol: '', name: '', quantity: '', entryPrice: ''
  });
  const [submitting, setSubmitting] = useState(false);

  const loadPortfolio = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.getPortfolio('default');
      setPortfolio(response.data);
      setError(null);
    } catch (err) {
      setError('Failed to load portfolio');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadPortfolio(); }, [loadPortfolio]);

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.addToPortfolio('default', formData.type, formData.symbol, formData.quantity, formData.entryPrice, formData.name);
      loadPortfolio();
      setFormData({ type: 'crypto', symbol: '', name: '', quantity: '', entryPrice: '' });
      setShowForm(false);
    } catch (err) {
      setError('Failed to add to portfolio');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemove = async (type, symbol) => {
    try {
      await api.removeFromPortfolio('default', type, symbol);
      loadPortfolio();
    } catch (err) {
      setError('Failed to remove from portfolio');
    }
  };

  const totalCost = useMemo(() => portfolio.reduce((s, i) => s + (i.totalCost || 0), 0), [portfolio]);

  const slices = useMemo(() => portfolio.map(item => ({
    symbol: item.symbol,
    pct: totalCost > 0 ? (item.totalCost / totalCost) * 100 : 0
  })), [portfolio, totalCost]);

  if (loading) return (
    <div className="page-wrapper">
      <div className="page-loading">
        <div className="page-loading-spinner" />
        <span>Loading portfolio…</span>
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
              <path d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z"/>
              <polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/>
            </svg>
          </div>
          <div>
            <h2>Portfolio</h2>
            <p className="page-subtitle">Track your investments</p>
          </div>
        </div>
        <button className={`btn ${showForm ? 'btn-ghost' : 'btn-primary'}`} onClick={() => setShowForm(!showForm)}>
          {showForm ? (
            <><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg> Cancel</>
          ) : (
            <><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg> Add Asset</>
          )}
        </button>
      </div>

      {error && <div className="error-banner">⚠ {error}</div>}

      {/* Add Form */}
      {showForm && (
        <div className="pf-form-card">
          <div className="pf-form-title">New Position</div>
          <form onSubmit={handleAddSubmit} className="pf-form">
            <div className="pf-field">
              <label>Asset Type</label>
              <select value={formData.type} onChange={e => setFormData({ ...formData, type: e.target.value })}>
                <option value="crypto">Cryptocurrency</option>
                <option value="forex">Forex / Commodity</option>
                <option value="stock">IDX Stock</option>
              </select>
            </div>
            <div className="pf-field">
              <label>Symbol</label>
              <input type="text" placeholder="BTC, XAUUSD, BBRI…" value={formData.symbol}
                onChange={e => setFormData({ ...formData, symbol: e.target.value.toUpperCase() })} required />
            </div>
            <div className="pf-field">
              <label>Name</label>
              <input type="text" placeholder="Bitcoin, Gold, Bank Rakyat…" value={formData.name}
                onChange={e => setFormData({ ...formData, name: e.target.value })} required />
            </div>
            <div className="pf-field">
              <label>Quantity</label>
              <input type="number" placeholder="0.00" step="0.00001" value={formData.quantity}
                onChange={e => setFormData({ ...formData, quantity: e.target.value })} required />
            </div>
            <div className="pf-field">
              <label>Entry Price</label>
              <input type="number" placeholder="0.00" step="0.01" value={formData.entryPrice}
                onChange={e => setFormData({ ...formData, entryPrice: e.target.value })} required />
            </div>
            <button type="submit" className={`btn btn-primary pf-submit ${submitting ? 'spinning' : ''}`} disabled={submitting}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="20 6 9 17 4 12"/>
              </svg>
              {submitting ? 'Adding…' : 'Add to Portfolio'}
            </button>
          </form>
        </div>
      )}

      {portfolio.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">📦</div>
          <h3>Your portfolio is empty</h3>
          <p>Add your first asset to start tracking investments.</p>
        </div>
      ) : (
        <>
          {/* Summary + Donut */}
          <div className="pf-summary-row">
            <div className="pf-summary-cards">
              <div className="stat-card pf-stat">
                <div className="stat-label">Total Investment</div>
                <div className="stat-value">${totalCost.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                <div className="stat-change" style={{ color: 'var(--text-muted)' }}>Cost basis</div>
              </div>
              <div className="stat-card pf-stat">
                <div className="stat-label">Positions</div>
                <div className="stat-value">{portfolio.length}</div>
                <div className="stat-change" style={{ color: 'var(--text-muted)' }}>
                  {[...new Set(portfolio.map(p => p.type))].join(' · ')}
                </div>
              </div>
              <div className="stat-card pf-stat">
                <div className="stat-label">Avg Position Size</div>
                <div className="stat-value">${(totalCost / portfolio.length).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</div>
                <div className="stat-change" style={{ color: 'var(--text-muted)' }}>per asset</div>
              </div>
            </div>
            {slices.length > 0 && <DonutChart slices={slices} />}
          </div>

          {/* Section label */}
          <div className="section-label">Positions</div>

          {/* Cards */}
          <div className="pf-grid">
            {portfolio.map((item) => {
              const alloc = totalCost > 0 ? ((item.totalCost / totalCost) * 100).toFixed(1) : '0';
              return (
                <div key={`${item.type}-${item.symbol}`} className="pf-card">
                  <div className="pf-card-header">
                    <div>
                      <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, fontSize: '1rem', color: 'var(--text-primary)' }}>
                        {item.symbol}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '2px' }}>{item.name}</div>
                    </div>
                    <span className={`badge ${typeColor[item.type] || 'badge-accent'}`}>{item.type}</span>
                  </div>

                  <div className="pf-rows">
                    <div className="pf-row">
                      <span className="pf-label">Quantity</span>
                      <span className="pf-val mono">{parseFloat(item.quantity).toLocaleString()}</span>
                    </div>
                    <div className="pf-row">
                      <span className="pf-label">Entry Price</span>
                      <span className="pf-val mono">${parseFloat(item.entryPrice).toFixed(2)}</span>
                    </div>
                    <div className="pf-row pf-row-highlight">
                      <span className="pf-label">Total Cost</span>
                      <span className="pf-val mono" style={{ color: 'var(--text-primary)', fontWeight: 700 }}>
                        ${item.totalCost?.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                    <div className="pf-row">
                      <span className="pf-label">Allocation</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flex: 1, justifyContent: 'flex-end' }}>
                        <div className="pf-alloc-bar">
                          <div className="pf-alloc-fill" style={{ width: `${alloc}%` }} />
                        </div>
                        <span className="pf-val mono" style={{ color: 'var(--accent-bright)', minWidth: 40, textAlign: 'right' }}>
                          {alloc}%
                        </span>
                      </div>
                    </div>
                  </div>

                  <button className="btn btn-danger pf-delete" onClick={() => handleRemove(item.type, item.symbol)}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a1 1 0 011-1h4a1 1 0 011 1v2"/>
                    </svg>
                    Remove
                  </button>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
