<!-- Project-specific instructions for Data OnChain Dashboard -->

# Data OnChain Dashboard - Setup Instructions

## Project Overview
A fullstack JavaScript application for displaying real-time data from cryptocurrency, forex, and Indonesian stock markets with portfolio tracking and watchlist features.

- **Backend**: Node.js + Express with Redis caching
- **Frontend**: React with modern UI
- **Features**: Live price updates, watchlist, portfolio tracking

## Setup Checklist

- [x] Project structure created
- [x] Backend configuration files added
- [x] React frontend initialized
- [x] API services configured
- [x] Redis caching setup
- [ ] Install dependencies (run: `npm install` in both folders)
- [ ] Configure Redis (download or use Docker)
- [ ] Start backend: `cd server && npm run dev`
- [ ] Start frontend: `cd client && npm start` (in new terminal)

## Key Files

- **Backend Main**: `server/server.js`
- **Frontend Main**: `client/src/App.js`
- **API Services**: `client/src/services/api.js`
- **Crypto Service**: `server/services/cryptoService.js`
- **Forex Service**: `server/services/forexService.js`
- **Indonesian Stocks Service**: `server/services/indonesianStockService.js`

## Environment Configuration

1. Copy `.env.example` to `.env` in server directory
2. Update `REDIS_URL` if needed
3. Add optional API keys for enhanced data

## Running the Application

```bash
# Option 1: Run both servers (from root)
npm install
npm run dev

# Option 2: Run separately
cd server && npm run dev
# In another terminal:
cd client && npm start
```

## API Endpoints

- Crypto: `GET /api/crypto/top`
- Forex: `GET /api/forex/pairs`
- Indonesian Stocks: `GET /api/stocks/id/top`
- Watchlist: `POST /api/watchlist/add`
- Portfolio: `POST /api/portfolio/add`

## Frontend Pages

1. **Crypto** - Top 50 cryptocurrencies
2. **Forex** - Major forex pairs and precious metals
3. **Indonesian Stocks** - IDX market data
4. **Watchlist** - Saved assets
5. **Portfolio** - Investment tracking

## Real-time Updates

Uses Socket.io for real-time price updates. Clients can subscribe to specific assets.

## Data Caching

Redis is used to cache data for 5 minutes (300 seconds) to improve performance and reduce API calls.

## Testing

Access the app at http://localhost:3000 after starting both servers.
