import React, { useState } from 'react';
import Header from './components/Header';
import DashboardPage from './pages/DashboardPage';
import CryptoPage from './pages/CryptoPage';
import CryptoDetailPage from './pages/CryptoDetailPage';
import WhaleHistoryPage from './pages/WhaleHistoryPage';
import ExchangeTradesPage from './pages/ExchangeTradesPage';
import ForexPage from './pages/ForexPage';
import ForexDetailPage from './pages/ForexDetailPage';
import StocksPage from './pages/StocksPage';
import StocksDetailPage from './pages/StocksDetailPage';
import MarketMoversPage from './pages/MarketMoversPage';
import TradingAnalysisPage from './pages/TradingAnalysisPage';
import StockScreenerPage from './pages/StockScreenerPage';
import WatchlistPage from './pages/WatchlistPage';
import PortfolioPage from './pages/PortfolioPage';
import './App.css';

function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [activeCoin, setActiveCoin] = useState(null);
  const [activePair, setActivePair] = useState(null);
  const [activeStock, setActiveStock] = useState(null);

  const navigateToCryptoDetail = (coin) => {
    setActiveCoin(coin);
    setActiveTab('crypto-detail');
  };

  const navigateToForexDetail = (pair) => {
    setActivePair(pair);
    setActiveTab('forex-detail');
  };

  const navigateToStockDetail = (symbol) => {
    setActiveStock(symbol);
    setActiveTab('stock-detail');
  };

  const renderPage = () => {
    switch (activeTab) {
      case 'dashboard': return <DashboardPage onCryptoClick={navigateToCryptoDetail} onForexClick={navigateToForexDetail} onStockClick={navigateToStockDetail} />;
      case 'crypto':    return <CryptoPage onCoinClick={navigateToCryptoDetail} />;
      case 'crypto-detail': return <CryptoDetailPage coin={activeCoin} onBack={() => setActiveTab('crypto')} onViewWhales={() => setActiveTab('whale-history')} onViewTrades={() => setActiveTab('exchange-trades')} />;
      case 'whale-history': return <WhaleHistoryPage onBack={() => setActiveTab('crypto-detail')} />;
      case 'exchange-trades': return <ExchangeTradesPage coin={activeCoin} onBack={() => setActiveTab('crypto-detail')} />;
      case 'forex':     return <ForexPage onPairClick={navigateToForexDetail} />;
      case 'forex-detail': return <ForexDetailPage pairId={activePair} onBack={() => setActiveTab('forex')} />;
      case 'stocks':    return <StocksPage onStockClick={navigateToStockDetail} />;
      case 'stock-detail': return <StocksDetailPage symbol={activeStock} onBack={() => setActiveTab('stocks')} />;
      case 'market-movers': return <MarketMoversPage onStockClick={navigateToStockDetail} />;
      case 'trading-analysis': return <TradingAnalysisPage symbol={activeStock} onStockClick={navigateToStockDetail} onBack={() => setActiveTab(activeStock ? 'stock-detail' : 'stocks')} />;
      case 'screener': return <StockScreenerPage onStockClick={navigateToStockDetail} />;
      case 'watchlist': return <WatchlistPage />;
      case 'portfolio': return <PortfolioPage />;
      default:          return <DashboardPage onCryptoClick={navigateToCryptoDetail} onForexClick={navigateToForexDetail} onStockClick={navigateToStockDetail} />;
    }
  };

  return (
    <div className="app">
      <Header activeTab={activeTab} onTabChange={setActiveTab} />
      <main className="app-main">
        {renderPage()}
      </main>
      <footer className="app-footer">
        <p>© 2025 Data OnChain — Live market data for informational purposes only.</p>
      </footer>
    </div>
  );
}

export default App;
