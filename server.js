// Run: npm i ws && node server.js   (serves index.html/game.js and the game WebSocket on one port)
const http = require('http'), fs = require('fs'), path = require('path'), { WebSocketServer } = require('ws');
const types = { '.html': 'text/html', '.js': 'text/javascript' };
const srv = http.createServer((q, r) => {
  let f = q.url.split('?')[0]; if (f === '/') f = '/index.html';
  if (!['/index.html', '/game.js'].includes(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': types[path.extname(f)] });
  fs.createReadStream(path.join(__dirname, f)).pipe(r);
});
const wss = new WebSocketServer({ server: srv });
const P = new Map(); let nid = 1, st = 'lobby', end = 0, mon = null, res = '';
const v3 = a => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

wss.on('connection', ws => {
  const id = nid++, p = { id, ws, n: '?', p: [0, 0, 0], q: [0, 0, 0, 1], l: [0, 0, 0], r: [0, 0, 0], a: true };
  P.set(id, p); ws.send(JSON.stringify({ t: 'hi', id }));
  ws.on('message', m => {
    let d; try { d = JSON.parse(m); } catch { return; }
    if (d.t === 'join') p.n = String(d.name).slice(0, 16);
    else if (d.t === 'p' && v3(d.p) && v3(d.l) && v3(d.r) && Array.isArray(d.q) && d.q.length === 4 && d.q.every(Number.isFinite)) { p.p = d.p; p.q = d.q; p.l = d.l; p.r = d.r; }
    else if (d.t === 'grab' && st === 'round' && mon === id) {   // server decides eliminations
      const v = P.get(d.id);
      if (v && v.a && v.id !== id && [p.l, p.r].some(h => dist(h, v.p) < 1.2)) v.a = false;
    }
  });
  ws.on('close', () => P.delete(id));
});

setInterval(() => {
  const now = Date.now(), n = P.size;
  if (st === 'lobby' && n >= 2) { st = 'countdown'; end = now + 10000; }               // exactly 10 s
  else if (st === 'countdown') {
    if (n < 2) st = 'lobby';
    else if (now >= end) { const ids = [...P.keys()]; mon = ids[Math.random() * ids.length | 0]; P.forEach(p => p.a = true); st = 'round'; end = now + 180000; } // exactly 180 s
  } else if (st === 'round') {
    const alive = [...P.values()].filter(p => p.id !== mon && p.a).length;
    if (!P.has(mon) || n < 2) { res = 'Round aborted'; st = 'ending'; end = now + 5000; }
    else if (alive === 0) { res = 'MONSTER WINS'; st = 'ending'; end = now + 5000; }
    else if (now >= end) { res = 'SURVIVORS WIN'; st = 'ending'; end = now + 5000; }
  } else if (st === 'ending' && now >= end) { st = 'lobby'; mon = null; res = ''; }
  const msg = JSON.stringify({ t: 's', st, ms: Math.max(0, end - now), mon, res, pl: [...P.values()].map(p => ({ id: p.id, n: p.n, p: p.p, q: p.q, l: p.l, r: p.r, a: p.a })) });
  P.forEach(p => { if (p.ws.readyState === 1) p.ws.send(msg); });
}, 66);
srv.listen(process.env.PORT || 3000, () => console.log('listening'));
