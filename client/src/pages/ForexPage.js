import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../services/api';
import './ForexPage.css';

/* ── Trading Session Detector ── */
const getSessions = () => {
  const now = new Date();
  const utcH = now.getUTCHours();
  const utcM = now.getUTCMinutes();
  const utcTime = utcH + utcM / 60;

  const sessions = [
    { name: 'Sydney',   start: 21, end: 6,  color: '#6366f1', icon: '🦘' },
    { name: 'Tokyo',    start: 0,  end: 9,  color: '#f59e0b', icon: '⛩️' },
    { name: 'London',   start: 8,  end: 17, color: '#10b981', icon: '🏛️' },
    { name: 'New York', start: 13, end: 22, color: '#3b82f6', icon: '🗽' },
  ];

  return sessions.map(s => {
    let active;
    if (s.start > s.end) {
      active = utcTime >= s.start || utcTime < s.end;
    } else {
      active = utcTime >= s.start && utcTime < s.end;
    }
    return { ...s, active };
  });
};

/* ── Trend strength bar ── */
function TrendBar({ pct }) {
  if (pct == null) return null;
  const abs = Math.min(Math.abs(pct), 3);
  const strength = (abs / 3) * 100;
  const color = pct >= 0 ? 'var(--green)' : 'var(--red)';
  return (
    <div className="trend-bar-wrap">
      <div className="trend-bar-track">
        <div className="trend-bar-fill" style={{ width: `${strength}%`, background: color }} />
      </div>
    </div>
  );
}

/* ── Pair Card ── */
function ForexCard({ pair, onClick }) {
  const isUp    = (pair.changePercent ?? pair.change ?? 0) >= 0;
  const spread  = pair.ask != null && pair.bid != null ? (pair.ask - pair.bid) : null;
  const cp      = pair.changePercent ?? 0;
  const isGold  = pair.pair?.includes('XAU') || pair.pair?.includes('XAG');

  return (
    <div className={`forex-card ${isUp ? 'forex-up' : 'forex-down'}`} onClick={() => onClick(pair.pair)} style={{cursor: 'pointer'}}>
      {/* Card header */}
      <div className="fc-header">
        <div className="fc-pair-info">
          <span className="fc-pair">{pair.pair}</span>
          {isGold && <span className="badge badge-yellow" style={{ fontSize: '0.62rem' }}>Commodity</span>}
        </div>
        <div className={`fc-dir ${isUp ? 'dir-up' : 'dir-down'}`}>
          {isUp ? (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <polyline points="18 15 12 9 6 15"/>
            </svg>
          ) : (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <polyline points="6 9 12 15 18 9"/>
            </svg>
          )}
        </div>
      </div>

      {/* Price display */}
      <div className="fc-price-block">
        <span className="fc-price-label">Price</span>
        <span className="fc-price">{pair.price?.toFixed(isGold ? 2 : 4) ?? '—'}</span>
      </div>

      {/* Trend bar */}
      <TrendBar pct={cp} />

      {/* Details grid */}
      <div className="fc-details">
        <div className="fc-detail-item">
          <span className="fc-dl">Bid</span>
          <span className="fc-dv">{pair.bid?.toFixed(isGold ? 2 : 4) ?? '—'}</span>
        </div>
        <div className="fc-detail-item">
          <span className="fc-dl">Ask</span>
          <span className="fc-dv">{pair.ask?.toFixed(isGold ? 2 : 4) ?? '—'}</span>
        </div>
        <div className="fc-detail-item">
          <span className="fc-dl">Spread</span>
          <span className="fc-dv" style={{ color: 'var(--yellow)' }}>
            {spread != null ? spread.toFixed(isGold ? 2 : 4) : '—'}
          </span>
        </div>
        <div className="fc-detail-item">
          <span className="fc-dl">Change %</span>
          <span className={`fc-dv ${isUp ? 'positive' : 'negative'}`} style={{ fontWeight: 700 }}>
            {isUp ? '+' : ''}{cp.toFixed(3)}%
          </span>
        </div>
        <div className="fc-detail-item">
          <span className="fc-dl">Change</span>
          <span className={`fc-dv ${isUp ? 'positive' : 'negative'}`}>
            {isUp ? '+' : ''}{(pair.change ?? 0).toFixed(isGold ? 2 : 4)}
          </span>
        </div>
        <div className="fc-detail-item">
          <span className="fc-dl">High</span>
          <span className="fc-dv">{pair.high?.toFixed(isGold ? 2 : 4) ?? '—'}</span>
        </div>
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════ */
export default function ForexPage({ onPairClick }) {
  const [forex, setForex]         = useState([]);
  const [loading, setLoading]     = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError]         = useState(null);
  const [sessions, setSessions]   = useState([]);
  const [lastUpdated, setLastUpdated] = useState(null);

  useEffect(() => {
    setSessions(getSessions());
    const id = setInterval(() => setSessions(getSessions()), 60_000);
    return () => clearInterval(id);
  }, []);

  const fetchForex = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true); else setLoading(true);
    try {
      const pairs = ['XAUUSD', 'EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'NZDUSD', 'USDCHF', 'USDCAD'];
      const response = await api.getForexPairs(pairs.join(','));
      setForex(response.data);
      setError(null);
      setLastUpdated(new Date());
    } catch (err) {
      setError('Failed to fetch forex data');
      console.error(err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { fetchForex(); }, [fetchForex]);

  if (loading) return (
    <div className="page-wrapper">
      <div className="page-loading">
        <div className="page-loading-spinner" />
        <span>Loading forex rates…</span>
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
              <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10 10-4.5 10-10S17.5 2 12 2z"/>
              <path d="M2 12h20M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10 15.3 15.3 0 014-10z"/>
            </svg>
          </div>
          <div>
            <h2>Forex &amp; Commodities</h2>
            <p className="page-subtitle">
              {lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString()}` : 'Live exchange rates'}
            </p>
          </div>
        </div>
        <button className={`btn btn-ghost ${refreshing ? 'spinning' : ''}`} onClick={() => fetchForex(true)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polyline points="23 4 23 10 17 10"/>
            <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
          </svg>
          Refresh
        </button>
      </div>

      {error && <div className="error-banner">⚠ {error}</div>}

      {/* Session Indicator */}
      <div className="session-row">
        <span className="session-label">Trading Sessions (UTC)</span>
        <div className="sessions">
          {sessions.map(s => (
            <div key={s.name} className={`session-badge ${s.active ? 'session-active' : ''}`} style={s.active ? { '--sc': s.color } : {}}>
              <span className={`session-dot ${s.active ? 'session-dot-active' : ''}`} style={s.active ? { background: s.color } : {}} />
              <span>{s.icon} {s.name}</span>
              {s.active && <span className="session-open-tag">OPEN</span>}
            </div>
          ))}
        </div>
      </div>

      {/* Cards */}
      <div className="forex-grid">
        {forex.map((pair) => (
          <ForexCard key={pair.pair} pair={pair} onClick={onPairClick} />
        ))}
      </div>
    </div>
  );
}
