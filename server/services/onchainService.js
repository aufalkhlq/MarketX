const WebSocket = require('ws');
const cache = require('../config/redis');

class OnChainService {
  constructor(io) {
    this.io = io;
    this.ws = null;
    this.reconnectTimer = null;
    this.THRESHOLD_BTC = 15; // Target transactions >= 15 BTC
  }

  start() {
    this.connect();
    this.connectLiquidations();
  }

  connect() {
    if (this.ws) {
      this.ws.close();
    }

    console.log('🔗 Connecting to Blockchain.com WS...');
    this.ws = new WebSocket('wss://ws.blockchain.info/inv');

    this.ws.on('open', () => {
      console.log('✅ Connected to On-Chain BTC Stream');
      // Subscribe to unconfirmed transactions
      this.ws.send(JSON.stringify({ op: 'unconfirmed_sub' }));
    });

    this.ws.on('message', (data) => {
      try {
        const tx = JSON.parse(data);
        if (tx.op === 'utx') {
          let totalValueSatoshis = 0;
          tx.x.out.forEach(out => {
            totalValueSatoshis += out.value;
          });
          
          const btcValue = totalValueSatoshis / 100000000;
          
          if (btcValue >= this.THRESHOLD_BTC) {
            const whaleAlert = {
              hash: tx.x.hash,
              amount: btcValue,
              timestamp: tx.x.time * 1000 || Date.now(),
              coin: 'BTC'
            };
            
            // Broadcast to all connected clients
            this.io.emit('whale_alert', whaleAlert);

            // Save to persistent history file
            const fs = require('fs');
            const path = require('path');
            const dataPath = path.join(__dirname, '../data');
            const file = path.join(dataPath, 'whales_history.json');
            
            if (!fs.existsSync(dataPath)) {
              fs.mkdirSync(dataPath, { recursive: true });
            }
            
            let hist = [];
            if (fs.existsSync(file)) {
              try {
                hist = JSON.parse(fs.readFileSync(file, 'utf8'));
              } catch(e) {}
            }
            
            if (!hist.some(h => h.hash === whaleAlert.hash)) {
              hist.unshift(whaleAlert);
              // Limit the file size to 10,000 to prevent infinite growth
              if (hist.length > 10000) hist.pop();
              fs.writeFileSync(file, JSON.stringify(hist));
            }
          }
        }
      } catch (err) {
        // Ignore parse errors
      }
    });

    this.ws.on('close', () => {
      console.log('⚠️ On-Chain WS Disconnected. Reconnecting in 5s...');
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = setTimeout(() => this.connect(), 5000);
    });

    this.ws.on('error', (error) => {
      console.error('On-Chain WS Error:', error.message);
      this.ws.close(); // will trigger reconnect via 'close' event
    });
  }

  connectLiquidations() {
    if (this.liqWs) {
      this.liqWs.close();
    }

    console.log('🔥 Connecting to Binance Liquidations Stream...');
    this.liqWs = new WebSocket('wss://fstream.binance.com/ws/!forceOrder@arr');

    this.liqWs.on('open', () => {
      console.log('✅ Connected to Binance Liquidations');
    });

    this.liqWs.on('message', (data) => {
      try {
        const payload = JSON.parse(data);
        if (payload.e === 'forceOrder') {
          const order = payload.o;
          const symbol = order.s;
          const side = order.S; // SELL = Long liquidated, BUY = Short liquidated
          const price = parseFloat(order.ap);
          const quantity = parseFloat(order.q);
          const usdValue = price * quantity;
          
          // Only broadcast significant liquidations (> $50k) to avoid spamming the UI
          if (usdValue >= 50000) {
            const liquidation = {
              symbol,
              side,
              price,
              quantity,
              usdValue,
              timestamp: order.T
            };
            this.io.emit('liquidation', liquidation);
          }
        }
      } catch (err) {
        // Ignore parse errors
      }
    });

    this.liqWs.on('close', () => {
      console.log('⚠️ Binance Liquidations WS Disconnected. Reconnecting in 5s...');
      clearTimeout(this.liqReconnectTimer);
      this.liqReconnectTimer = setTimeout(() => this.connectLiquidations(), 5000);
    });

    this.liqWs.on('error', (error) => {
      console.error('Binance Liquidations WS Error:', error.message);
      this.liqWs.close();
    });
  }
}

module.exports = OnChainService;
