const WebSocket = require('ws');

const ws = new WebSocket('wss://ws.blockchain.info/inv');

ws.on('open', () => {
  console.log('Connected to Blockchain.com WS');
  ws.send(JSON.stringify({ op: 'unconfirmed_sub' }));
});

ws.on('message', (data) => {
  const tx = JSON.parse(data);
  if (tx.op === 'utx') {
    let totalValue = 0;
    tx.x.out.forEach(out => {
      totalValue += out.value;
    });
    const btcValue = totalValue / 100000000;
    if (btcValue > 5) { // 5 BTC
      console.log(`Whale Alert! ${btcValue.toFixed(2)} BTC transferred. Hash: ${tx.x.hash}`);
    }
  }
});

setTimeout(() => {
  ws.close();
  console.log('Test finished.');
}, 10000);
