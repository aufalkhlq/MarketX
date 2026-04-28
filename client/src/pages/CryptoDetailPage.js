import React, { useState, useEffect, useMemo } from 'react';
import { api } from '../services/api';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import TradingSignalCard from '../components/TradingSignalCard';
import './CryptoDetailPage.css';

const fmtPrice = (n) => n != null ? new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n) : '—';
const fmtUSD = (n) => {
  if (n == null) return '—';
  if (n >= 1e12) return `$${(n/1e12).toFixed(2)}T`;
  if (n >= 1e9)  return `$${(n/1e9).toFixed(2)}B`;
  if (n >= 1e6)  return `$${(n/1e6).toFixed(2)}M`;
  return fmtPrice(n);
};

const FundingCountdown = ({ nextFundingTime }) => {
  const [timeLeft, setTimeLeft] = useState('');

  useEffect(() => {
    if (!nextFundingTime) return;
    const interval = setInterval(() => {
      const now = new Date().getTime();
      const distance = nextFundingTime - now;
      if (distance < 0) {
        setTimeLeft('Processing...');
        return;
      }
      const hours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((distance % (1000 * 60)) / 1000);
      setTimeLeft(`${hours}h ${minutes}m ${seconds}s`);
    }, 1000);
    return () => clearInterval(interval);
  }, [nextFundingTime]);

  return <span>{timeLeft || 'Calculating...'}</span>;
};

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="cdp-tooltip">
        <p className="cdp-tt-date">{new Date(label).toLocaleString()}</p>
        <p className="cdp-tt-price">{fmtPrice(payload[0].value)}</p>
      </div>
    );
  }
  return null;
};

export default function CryptoDetailPage({ coin, onBack, onViewWhales, onViewTrades }) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  
  const [fearGreed, setFearGreed] = useState(null);
  
  const [whales, setWhales] = useState([]);
  const [whaleLoading, setWhaleLoading] = useState(false);
  
  const [futures, setFutures] = useState(null);
  const [futuresLoading, setFuturesLoading] = useState(false);

  const [depth, setDepth] = useState(null);
  const [oiHistory, setOiHistory] = useState([]);
  const [fundingHistory, setFundingHistory] = useState([]);
  const [lsRatio, setLsRatio] = useState(null);

  const [history, setHistory] = useState([]);
  const [historyDays, setHistoryDays] = useState(7);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Initial Load
  useEffect(() => {
    if (!coin) return;
    
    setLoading(true);
    setFuturesLoading(true);
    
    Promise.all([
      api.getCryptoDetail(coin.id).catch(() => null),
      api.getCryptoFearGreed().catch(() => null)
    ]).then(([detailRes, fngRes]) => {
      if (detailRes && detailRes.data) {
        setDetail(detailRes.data);
        // Use coin.symbol (e.g. "ETH", "BTC") — NOT detailRes.data.symbol which can return
        // the full CoinGecko ID (e.g. "ethereum") creating invalid Binance tickers like ETHEREUMUSDT.
        const symbol = coin.symbol; // already uppercased from the coins list
        if (symbol) {
          api.getCryptoFutures(coin.id, symbol)
            .then(fRes => {
              if (fRes.data && fRes.data.openInterest) setFutures(fRes.data);
            })
            .catch(() => {})
            .finally(() => setFuturesLoading(false));

          setWhaleLoading(true);
          api.getCryptoTrades(coin.id, symbol, 1000)
            .then(tRes => {
              if (Array.isArray(tRes.data)) {
                // Filter for massive trades > $50k
                const largeTrades = tRes.data.filter(t => t.usdValue >= 50000).reverse();
                setWhales(largeTrades);
              }
            })
            .catch(() => {})
            .finally(() => setWhaleLoading(false));

          // Fetch all 4 analytics in parallel
          api.getOrderBookDepth(coin.id, symbol).then(r => { if (r.data) setDepth(r.data); }).catch(() => {});
          api.getOIHistory(coin.id, symbol).then(r => { if (Array.isArray(r.data)) setOiHistory(r.data); }).catch(() => {});
          api.getFundingHistory(coin.id, symbol).then(r => { if (Array.isArray(r.data)) setFundingHistory(r.data); }).catch(() => {});
          api.getLongShortRatio(coin.id, symbol).then(r => { if (r.data?.current) setLsRatio(r.data); }).catch(() => {});
        } else {
          setFuturesLoading(false);
          setWhaleLoading(false);
        }
      } else {
        setFuturesLoading(false);
        setWhaleLoading(false);
      }
      
      if (fngRes && fngRes.data?.data?.[0]) setFearGreed(fngRes.data.data[0]);
      setLoading(false);
    });
  }, [coin]);

  // Load History when timeframe changes
  useEffect(() => {
    if (!coin) return;
    setHistoryLoading(true);
    api.getCryptoHistory(coin.id, historyDays)
      .then(res => {
        if (Array.isArray(res.data)) setHistory(res.data);
      })
      .catch(err => console.error(err))
      .finally(() => setHistoryLoading(false));
  }, [coin, historyDays]);

  // --- TA Calculations ---
  const analytics = useMemo(() => {
    if (loading || history.length < 14) return null;
    
    // Convert to numbers if needed (CoinGecko history returns [timestamp, price])
    // Wait, let's check what getCryptoHistory returns. 
    // In CryptoDetailPage, it's `res.data` -> `history.map(h => h.price)`. So `history` objects have `.price`.
    // Does it have high/low? CoinGecko `market_chart` only returns prices, market_caps, total_volumes.
    // For ATR we need high/low. Let's see if we can approximate or if we only have `price` (close).
    // If only `price`, ATR can't be perfectly accurate, but we can use simple standard deviation or historical volatility,
    // OR we can mock ATR as 3% of price since crypto is volatile.
    // Let's check what h has: h.price, h.timestamp.
    const closes = history.map(h => h.price);
    const current = closes[closes.length - 1];

    // 1. RSI (14 period)
    let gains = 0, losses = 0;
    for (let i = closes.length - 14; i < closes.length; i++) {
      const diff = closes[i] - closes[i - 1];
      if (diff >= 0) gains += diff;
      else losses -= diff;
    }
    const avgGain = gains / 14;
    const avgLoss = losses / 14;
    const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
    const rsi = avgLoss === 0 ? 100 : 100 - (100 / (1 + rs));

    // 2. SMA 20 & 50
    const sma = (period) => {
      if (closes.length < period) return null;
      const slice = closes.slice(-period);
      return slice.reduce((a, b) => a + b, 0) / period;
    };
    const sma20 = sma(20);
    const sma50 = sma(50);
    
    // 3. ATR Approximation for Crypto (Since we only have close prices from CoinGecko market_chart)
    // We approximate daily range as 4% of price on average, or use differences.
    // A better approx using just closes: ATR ~ 1.5 * Average Absolute Daily Change
    let absChangeSum = 0;
    for (let i = closes.length - 14; i < closes.length; i++) {
      absChangeSum += Math.abs(closes[i] - closes[i-1]);
    }
    const approxAtr = (absChangeSum / 14) * 1.5;

    return { rsi, sma20, sma50, atr: approxAtr || (current * 0.04), current };
  }, [history]);

  if (!coin) return <div className="page-wrapper"><button onClick={onBack}>Back</button></div>;

  let sentiment = 'NEUTRAL';
  let sentimentColor = 'var(--text-muted)';
  const pos7d = (coin.priceChange7d ?? 0) >= 0;
  if (history.length > 0) {
    const prices = history.map(h => h.price);
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    const mid = (min + max) / 2;
    const currentPrice = prices[prices.length - 1];
    
    // We use actual timeframe data for sentiment calculation now
    const isPositive = currentPrice >= prices[0];
    
    if (isPositive && currentPrice > mid) {
      sentiment = 'BULLISH';
      sentimentColor = 'var(--green)';
    } else if (!isPositive && currentPrice < mid) {
      sentiment = 'BEARISH';
      sentimentColor = 'var(--red)';
    }
  }

  let fngValue = '--';
  let fngLabel = 'Unknown';
  if (fearGreed) {
    fngValue = fearGreed.value;
    fngLabel = fearGreed.value_classification;
  }

  const formatHash = (hash) => {
    return hash.substring(0, 9);
  };

  const chartColor = pos7d ? '#10b981' : '#ef4444';

  const formatXAxis = (tickItem) => {
    const d = new Date(tickItem);
    if (historyDays <= 1) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    if (historyDays <= 30) return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
    return d.toLocaleDateString([], { month: 'short', year: '2-digit' });
  };

  if (loading) return (
    <div className="page-wrapper">
      <div className="page-loading">
        <div className="page-loading-spinner" />
        <span>Loading {coin?.name} details...</span>
      </div>
    </div>
  );

  return (
    <div className="page-wrapper page-container cdp-page">
      <button className="cdp-back-btn" onClick={onBack}>← Back to Market</button>

      <div className="cdp-header card">
        <img src={coin.image} alt={coin.name} className="cdp-logo" />
        <div className="cdp-title" style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', alignItems: 'flex-start' }}>
          <h1 style={{ margin: 0 }}>{coin.name}</h1>
          <span style={{ fontSize: '1rem', color: 'var(--text-muted)', fontWeight: '600' }}>{coin.symbol}</span>
          <div className="cdp-price" style={{ marginTop: '0.5rem' }}>{fmtPrice(coin.price)}</div>
        </div>
        <div className="cdp-sentiment" style={{ borderColor: sentimentColor, color: sentimentColor }}>
          {sentiment}
        </div>
      </div>

      <div className="cdp-layout">
        <div className="cdp-main">
          {/* Interactive Chart */}
          <div className="card cdp-chart-card">
            <div className="cdp-chart-header">
              <h3 className="card-title">Price Trend</h3>
              <div className="cdp-timeframes">
                {[1, 7, 30, 365, 3650].map(days => {
                  let label = '1D';
                  if (days === 7) label = '7D';
                  if (days === 30) label = '1M';
                  if (days === 365) label = '1Y';
                  if (days === 3650) label = 'ALL';
                  return (
                    <button 
                      key={days} 
                      className={`cdp-tf-btn ${historyDays === days ? 'active' : ''}`}
                      onClick={() => setHistoryDays(days)}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
            
            <div className="cdp-chart-wrapper">
              {historyLoading ? (
                <div className="cdp-chart-loading">Loading chart data...</div>
              ) : (
                <ResponsiveContainer width="100%" height={300}>
                  <AreaChart data={history} margin={{ top: 10, right: 0, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorPrice" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={chartColor} stopOpacity={0.4}/>
                        <stop offset="95%" stopColor={chartColor} stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <XAxis 
                      dataKey="timestamp" 
                      tickFormatter={formatXAxis} 
                      minTickGap={30}
                      stroke="var(--text-muted)"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis 
                      domain={['auto', 'auto']} 
                      hide={true} 
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Area 
                      type="monotone" 
                      dataKey="price" 
                      stroke={chartColor} 
                      strokeWidth={2}
                      fillOpacity={1} 
                      fill="url(#colorPrice)" 
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Market Info Bar */}
          <div className="card cdp-market-info-card">
            <h3 className="card-title" style={{ display: 'none' }}>Market Info</h3>
            <div className="cdp-market-info-grid">
              <div className="mi-item">
                <span className="mi-label">Market Cap</span>
                <span className="mi-value">{fmtUSD(detail?.marketCap || coin.marketCap)}</span>
              </div>
              <div className="mi-item">
                <span className="mi-label">Diluted Market Cap</span>
                <span className="mi-value">{fmtUSD(detail?.fullyDilutedValuation)}</span>
              </div>
              <div className="mi-item">
                <span className="mi-label">Vol 24h</span>
                <span className="mi-value">{fmtUSD(detail?.volume24h || coin.volume24h)}</span>
              </div>
              <div className="mi-item">
                <span className="mi-label">Vol / Market Cap</span>
                <span className="mi-value">
                  {((detail?.volume24h || coin.volume24h) / (detail?.marketCap || coin.marketCap)).toFixed(4)}
                </span>
              </div>
              <div className="mi-item">
                <span className="mi-label">24h Change</span>
                <span className={`mi-value ${coin.priceChange24h >= 0 ? 'positive' : 'negative'}`}>
                  {coin.priceChange24h?.toFixed(2)}%
                </span>
              </div>
              <div className="mi-item">
                <span className="mi-label">1h Change</span>
                <span className={`mi-value ${detail?.priceChange1h >= 0 ? 'positive' : 'negative'}`}>
                  {detail?.priceChange1h ? `${detail.priceChange1h.toFixed(2)}%` : '—'}
                </span>
              </div>
              <div className="mi-item">
                <span className="mi-label">24h High</span>
                <span className="mi-value positive">{fmtPrice(detail?.high24h)}</span>
              </div>
              <div className="mi-item">
                <span className="mi-label">24h Low</span>
                <span className="mi-value negative">{fmtPrice(detail?.low24h)}</span>
              </div>
              <div className="mi-item">
                <span className="mi-label">Circulating Supply</span>
                <span className="mi-value">{detail?.circulatingSupply?.toLocaleString() || coin.circulatingSupply?.toLocaleString() || '—'}</span>
              </div>
              <div className="mi-item">
                <span className="mi-label">Max Supply</span>
                <span className="mi-value">{detail?.maxSupply?.toLocaleString() || coin.maxSupply?.toLocaleString() || '∞'}</span>
              </div>
              <div className="mi-item">
                <span className="mi-label">Algorithm</span>
                <span className="mi-value">{detail?.hashing_algorithm || '—'}</span>
              </div>
              <div className="mi-item">
                <span className="mi-label">Genesis Date</span>
                <span className="mi-value" style={{ fontSize: '0.9rem' }}>{detail?.genesis_date || '—'}</span>
              </div>
            </div>
          </div>

          {/* --- Algorithmic Trading Setup --- */}
          <div style={{ marginBottom: '1.5rem' }}>
            <TradingSignalCard 
              analytics={analytics} 
              assetName={coin.symbol} 
              isSpotOnly={false} 
              formatter={fmtPrice} 
            />
          </div>

          {/* Derivatives & Futures Panel */}
          {(futures || futuresLoading) && (
            <div className="card cdp-futures-card">
              <h3 className="card-title">Derivatives & Futures (Binance)</h3>
              {futuresLoading ? (
                <div className="cdp-muted">Loading futures data...</div>
              ) : futures ? (
                <div className="cdp-market-info-grid">
                  <div className="mi-item">
                    <span className="mi-label">Open Interest (OI)</span>
                    <span className="mi-value">{fmtUSD(futures.openInterest * futures.markPrice)}</span>
                  </div>
                  <div className="mi-item">
                    <span className="mi-label">Funding Rate</span>
                    <span className={`mi-value ${futures.fundingRate >= 0 ? 'positive' : 'negative'}`}>
                      {(futures.fundingRate * 100).toFixed(4)}%
                    </span>
                  </div>
                  <div className="mi-item">
                    <span className="mi-label">Next Funding</span>
                    <span className="mi-value" style={{ fontSize: '1rem' }}>
                      <FundingCountdown nextFundingTime={futures.nextFundingTime} />
                    </span>
                  </div>
                  <div className="mi-item">
                    <span className="mi-label">Mark Price</span>
                    <span className="mi-value">{fmtPrice(futures.markPrice)}</span>
                  </div>
                  <div className="mi-item">
                    <span className="mi-label">Index Price</span>
                    <span className="mi-value">{fmtPrice(futures.indexPrice)}</span>
                  </div>
                  <div className="mi-item">
                    <span className="mi-label">Premium / Discount</span>
                    <span className={`mi-value ${futures.markPrice >= futures.indexPrice ? 'positive' : 'negative'}`} style={{ fontSize: '0.9rem' }}>
                      {((futures.markPrice - futures.indexPrice) / futures.indexPrice * 100).toFixed(4)}%
                    </span>
                  </div>
                </div>
              ) : null}
            </div>
          )}

          {loading ? (
            <div className="card"><p style={{color: 'var(--text-muted)'}}>Loading extended data...</p></div>
          ) : detail ? (
            <div className="card cdp-desc-card">
              <h3 className="card-title">About {coin.name}</h3>
              <div className="cdp-desc-text" dangerouslySetInnerHTML={{ __html: detail.description?.en || 'No description available.' }} />
              <div className="cdp-links">
                 {detail.links?.homepage?.[0] && <a href={detail.links.homepage[0]} target="_blank" rel="noreferrer" className="cdp-link-btn">Website</a>}
                 {detail.links?.subreddit_url && <a href={detail.links.subreddit_url} target="_blank" rel="noreferrer" className="cdp-link-btn">Reddit</a>}
                 {detail.links?.repos_url?.github?.[0] && <a href={detail.links.repos_url.github[0]} target="_blank" rel="noreferrer" className="cdp-link-btn">GitHub</a>}
              </div>
            </div>
          ) : null}

          {/* OI History Chart */}
          {oiHistory.length > 0 && (() => {
            const maxOI = Math.max(...oiHistory.map(x => x.oiUSD));
            const minOI = Math.min(...oiHistory.map(x => x.oiUSD));
            const latest = oiHistory[oiHistory.length - 1];
            const prev = oiHistory[0];
            const oiChange = latest && prev ? ((latest.oiUSD - prev.oiUSD) / prev.oiUSD) * 100 : 0;
            return (
              <div className="card cdp-analytics-card">
                <div className="cdp-analytics-header">
                  <div>
                    <h3 className="card-title" style={{marginBottom:'0.25rem'}}>Open Interest — 24h History</h3>
                    <p className="cdp-analytics-sub">Rising OI + rising price = trend strength. Rising OI + falling price = increasing shorts.</p>
                  </div>
                  <div className={`cdp-analytics-badge ${oiChange >= 0 ? 'positive' : 'negative'}`}>
                    {oiChange >= 0 ? '▲' : '▼'} {Math.abs(oiChange).toFixed(2)}%
                  </div>
                </div>
                <div className="cdp-oi-chart">
                  {oiHistory.map((d, i) => {
                    const range = maxOI - minOI || 1;
                    const heightPct = ((d.oiUSD - minOI) / range) * 100;
                    const isUp = i > 0 && d.oiUSD >= oiHistory[i - 1].oiUSD;
                    return (
                      <div key={i} className="cdp-oi-bar-wrap" title={`OI: $${(d.oiUSD / 1e9).toFixed(3)}B\n${new Date(d.timestamp).toLocaleTimeString()}`}>
                        <div className="cdp-oi-bar" style={{ height: `${Math.max(4, heightPct)}%`, background: isUp ? 'var(--green)' : 'var(--red)', opacity: 0.85 }} />
                      </div>
                    );
                  })}
                </div>
                <div className="cdp-oi-labels">
                  <span className="cdp-muted">Low: ${(minOI / 1e9).toFixed(2)}B</span>
                  <span style={{fontFamily:'var(--font-mono)', fontWeight:700}}>Current: ${(latest?.oiUSD / 1e9 || 0).toFixed(2)}B</span>
                  <span className="cdp-muted">High: ${(maxOI / 1e9).toFixed(2)}B</span>
                </div>
              </div>
            );
          })()}

          {/* Funding Rate History */}
          {fundingHistory.length > 0 && (() => {
            const avgRate = fundingHistory.reduce((s, d) => s + d.rate, 0) / fundingHistory.length;
            const posCount = fundingHistory.filter(d => d.rate >= 0).length;
            const negCount = fundingHistory.length - posCount;
            const bias = posCount > negCount ? 'Longs dominant' : negCount > posCount ? 'Shorts dominant' : 'Balanced';
            return (
              <div className="card cdp-analytics-card">
                <div className="cdp-analytics-header">
                  <div>
                    <h3 className="card-title" style={{marginBottom:'0.25rem'}}>Funding Rate History ({fundingHistory.length} periods)</h3>
                    <p className="cdp-analytics-sub">Green bars = longs pay shorts (bullish). Red bars = shorts pay longs (bearish). Hover for exact rate.</p>
                  </div>
                  <div className={`cdp-analytics-badge ${avgRate >= 0 ? 'positive' : 'negative'}`}>
                    Avg: {(avgRate * 100).toFixed(4)}%
                  </div>
                </div>
                <div className="cdp-funding-chart">
                  {fundingHistory.map((d, i) => {
                    const maxAbs = Math.max(...fundingHistory.map(x => Math.abs(x.rate))) || 0.0001;
                    const barHeight = (Math.abs(d.rate) / maxAbs) * 100;
                    return (
                      <div key={i} className="cdp-fund-bar-wrap" title={`${(d.rate * 100).toFixed(4)}% — ${new Date(d.timestamp).toLocaleString()}`}>
                        <div className="cdp-fund-bar-pos" style={{ height: d.rate >= 0 ? `${Math.max(2, barHeight)}%` : '2%', background: 'var(--green)', opacity: d.rate >= 0 ? 0.85 : 0.15 }} />
                        <div className="cdp-fund-bar-neg" style={{ height: d.rate < 0 ? `${Math.max(2, barHeight)}%` : '2%', background: 'var(--red)', opacity: d.rate < 0 ? 0.85 : 0.15 }} />
                      </div>
                    );
                  })}
                </div>
                <div className="cdp-oi-labels">
                  <span className="negative">Min: {(Math.min(...fundingHistory.map(x => x.rate)) * 100).toFixed(4)}%</span>
                  <span style={{fontFamily:'var(--font-mono)', color:'var(--text-secondary)'}}>{bias} ({posCount}🟢 {negCount}🔴)</span>
                  <span className="positive">Max: {(Math.max(...fundingHistory.map(x => x.rate)) * 100).toFixed(4)}%</span>
                </div>
              </div>
            );
          })()}
        </div>

        <div className="cdp-sidebar">
          <div className="card cdp-fng-card">
            <div className="cdp-label">Macro Context (Fear & Greed)</div>
            <div className="cdp-fng-row">
              <span className="cdp-fng-val" style={{ color: fngValue > 50 ? 'var(--green)' : 'var(--red)' }}>{fngValue}</span>
              <span className="cdp-fng-lbl">{fngLabel}</span>
            </div>
          </div>

          <div className="cdp-whale-card">
            <h3 className="cdp-whale-header">Exchange Whales (Binance)</h3>
            <div className="cdp-whale-history">
              {whales.length === 0 && !whaleLoading ? (
                <p className="cdp-muted">No massive trades detected recently.</p>
              ) : whaleLoading ? (
                <p className="cdp-muted">Loading whale trades...</p>
              ) : (
                <div className="cdp-whale-list">
                  {whales.slice(0, 5).map((w, i) => (
                    <div key={`${w.id}-${i}`} className="cdp-whale-row" style={{ borderLeft: `3px solid ${w.isBuy ? 'var(--green)' : 'var(--red)'}`, paddingLeft: '0.75rem' }}>
                      <div className="cdp-wr-left">
                        <div className="cdp-wr-hash">
                          <span className="cdp-wr-hash-val" style={{ color: w.isBuy ? 'var(--green)' : 'var(--red)', fontWeight: 'bold' }}>
                            {w.isBuy ? '▲ BUY' : '▼ SELL'}
                          </span>
                        </div>
                        <div className="cdp-wr-time">{new Date(w.timestamp).toLocaleTimeString()}</div>
                      </div>
                      <div className="cdp-wr-right">
                        <div className="cdp-wr-amt">{fmtUSD(w.usdValue)}</div>
                        <div className="cdp-wr-usd" style={{ color: 'var(--text-muted)' }}>
                          @ {fmtPrice(w.price)}
                        </div>
                      </div>
                    </div>
                  ))}
                  {whales.length > 5 && (
                    <button className="cdp-whale-btn" onClick={onViewTrades}>
                      See All {whales.length} Whale Trades →
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Whale Buy/Sell Pressure Meter */}
          {whales.length > 0 && (() => {
            const buyVol = whales.filter(w => w.isBuy).reduce((s, w) => s + w.usdValue, 0);
            const sellVol = whales.filter(w => !w.isBuy).reduce((s, w) => s + w.usdValue, 0);
            const total = buyVol + sellVol || 1;
            const buyPct = (buyVol / total) * 100;
            const netBuying = buyPct > 50;
            return (
              <div className="card cdp-pressure-card">
                <h3 className="card-title">Whale Pressure Meter</h3>
                <div className={`cdp-pressure-label ${netBuying ? 'positive' : 'negative'}`}>
                  {netBuying ? '🟢 Whales are NET BUYING' : '🔴 Whales are NET SELLING'}
                </div>
                <div className="cdp-pressure-bar">
                  <div className="cdp-pressure-buy" style={{ width: `${buyPct}%` }} />
                  <div className="cdp-pressure-sell" style={{ width: `${100 - buyPct}%` }} />
                </div>
                <div className="cdp-pressure-stats">
                  <span className="positive">{buyPct.toFixed(1)}% Buy ({fmtUSD(buyVol)})</span>
                  <span className="negative">{(100 - buyPct).toFixed(1)}% Sell ({fmtUSD(sellVol)})</span>
                </div>
              </div>
            );
          })()}

          {/* Long/Short Ratio */}
          {lsRatio?.current && (
            <div className="card cdp-ls-card">
              <h3 className="card-title">Long / Short Ratio</h3>
              <div className="cdp-ls-grid">
                <div className="cdp-ls-block">
                  <div className="cdp-ls-val positive">{lsRatio.current.longPct.toFixed(1)}%</div>
                  <div className="cdp-ls-lbl">Longs</div>
                </div>
                <div className="cdp-ls-block">
                  <div className="cdp-ls-val negative">{lsRatio.current.shortPct.toFixed(1)}%</div>
                  <div className="cdp-ls-lbl">Shorts</div>
                </div>
              </div>
              <div className="cdp-pressure-bar" style={{ marginTop: '0.75rem' }}>
                <div className="cdp-pressure-buy" style={{ width: `${lsRatio.current.longPct}%` }} />
                <div className="cdp-pressure-sell" style={{ width: `${lsRatio.current.shortPct}%` }} />
              </div>
              {lsRatio.current.longPct > 70 && (
                <p className="cdp-ls-warn negative">⚠️ Extreme Long Crowding — Contrarian Signal</p>
              )}
              {lsRatio.current.shortPct > 70 && (
                <p className="cdp-ls-warn positive">⚠️ Extreme Short Crowding — Squeeze Risk</p>
              )}
              {lsRatio.topTraders && (
                <div className="cdp-ls-sub">
                  <span className="cdp-muted" style={{fontSize:'0.72rem'}}>Top Traders: </span>
                  <span className="positive" style={{fontSize:'0.72rem'}}>{lsRatio.topTraders.longPct.toFixed(1)}% L</span>
                  {' / '}
                  <span className="negative" style={{fontSize:'0.72rem'}}>{lsRatio.topTraders.shortPct.toFixed(1)}% S</span>
                </div>
              )}
            </div>
          )}

          {/* Order Book Depth */}
          {depth && (
            <div className="card cdp-depth-card">
              <h3 className="card-title">Order Book Depth</h3>
              <div className="cdp-depth-bar">
                <div className="cdp-depth-bids" style={{ width: `${depth.bidPct}%` }} />
                <div className="cdp-depth-asks" style={{ width: `${depth.askPct}%` }} />
              </div>
              <div className="cdp-depth-stats">
                <span className="positive">Bids {depth.bidPct.toFixed(1)}% — {fmtUSD(depth.totalBidUSD)}</span>
                <span className="negative">Asks {depth.askPct.toFixed(1)}% — {fmtUSD(depth.totalAskUSD)}</span>
              </div>
              <div className="cdp-depth-table">
                <div className="cdp-depth-col">
                  {depth.bids.slice(0, 8).map((b, i) => (
                    <div key={i} className="cdp-depth-row">
                      <span className="positive" style={{fontSize:'0.72rem', fontFamily:'var(--font-mono)'}}>{fmtPrice(b.price)}</span>
                      <span className="cdp-depth-qty">{b.qty.toFixed(4)}</span>
                    </div>
                  ))}
                </div>
                <div className="cdp-depth-col" style={{textAlign:'right'}}>
                  {depth.asks.slice(0, 8).map((a, i) => (
                    <div key={i} className="cdp-depth-row" style={{justifyContent:'flex-end'}}>
                      <span className="cdp-depth-qty">{a.qty.toFixed(4)}</span>
                      <span className="negative" style={{fontSize:'0.72rem', fontFamily:'var(--font-mono)'}}>{fmtPrice(a.price)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
