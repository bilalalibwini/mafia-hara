'use strict';
// تشغيل اللعبة على Node: جهازك أو Render أو Docker
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');
const { createHub } = require('./hub');

const PORT = process.env.PORT || 3000;
const hub = createHub(process.env);

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml' };
const files = new Map();
(function load(dir, base) {
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    if (f.isDirectory()) load(path.join(dir, f.name), base + f.name + '/');
    else files.set(base + f.name, { body: fs.readFileSync(path.join(dir, f.name)), type: TYPES[path.extname(f.name)] || 'application/octet-stream' });
  }
})(path.join(__dirname, 'public'), '/');


const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  if (url === '/health') return res.end('ok');
  if (url.startsWith('/api/')) {
    let body = '';
    req.setEncoding('utf8');
    req.on('data', (d) => { body += d; if (body.length > 2000) req.destroy(); });
    req.on('end', () => {
      const [status, o] = hub.api(req.method, url, body);
      res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
      res.end(JSON.stringify(o));
    });
    return;
  }
  const f = files.get({ '/': '/index.html', '/admin': '/admin.html' }[url] || url);
  if (!f) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); return res.end('الصفحة مش موجودة'); }
  res.writeHead(200, {
    'content-type': f.type,
    'cache-control': url.startsWith('/fonts/') ? 'public, max-age=31536000' : 'no-cache',
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'no-referrer',
    'content-security-policy': "default-src 'self'; connect-src 'self' ws: wss:; media-src 'self' blob: mediastream:; img-src 'self' data:; frame-ancestors 'none'",
  });
  res.end(f.body);
});

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 32 * 1024 });
wss.on('connection', (ws) => {
  hub.open(ws);
  ws.live = true;
  ws.on('pong', () => { ws.live = true; });
  ws.on('error', () => {});
  ws.on('close', () => hub.close(ws));
  ws.on('message', (raw) => hub.message(ws, raw));
});

setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.live) { ws.terminate(); continue; }
    ws.live = false;
    ws.ping();
  }
}, 25_000).unref();

server.listen(PORT, () => console.log(`اللعبة شغالة: http://localhost:${PORT}`));
