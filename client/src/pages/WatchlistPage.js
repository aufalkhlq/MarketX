import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../services/api';
import './WatchlistPage.css';

const TYPE_ICON = {
  crypto: (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="10"/>
      <path d="M9.5 9.5c.5-1 1.5-1.5 2.5-1.5 2 0 3 1 3 2.5s-1 2-3 2.5c2 .5 3 1.5 3 3s-1 2.5-3 2.5c-1 0-2-.5-2.5-1.5"/>
      <line x1="12" y1="6" x2="12" y2="18"/>
    </svg>
  ),
  forex: (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10 10-4.5 10-10S17.5 2 12 2z"/>
      <path d="M2 12h20"/>
    </svg>
  ),
  stock: (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/>
    </svg>
  )
};

const TYPE_COLOR = {
  crypto: 'badge-accent',
  forex:  'badge-blue',
  stock:  'badge-green'
};

/* ── Add to Watchlist Form ── */
function AddForm({ onAdd, onClose }) {
  const [form, setForm] = useState({ type: 'crypto', symbol: '', name: '' });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.addToWatchlist('default', form.type, form.symbol.toUpperCase(), form.name);
      onAdd();
      onClose();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="wl-add-card">
      <div className="wl-add-title">Add to Watchlist</div>
      <form onSubmit={handleSubmit} className="wl-add-form">
        <div className="pf-field">
          <label>Type</label>
          <select value={form.type} onChange={e => setForm({ ...form, type: e.target.value })}>
            <option value="crypto">Crypto</option>
            <option value="forex">Forex</option>
            <option value="stock">IDX Stock</option>
          </select>
        </div>
        <div className="pf-field">
          <label>Symbol</label>
          <input
            type="text"
            placeholder="BTC, XAUUSD, BBRI…"
            value={form.symbol}
            onChange={e => setForm({ ...form, symbol: e.target.value })}
            required
          />
        </div>
        <div className="pf-field">
          <label>Name</label>
          <input
            type="text"
            placeholder="Bitcoin, Gold, Bank Rakyat…"
            value={form.name}
            onChange={e => setForm({ ...form, name: e.target.value })}
            required
          />
        </div>
        <div className="wl-add-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className={`btn btn-primary ${loading ? 'spinning' : ''}`} disabled={loading}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
            </svg>
            {loading ? 'Adding…' : 'Add'}
          </button>
        </div>
      </form>
    </div>
  );
}

/* ── Watchlist Item Card ── */
function WatchlistCard({ item, onRemove }) {
  const [removing, setRemoving] = useState(false);

  const handleRemove = async () => {
    setRemoving(true);
    await onRemove(item.type, item.symbol);
  };

  const relTime = (dateStr) => {
    if (!dateStr) return '—';
    const diff = Date.now() - new Date(dateStr).getTime();
    const d = Math.floor(diff / 86400000);
    const h = Math.floor(diff / 3600000);
    const m = Math.floor(diff / 60000);
    if (d > 0) return `${d}d ago`;
    if (h > 0) return `${h}h ago`;
    if (m > 0) return `${m}m ago`;
    return 'Just now';
  };

  return (
    <div className={`wl-card ${removing ? 'wl-card-removing' : ''}`}>
      <div className="wl-card-main">
        <div className="wl-type-icon">{TYPE_ICON[item.type]}</div>
        <div className="wl-card-info">
          <div className="wl-symbol">{item.symbol}</div>
          <div className="wl-name">{item.name}</div>
        </div>
        <div className="wl-card-meta">
          <span className={`badge ${TYPE_COLOR[item.type] || 'badge-accent'}`}>{item.type}</span>
          <span className="wl-added">{relTime(item.addedAt)}</span>
        </div>
      </div>
      <button
        className="wl-remove-btn"
        onClick={handleRemove}
        disabled={removing}
        title="Remove from watchlist"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <polyline points="3 6 5 6 21 6"/>
          <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a1 1 0 011-1h4a1 1 0 011 1v2"/>
        </svg>
      </button>
    </div>
  );
}

/* ════════════════════════════════════════════════════════ */
export default function WatchlistPage() {
  const [watchlist, setWatchlist] = useState([]);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState(null);
  const [showForm, setShowForm]   = useState(false);
  const [filter, setFilter]       = useState('all');

  const loadWatchlist = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.getWatchlist('default');
      setWatchlist(response.data);
      setError(null);
    } catch (err) {
      setError('Failed to load watchlist');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadWatchlist(); }, [loadWatchlist]);

  const handleRemove = async (type, symbol) => {
    try {
      await api.removeFromWatchlist('default', type, symbol);
      setWatchlist(prev => prev.filter(i => !(i.type === type && i.symbol === symbol)));
    } catch (err) {
      setError('Failed to remove from watchlist');
    }
  };

  const filtered = filter === 'all'
    ? watchlist
    : watchlist.filter(i => i.type === filter);

  const groupedByType = ['crypto', 'forex', 'stock']
    .map(type => ({ type, items: filtered.filter(i => i.type === type) }))
    .filter(g => g.items.length > 0);

  if (loading) return (
    <div className="page-wrapper">
      <div className="page-loading">
        <div className="page-loading-spinner" />
        <span>Loading watchlist…</span>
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
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
            </svg>
          </div>
          <div>
            <h2>Watchlist</h2>
            <p className="page-subtitle">{watchlist.length} asset{watchlist.length !== 1 ? 's' : ''} tracked</p>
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
        <AddForm onAdd={loadWatchlist} onClose={() => setShowForm(false)} />
      )}

      {watchlist.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">⭐</div>
          <h3>Nothing here yet</h3>
          <p>Add assets to start tracking your watchlist.</p>
        </div>
      ) : (
        <>
          {/* Filter tabs */}
          <div className="wl-filter-row">
            {['all', 'crypto', 'forex', 'stock'].map(f => (
              <button
                key={f}
                className={`wl-filter-btn ${filter === f ? 'wl-filter-active' : ''}`}
                onClick={() => setFilter(f)}
              >
                {f === 'all' ? `All (${watchlist.length})` : (
                  <>
                    {TYPE_ICON[f]}
                    {f.charAt(0).toUpperCase() + f.slice(1)}
                    <span className="wl-count">{watchlist.filter(i => i.type === f).length}</span>
                  </>
                )}
              </button>
            ))}
          </div>

          {/* Grouped list */}
          {groupedByType.map(({ type, items }) => (
            <div key={type} className="wl-group">
              <div className="wl-group-header section-label">
                {TYPE_ICON[type]}
                {type.charAt(0).toUpperCase() + type.slice(1)}
                <span className="wl-group-count">{items.length}</span>
              </div>
              <div className="wl-list">
                {items.map(item => (
                  <WatchlistCard key={`${item.type}-${item.symbol}`} item={item} onRemove={handleRemove} />
                ))}
              </div>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
