// تشغيل اللعبة على Cloudflare: كل الغرف جوّا Durable Object واحد، فالخطة المجانية بتكفيه حتى لو ضل شغال طول اليوم
import { DurableObject } from 'cloudflare:workers';
import { randomBytes } from 'node:crypto';
import hubModule from './hub.js';

const SILENT_MS = 100_000; // المتصفح ببعت ping كل 25 ثانية

export class Hub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      // إذا ما في CODE_SECRET بالإعدادات، بنولّد واحد وبنحفظه للأبد
      let secret = env.CODE_SECRET || (await ctx.storage.get('secret'));
      if (!secret) { secret = randomBytes(32).toString('hex'); await ctx.storage.put('secret', secret); }
      this.hub = hubModule.createHub({ ...env, CODE_SECRET: secret });
    });
    this.socks = new Set();
    this.sweep = null;
  }

  async fetch(req) {
    const url = new URL(req.url).pathname;
    if (url !== '/ws') {
      const body = req.method === 'POST' ? (await req.text()).slice(0, 2000) : '';
      const [status, o] = this.hub.api(req.method, url, body);
      return Response.json(o, { status, headers: { 'cache-control': 'no-store' } });
    }
    const [client, raw] = Object.values(new WebSocketPair());
    raw.accept();
    const ws = {
      seen: Date.now(),
      get readyState() { return raw.readyState; },
      send(s) { try { raw.send(s); } catch { /* انقطع */ } },
      close() { try { raw.close(1000); } catch { /* مسكّر */ } },
    };
    const gone = () => { if (this.socks.delete(ws)) this.hub.close(ws); if (!this.socks.size) { clearInterval(this.sweep); this.sweep = null; } };
    ws.gone = gone;
    this.hub.open(ws);
    this.socks.add(ws);
    raw.addEventListener('message', (e) => {
      ws.seen = Date.now();
      if (typeof e.data === 'string' && e.data.length <= 32 * 1024) this.hub.message(ws, e.data);
    });
    raw.addEventListener('close', () => { ws.close(); gone(); });
    raw.addEventListener('error', gone);
    this.sweep ??= setInterval(() => { for (const x of [...this.socks]) if (Date.now() - x.seen > SILENT_MS) { x.close(); x.gone(); } }, 30_000);
    return new Response(null, { status: 101, webSocket: client });
  }
}

export default {
  fetch(req, env) {
    const url = new URL(req.url).pathname;
    if (url === '/health') return new Response('ok');
    if (url === '/ws' && req.headers.get('upgrade') !== 'websocket') return new Response('websocket', { status: 426 });
    if (url === '/ws' || url.startsWith('/api/')) return env.HUB.get(env.HUB.idFromName('main')).fetch(req);
    return new Response('الصفحة مش موجودة', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  },
};
