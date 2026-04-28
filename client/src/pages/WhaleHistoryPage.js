import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import './WhaleHistoryPage.css';

const fmtPrice = (n) => n != null ? new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n) : '—';
const formatHash = (hash) => hash.substring(0, 16) + '...';

export default function WhaleHistoryPage({ onBack }) {
  const [whales, setWhales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [btcPrice, setBtcPrice] = useState(0);
  const LIMIT = 50;

  useEffect(() => {
    // Fetch live BTC price for calculations
    api.getCryptoDetail('bitcoin').then(res => {
      if (res.data?.price) setBtcPrice(res.data.price);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    api.getCryptoWhales(page, LIMIT)
      .then(res => {
        if (res.data && Array.isArray(res.data.data)) {
          setWhales(res.data.data);
          setTotalPages(res.data.totalPages || 1);
        }
      })
      .catch(err => console.error(err))
      .finally(() => setLoading(false));
  }, [page]);

  return (
    <div className="page-wrapper page-container wh-page">
      <button className="wh-back-btn" onClick={onBack}>← Back to Detail</button>

      <div className="wh-header card">
        <div className="wh-title">
          <h1>Whale Transaction History</h1>
          <p>A permanent archive of all unconfirmed Bitcoin transfers exceeding 15 BTC captured by our node.</p>
        </div>
      </div>

      <div className="card wh-table-card">
        {loading && whales.length === 0 ? (
          <div className="wh-loading">Loading historical data...</div>
        ) : (
          <>
            <div className="wh-table-container">
              <table className="wh-table">
                <thead>
                  <tr>
                    <th>Date & Time</th>
                    <th>Transaction Hash</th>
                    <th className="wh-right">BTC Amount</th>
                    <th className="wh-right">USD Value (Live)</th>
                  </tr>
                </thead>
                <tbody>
                  {whales.map((w, idx) => (
                    <tr key={`${w.hash}-${idx}`}>
                      <td className="wh-time">{new Date(w.timestamp).toLocaleString()}</td>
                      <td>
                        <a 
                          href={`https://www.blockchain.com/btc/tx/${w.hash}`} 
                          target="_blank" 
                          rel="noreferrer"
                          className="wh-hash-link"
                        >
                          {formatHash(w.hash)}
                        </a>
                      </td>
                      <td className="wh-right wh-amt">{w.amount.toFixed(4)} BTC</td>
                      <td className="wh-right wh-usd">{btcPrice > 0 ? fmtPrice(w.amount * btcPrice) : '—'}</td>
                    </tr>
                  ))}
                  {whales.length === 0 && !loading && (
                    <tr>
                      <td colSpan="4" className="wh-empty">No historical data available yet.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="wh-pagination">
                <button 
                  className="wh-page-btn" 
                  disabled={page === 1} 
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                >
                  Previous
                </button>
                <span className="wh-page-info">Page {page} of {totalPages}</span>
                <button 
                  className="wh-page-btn" 
                  disabled={page === totalPages} 
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
