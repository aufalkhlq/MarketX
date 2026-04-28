# On-Chain Data Dashboard

A fullstack web application for displaying real-time data from cryptocurrency, forex, and Indonesian stock markets with portfolio tracking and watchlist features.

## Features

- **Cryptocurrency Data**: Real-time crypto prices, market cap, and 24h changes
- **Forex Pairs**: Track major forex pairs including XAUUSD, EURUSD, GBPUSD, etc.
- **Indonesian Stocks**: Monitor Indonesian stock market (IDX) with top stocks
- **Live Price Updates**: Real-time updates using WebSocket
- **Watchlist**: Add/remove favorite assets to watch
- **Portfolio Tracking**: Track your investments with entry price and quantity
- **Redis Caching**: Fast data retrieval with Redis caching
- **Responsive Design**: Works on desktop, tablet, and mobile

## Project Structure

```
.
├── server/                  # Node.js + Express backend
│   ├── config/             # Configuration files
│   │   └── redis.js        # Redis configuration
│   ├── services/           # Business logic
│   │   ├── cryptoService.js
│   │   ├── forexService.js
│   │   └── indonesianStockService.js
│   ├── routes/             # API endpoints
│   │   ├── crypto.js
│   │   ├── forex.js
│   │   ├── indonesianStocks.js
│   │   ├── watchlist.js
│   │   └── portfolio.js
│   ├── .env.example        # Environment variables example
│   ├── package.json
│   └── server.js           # Main server file
│
└── client/                 # React frontend
    ├── public/             # Static files
    ├── src/
    │   ├── components/     # React components
    │   │   └── Header.js
    │   ├── pages/          # Page components
    │   │   ├── CryptoPage.js
    │   │   ├── ForexPage.js
    │   │   ├── StocksPage.js
    │   │   ├── WatchlistPage.js
    │   │   └── PortfolioPage.js
    │   ├── services/       # API services
    │   │   └── api.js
    │   ├── App.js
    │   ├── App.css
    │   └── index.js
    └── package.json
```

## Tech Stack

### Backend
- **Node.js** - Runtime environment
- **Express.js** - Web framework
- **Redis** - Caching layer
- **Socket.io** - Real-time communication
- **Axios** - HTTP client

### Frontend
- **React** - UI framework
- **React Router** - Navigation
- **Socket.io Client** - Real-time updates
- **Recharts** - Charts and graphs
- **Lucide React** - Icons

### APIs Used
- **CoinGecko API** - Cryptocurrency data (free)
- **Metals.live API** - Gold prices
- **Local mock data** - Forex and Indonesian stocks

## Installation

### Prerequisites
- Node.js (v14+)
- Redis server running locally or remotely
- npm or yarn

### Backend Setup

1. Navigate to the server directory:
   ```bash
   cd server
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Create `.env` file from `.env.example`:
   ```bash
   cp .env.example .env
   ```

4. Update `.env` with your configuration:
   ```
   PORT=5000
   NODE_ENV=development
   REDIS_URL=redis://localhost:6379
   CORS_ORIGIN=http://localhost:3000
   ```

5. Start the server:
   ```bash
   npm run dev
   ```
   Or for production:
   ```bash
   npm start
   ```

### Frontend Setup

1. Navigate to the client directory:
   ```bash
   cd client
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the development server:
   ```bash
   npm start
   ```

4. Open [http://localhost:3000](http://localhost:3000) in your browser

## API Endpoints

### Cryptocurrency
- `GET /api/crypto/top?limit=50` - Get top cryptocurrencies
- `GET /api/crypto/:coinId` - Get cryptocurrency detail
- `GET /api/crypto/search/:query` - Search cryptocurrencies

### Forex
- `GET /api/forex/pairs?pairs=XAUUSD,EURUSD` - Get forex pairs
- `GET /api/forex/:pair` - Get specific forex pair
- `GET /api/forex/:pair/history?days=7` - Get historical data

### Indonesian Stocks
- `GET /api/stocks/id/overview` - Get market overview
- `GET /api/stocks/id/top?limit=10` - Get top stocks
- `GET /api/stocks/id/:symbol` - Get stock detail
- `GET /api/stocks/id/search/:query` - Search stocks
- `GET /api/stocks/id/:symbol/history?days=30` - Get historical data

### Watchlist
- `GET /api/watchlist?userId=default` - Get watchlist
- `POST /api/watchlist/add` - Add to watchlist
- `POST /api/watchlist/remove` - Remove from watchlist

### Portfolio
- `GET /api/portfolio?userId=default` - Get portfolio
- `POST /api/portfolio/add` - Add to portfolio
- `POST /api/portfolio/remove` - Remove from portfolio
- `POST /api/portfolio/update` - Update portfolio entry

## Configuration

### Environment Variables

Create a `.env` file in the server directory:

```env
# Server Configuration
PORT=5000
NODE_ENV=development

# Redis Configuration
REDIS_URL=redis://localhost:6379

# CORS
CORS_ORIGIN=http://localhost:3000

# Optional: API Keys for enhanced data
COINGECKO_API_KEY=
ALPHA_VANTAGE_API_KEY=
FINNHUB_API_KEY=
```

## Usage

1. **View Cryptocurrencies**: Navigate to the Crypto tab to see top cryptocurrencies
2. **Track Forex Pairs**: Check forex data including gold, EUR/USD, and other pairs
3. **Monitor Indonesian Stocks**: View Indonesian stock market data and top stocks
4. **Manage Watchlist**: Add favorite assets to your watchlist for quick access
5. **Track Portfolio**: Add your investments with quantity and entry price

## Notes

- The application uses mock data for forex and Indonesian stocks. For production, integrate with real forex and stock market APIs
- Redis caching requires a running Redis instance
- WebSocket real-time updates require both client and server to be running
- Data is cached for 5 minutes to reduce API calls

## Future Enhancements

- [ ] User authentication and multi-user support
- [ ] Advanced charting with candlestick charts
- [ ] Price alerts and notifications
- [ ] Technical indicators
- [ ] Trading history and analytics
- [ ] Mobile app with React Native
- [ ] Dark mode theme
- [ ] Multi-language support

## License

ISC

## Support

For issues and questions, please create an issue in the repository.
