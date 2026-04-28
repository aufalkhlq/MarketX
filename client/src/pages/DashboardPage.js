import React, { useState, useEffect, useCallback } from 'react';
import './DashboardPage.css';

import { socket } from '../services/api';

const BACKEND_API      = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

const fmt = (n, d = 2) =>
  n == null ? '—' : Number(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });

const fmtShort = (n) => {
  if (n == null) return '—';
  if (n >= 1e12) return `$${(n / 1e12).toFixed(2)}T`;
  if (n >= 1e9)  return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6)  return `$${(n / 1e6).toFixed(2)}M`;
  return `$${fmt(n)}`;
};

function FearGreedGauge({ value, label, classification }) {
  const pct  = Math.min(100, Math.max(0, value));
  const angle = -90 + (pct / 100) * 180;

  const getColor = (v) => {
    if (v <= 25)  return '#ef4444';
    if (v <= 45)  return '#f97316';
    if (v <= 55)  return '#f59e0b';
    if (v <= 75)  return '#84cc16';
    return '#10b981';
  };

  const color = getColor(pct);
  const r = 54, cx = 64, cy = 68;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const arcX  = cx + r * Math.cos(toRad(angle - 90 + 90));
  const arcY  = cy + r * Math.sin(toRad(angle - 90 + 90));

  const describeArc = (startDeg, endDeg) => {
    const s = { x: cx + r * Math.cos(toRad(startDeg)), y: cy + r * Math.sin(toRad(startDeg)) };
    const e = { x: cx + r * Math.cos(toRad(endDeg)),   y: cy + r * Math.sin(toRad(endDeg)) };
    const large = endDeg - startDeg > 180 ? 1 : 0;
    return `M ${s.x} ${s.y} A ${r} ${r} 0 ${large} 1 ${e.x} ${e.y}`;
  };

  return (
    <div className="fg-gauge-wrap">
      <svg className="fg-gauge" viewBox="0 0 128 78" fill="none">
        {/* track */}
        <path d={describeArc(180, 360)} stroke="rgba(255,255,255,0.08)" strokeWidth="10" strokeLinecap="round"/>
        {/* fill */}
        <path
          d={describeArc(180, 180 + (pct / 100) * 180)}
          stroke={color}
          strokeWidth="10"
          strokeLinecap="round"
          style={{ filter: `drop-shadow(0 0 6px ${color}80)` }}
        />
        {/* needle tip circle */}
        <circle cx={arcX} cy={arcY} r="5" fill={color} />
        {/* value */}
        <text x="64" y="60" textAnchor="middle" fontSize="22" fontWeight="700" fill={color} fontFamily="'JetBrains Mono',monospace">{pct}</text>
      </svg>
      <div className="fg-label" style={{ color }}>
        {classification || label}
      </div>
    </div>
  );
}

function DominanceBar({ btcDom, ethDom }) {
  const other = Math.max(0, 100 - btcDom - ethDom);
  return (
    <div className="dom-bar-wrap">
      <div className="dom-bar">
        <div className="dom-seg dom-btc"  style={{ width: `${btcDom}%` }} title={`BTC ${btcDom?.toFixed(1)}%`}/>
        <div className="dom-seg dom-eth"  style={{ width: `${ethDom}%` }} title={`ETH ${ethDom?.toFixed(1)}%`}/>
        <div className="dom-seg dom-other"style={{ width: `${other}%`  }} title={`Other ${other.toFixed(1)}%`}/>
      </div>
      <div className="dom-legend">
        <span><span className="dot dot-btc"/>BTC {btcDom?.toFixed(1)}%</span>
        <span><span className="dot dot-eth"/>ETH {ethDom?.toFixed(1)}%</span>
        <span><span className="dot dot-other"/>Other {other.toFixed(1)}%</span>
      </div>
    </div>
  );
}

function TopMovers({ coins }) {
  if (!coins || coins.length === 0) return null;
  const sorted = [...coins].sort((a, b) => b.priceChange24h - a.priceChange24h);
  const gainers = sorted.slice(0, 4);
  const losers  = sorted.slice(-4).reverse();

  const Row = ({ coin, isGainer }) => (
    <div className="mover-row">
      <img src={coin.image} alt={coin.symbol} className="mover-img" onError={e => { e.target.style.display = 'none' }} />
      <div className="mover-info">
        <span className="mover-symbol">{coin.symbol}</span>
        <span className="mover-name">{coin.name}</span>
      </div>
      <span className={`mover-change ${isGainer ? 'positive' : 'negative'}`}>
        {isGainer ? '▲' : '▼'} {Math.abs(coin.priceChange24h).toFixed(2)}%
      </span>
    </div>
  );

  return (
    <div className="movers-grid">
      <div className="movers-col">
        <div className="movers-header gainers-header">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>
          Top Gainers
        </div>
        {gainers.map(c => <Row key={c.id} coin={c} isGainer={true} />)}
      </div>
      <div className="movers-col">
        <div className="movers-header losers-header">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="23 18 13.5 8.5 8.5 13.5 1 6"/><polyline points="17 18 23 18 23 12"/></svg>
          Top Losers
        </div>
        {losers.map(c => <Row key={c.id} coin={c} isGainer={false} />)}
      </div>
    </div>
  );
}

function LiquidationsFeed() {
  const [liquidations, setLiquidations] = useState([]);

  useEffect(() => {
    const handleLiq = (liq) => {
      setLiquidations(prev => {
        return [liq, ...prev].slice(0, 8); // Keep last 8 liquidations
      });
    };

    socket.on('liquidation', handleLiq);
    return () => socket.off('liquidation', handleLiq);
  }, []);

  return (
    <div className="dash-card dash-liq-card">
      <div className="dash-card-title" style={{ color: 'var(--red)' }}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>
        </svg>
        Live Liquidations (Binance Futures)
      </div>
      <div className="liq-feed">
        {liquidations.length === 0 ? (
          <p className="dash-na">Listening for liquidations {'>'} $50k...</p>
        ) : (
          liquidations.map((liq, idx) => (
            <div key={`${liq.symbol}-${liq.timestamp}-${idx}`} className="liq-row">
              <span className="liq-time">{new Date(liq.timestamp).toLocaleTimeString()}</span>
              <span className="liq-sym">{liq.symbol.replace('USDT', '')}</span>
              <span className={`liq-side ${liq.side === 'SELL' ? 'positive' : 'negative'}`}>
                {liq.side === 'SELL' ? 'Shorts Rekt' : 'Longs Rekt'}
              </span>
              <span className="liq-val" style={{ color: liq.side === 'SELL' ? 'var(--green)' : 'var(--red)' }}>
                {fmtShort(liq.usdValue)}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default function DashboardPage({ onCryptoClick, onForexClick, onStockClick }) {
  const [global, setGlobal]   = useState(null);
  const [fg, setFg]           = useState(null);
  const [coins, setCoins]     = useState([]);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [fgRes, coinsRes, globalRes] = await Promise.allSettled([
        fetch(`${BACKEND_API}/crypto/fear-greed`).then(r => r.json()),
        fetch(`${BACKEND_API}/crypto/top?limit=100`).then(r => r.json()),
        fetch(`${BACKEND_API}/crypto/global`).then(r => r.json())
      ]);

      let parsedCoins = [];
      if (coinsRes.status === 'fulfilled') {
        const raw = Array.isArray(coinsRes.value) ? coinsRes.value : [];
        parsedCoins = raw;
        setCoins(raw.map(c => ({
          id: c.id, symbol: c.symbol, name: c.name, image: c.image,
          price: c.price, priceChange24h: c.priceChange24h,
          marketCap: c.marketCap, volume24h: c.volume24h
        })));
      }

      if (fgRes.status === 'fulfilled' && fgRes.value.data?.[0]) {
        setFg(fgRes.value.data[0]);
      }

      // Use backend global data, or derive from coins as fallback
      if (globalRes.status === 'fulfilled' && globalRes.value?.data) {
        setGlobal(globalRes.value.data);
      } else if (parsedCoins.length > 0) {
        const totalMcap = parsedCoins.reduce((s, c) => s + (c.marketCap || 0), 0);
        const totalVol  = parsedCoins.reduce((s, c) => s + (c.volume24h || 0), 0);
        const avg24h    = parsedCoins.reduce((s, c) => s + (c.priceChange24h || 0), 0) / (parsedCoins.length || 1);
        const mcapPct   = {};
        parsedCoins.slice(0, 10).forEach(c => {
          mcapPct[c.symbol.toLowerCase()] = totalMcap > 0 ? (c.marketCap / totalMcap) * 100 : 0;
        });
        setGlobal({
          total_market_cap: { usd: totalMcap },
          total_volume: { usd: totalVol },
          market_cap_change_percentage_24h_usd: avg24h,
          market_cap_percentage: mcapPct,
          active_cryptocurrencies: parsedCoins.length,
          markets: parsedCoins.length
        });
      }

      setLastUpdated(new Date());
    } catch (e) {
      console.error('Dashboard fetch error', e);
    } finally {
      setLoading(false);
    }
  }, []);


  useEffect(() => { fetchAll(); }, [fetchAll]);

  const btcDom = global?.market_cap_percentage?.btc || 0;
  const ethDom = global?.market_cap_percentage?.eth || 0;
  const totalMcap = global?.total_market_cap?.usd || 0;
  const totalVol  = global?.total_volume?.usd || 0;
  const mcap24h   = global?.market_cap_change_percentage_24h_usd || 0;
  const activeCryptos = global?.active_cryptocurrencies || 0;
  const markets   = global?.markets || 0;

  if (loading) {
    return (
      <div className="page-wrapper">
        <div className="page-loading">
          <div className="page-loading-spinner" />
          <span>Fetching global market data…</span>
        </div>
      </div>
    );
  }

  return (
    <div className="page-wrapper page-container">
      {/* Header */}
      <div className="page-header">
        <div className="page-title">
          <div className="title-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/>
              <rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>
            </svg>
          </div>
          <div>
            <h2>Market Overview</h2>
            <p className="page-subtitle">
              {lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString()}` : 'Global crypto market snapshot'}
            </p>
          </div>
        </div>
        <button className="btn btn-ghost" onClick={fetchAll}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polyline points="23 4 23 10 17 10"/>
            <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
          </svg>
          Refresh
        </button>
      </div>

      {/* ── Key Metrics ── */}
      <div className="dash-section-label section-label">Global Metrics</div>
      <div className="dash-stats-grid">
        <div className="stat-card dash-stat">
          <div className="stat-label">Total Market Cap</div>
          <div className="stat-value">{fmtShort(totalMcap)}</div>
          <div className={`stat-change ${mcap24h >= 0 ? 'positive' : 'negative'}`}>
            {mcap24h >= 0 ? '▲' : '▼'} {Math.abs(mcap24h).toFixed(2)}% (24h)
          </div>
          <div className="stat-card-glow" />
        </div>

        <div className="stat-card dash-stat">
          <div className="stat-label">24h Volume</div>
          <div className="stat-value">{fmtShort(totalVol)}</div>
          <div className="stat-change" style={{ color: 'var(--text-muted)' }}>
            {((totalVol / totalMcap) * 100).toFixed(1)}% of market cap
          </div>
          <div className="stat-card-glow" style={{ background: 'var(--blue)' }} />
        </div>

        <div className="stat-card dash-stat">
          <div className="stat-label">BTC Dominance</div>
          <div className="stat-value" style={{ color: 'var(--yellow)' }}>{btcDom.toFixed(1)}%</div>
          <div className="stat-change" style={{ color: 'var(--text-muted)' }}>
            ETH: {ethDom.toFixed(1)}%
          </div>
          <div className="stat-card-glow" style={{ background: 'var(--yellow)' }} />
        </div>

        <div className="stat-card dash-stat">
          <div className="stat-label">Active Cryptos</div>
          <div className="stat-value">{activeCryptos.toLocaleString()}</div>
          <div className="stat-change" style={{ color: 'var(--text-muted)' }}>
            {markets.toLocaleString()} markets
          </div>
          <div className="stat-card-glow" style={{ background: 'var(--purple)' }} />
        </div>
      </div>

      {/* ── 2-col layout: Fear&Greed + Dominance | Top Movers ── */}
      <div className="dash-mid-grid">

        {/* Left column */}
        <div className="dash-mid-left">

          {/* Fear & Greed */}
          <div className="dash-card">
            <div className="dash-card-title">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10"/>
                <line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
              Fear &amp; Greed Index
            </div>
            {fg ? (
              <FearGreedGauge
                value={parseInt(fg.value, 10)}
                label={fg.value_classification}
                classification={fg.value_classification}
              />
            ) : (
              <p className="dash-na">Data unavailable</p>
            )}
            <p className="fg-footer">
              Yesterday: <strong>{fg?.previous_close ?? '—'}</strong> &nbsp;·&nbsp;
              Last week: <strong>{fg?.previous_1_week ?? '—'}</strong>
            </p>
          </div>

          {/* Market Dominance */}
          <div className="dash-card">
            <div className="dash-card-title">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z"/>
              </svg>
              Market Dominance
            </div>
            <DominanceBar btcDom={btcDom} ethDom={ethDom} />
            <div className="dom-details">
              {global && Object.entries(global.market_cap_percentage || {}).slice(0, 6).map(([sym, pct]) => (
                <div key={sym} className="dom-detail-row">
                  <span className="dom-sym">{sym.toUpperCase()}</span>
                  <div className="dom-mini-bar">
                    <div className="dom-mini-fill" style={{ width: `${Math.min(100, pct)}%` }} />
                  </div>
                  <span className="dom-pct">{pct.toFixed(1)}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right column: Top Movers & Liquidations */}
        <div className="dash-mid-right" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div className="dash-card dash-movers-card">
            <div className="dash-card-title">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/>
                <polyline points="16 7 22 7 22 13"/>
              </svg>
              Top Movers — 24h
            </div>
            {coins.length > 0 ? <TopMovers coins={coins} /> : <p className="dash-na">Loading…</p>}
          </div>
          
          <LiquidationsFeed />
        </div>
      </div>

      {/* ── Market Overview Table: top 10 ── */}
      <div className="dash-section-label section-label" style={{ marginTop: '2.5rem' }}>Top 10 by Market Cap</div>
      <div className="table-shell">
        <table className="data-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Asset</th>
              <th>Price</th>
              <th>24h Change</th>
              <th>Market Cap</th>
              <th>Volume 24h</th>
            </tr>
          </thead>
          <tbody>
            {coins.slice(0, 10).map((coin, i) => (
              <tr key={coin.id}>
                <td style={{ color: 'var(--text-muted)', width: 40 }}>{i + 1}</td>
                <td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    <img src={coin.image} alt={coin.symbol} style={{ width: 24, height: 24, borderRadius: '50%' }} onError={e => { e.target.style.display='none' }} />
                    <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{coin.name}</span>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', color: 'var(--text-muted)' }}>{coin.symbol}</span>
                  </div>
                </td>
                <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, color: 'var(--text-primary)' }}>
                  ${coin.price?.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </td>
                <td className={coin.priceChange24h >= 0 ? 'positive' : 'negative'} style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
                  {coin.priceChange24h >= 0 ? '▲' : '▼'} {Math.abs(coin.priceChange24h || 0).toFixed(2)}%
                </td>
                <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)' }}>
                  {fmtShort(coin.marketCap)}
                </td>
                <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)' }}>
                  {fmtShort(coin.volume24h)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
