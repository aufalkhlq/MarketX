const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const http = require('http');
const socketIo = require('socket.io');
const redisClient = require('./config/redis');

// Load environment variables
dotenv.config();

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
    methods: ['GET', 'POST']
  }
});

// Start On-Chain Live Stream
const OnChainService = require('./services/onchainService');
const onChainService = new OnChainService(io);
onChainService.start();

// Start Background Setup Scanner
const ScannerService = require('./services/scannerService');
ScannerService.start();

// Middleware
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:3000'
}));
app.use(express.json());

// Routes
const cryptoRoutes = require('./routes/crypto');
const forexRoutes = require('./routes/forex');
const indonesianStockRoutes = require('./routes/indonesianStocks');
const watchlistRoutes = require('./routes/watchlist');
const portfolioRoutes = require('./routes/portfolio');
const scannerRoutes = require('./routes/scanner');
const tradingRoutes = require('./routes/trading');

app.use('/api/crypto', cryptoRoutes);
app.use('/api/forex', forexRoutes);
app.use('/api/stocks/id', indonesianStockRoutes);
app.use('/api/watchlist', watchlistRoutes);
app.use('/api/portfolio', portfolioRoutes);
app.use('/api/scanner', scannerRoutes);
app.use('/api/trading', tradingRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK' });
});

// Socket.io for real-time updates
io.on('connection', (socket) => {
  console.log('New user connected:', socket.id);

  socket.on('subscribe_crypto', (data) => {
    socket.join(`crypto-${data.symbol}`);
    console.log(`User subscribed to crypto: ${data.symbol}`);
  });

  socket.on('subscribe_forex', (data) => {
    socket.join(`forex-${data.pair}`);
    console.log(`User subscribed to forex: ${data.pair}`);
  });

  socket.on('subscribe_stock', (data) => {
    socket.join(`stock-${data.symbol}`);
    console.log(`User subscribed to stock: ${data.symbol}`);
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Internal server error' });
});

// Start server
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`\n🚀 Server running on http://localhost:${PORT}`);
  console.log(`📝 Environment: ${process.env.NODE_ENV}`);
  console.log(`⏰ Started at ${new Date().toLocaleTimeString()}\n`);
});

module.exports = { app, server, io };
