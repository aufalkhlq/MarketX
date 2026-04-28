# Data OnChain - Quickstart Guide

## 🚀 Quick Setup

### 1. Install Redis
```bash
# On Windows (using WSL or Windows package manager)
# Download from: https://github.com/microsoftarchive/redis/releases
# Or use Docker:
docker run -d -p 6379:6379 redis:latest
```

### 2. Backend Setup
```bash
cd server
npm install
npm run dev
```
Server will run on `http://localhost:5000`

### 3. Frontend Setup (in a new terminal)
```bash
cd client
npm install
npm start
```
App will open at `http://localhost:3000`

## 📊 Features Overview

### Crypto Tab
- View top 50 cryptocurrencies
- See 24h price changes
- Monitor market cap and volume
- Click coins to see detailed info

### Forex Tab
- Track precious metals (XAUUSD)
- Monitor major currency pairs (EUR/USD, GBP/USD, etc.)
- View bid/ask prices
- See real-time price changes

### Indonesian Stocks Tab
- View JSX market overview
- Monitor top 20 Indonesian stocks
- See price movements and volumes
- Check P/E ratios and sector info

### Watchlist
- Save favorite assets (crypto, forex, stocks)
- Quick access to tracked items
- Remove items when needed

### Portfolio
- Add your holdings with quantity and entry price
- Track total investment cost
- Monitor multiple asset types
- Manage portfolio entries

## 🔧 Troubleshooting

### Redis Connection Error
Make sure Redis is running:
```bash
# Check if Redis is running
redis-cli ping
# Should return: PONG
```

### Port Already in Use
- Change PORT in `.env` for backend
- Change port in frontend: `PORT=3001 npm start`

### API Errors
1. Check backend server is running
2. Verify CORS_ORIGIN in `.env`
3. Check browser console for errors

### Data Not Loading
1. Clear browser cache
2. Restart both frontend and backend
3. Check network tab in DevTools

## 📝 API Data Sources

- **Crypto**: CoinGecko API (free, no key required)
- **Gold (XAUUSD)**: Metals.live API (free)
- **Forex & Stocks**: Currently mock data (ready for real API integration)

## 🔐 Adding Real API Keys

To use real data, update in `server/.env`:
```env
COINGECKO_API_KEY=your_key_here
ALPHA_VANTAGE_API_KEY=your_key_here
FINNHUB_API_KEY=your_key_here
```

Then update services to use these keys.

## 📱 Deploy to Production

### Backend (example: Heroku)
```bash
cd server
heroku create your-app-name
heroku config:set REDIS_URL=<your-redis-url>
heroku config:set CORS_ORIGIN=your-frontend-url
git push heroku main
```

### Frontend (example: Vercel)
```bash
cd client
npm install -g vercel
vercel
```

Set API endpoint in environment variables.
