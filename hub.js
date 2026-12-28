'use strict';
// الغرف والرسائل والبيع. نفس الملف بشتغل على Node (server.js) وعلى Cloudflare (worker.js)
const { randomInt, createHash, timingSafeEqual } = require('crypto');
const { Room } = require('./game');
const { Codes } = require('./codes');

const EMPTY_ROOM_MS = 10 * 60_000;

function createHub(vars) {
  const MAX_ROOMS = Number(vars.MAX_ROOMS) || 1000;

  // سيرفرات الاتصال الصوتي. ضيف TURN عن طريق ICE_SERVERS إذا في لاعبين ما بسمعوا بعض (التفاصيل بملف README)
  let iceServers = [{ urls: 'stun:stun.l.google.com:19302' }];
  if (vars.ICE_SERVERS) {
    try { iceServers = JSON.parse(vars.ICE_SERVERS); } catch { console.error('ICE_SERVERS مش JSON صحيح، تم تجاهله'); }
  }

  // ---------- البيع ----------
  const env = (k) => String(vars[k] || '').trim();
  const codes = new Codes(env('CODE_SECRET'), env('REVOKED_CODES'));
  const admin = env('ADMIN_PASSWORD').length >= 12 ? env('ADMIN_PASSWORD') : null;
  const shop = {
    price: env('PRICE') || '10 شيكل', days: 30,
    payTo: env('PAY_TO'), payName: env('PAY_NAME'), whatsapp: env('WHATSAPP').replace(/\D/g, ''),
  };
  shop.open = codes.on && !!shop.payTo && !!shop.whatsapp; // الشراء بفتح لحاله لما تنحط البيانات
  if (!codes.on) console.log('الإضافات مسكّرة: حط CODE_SECRET (24 حرف عالأقل)');
  else if (!shop.open) console.log('الأكواد شغالة، بس صفحة الشراء بدها PAY_TO و WHATSAPP');

  const digest = (s) => createHash('sha256').update(String(s)).digest();
  let badTries = { n: 0, at: 0 };
  function adminApi(m) {
    if (!admin || !codes.on) return [503, { error: 'صفحة الإدارة بدها ADMIN_PASSWORD (12 حرف عالأقل) و CODE_SECRET.' }];
    const now = Date.now();
    if (now - badTries.at > 60_000) badTries = { n: 0, at: now };
    if (badTries.n >= 10) return [429, { error: 'محاولات كثيرة. استنى دقيقة.' }];
    if (!timingSafeEqual(digest(m.password), digest(admin))) { badTries.n++; return [403, { error: 'كلمة السر غلط.' }]; }
    if (typeof m.check === 'string') return [200, codes.check(m.check)];
    if (![7, 30, 90, 365].includes(m.days)) return [400, { error: 'المدة مش صحيحة.' }];
    return [200, codes.issue(m.days)];
  }

  // ---------- الغرف ----------
  const rooms = new Map(); // code -> { room, socks: Map(playerId -> ws), chat: [], emptySince }

  function createRoom() {
    if (rooms.size >= MAX_ROOMS) return null;
    let code;
    do code = String(randomInt(10000, 100000)); while (rooms.has(code));
    const r = { socks: new Map(), chat: [], emptySince: Date.now(), queued: false };
    r.room = new Room(code, {
      onUpdate: () => {
        if (r.queued) return;
        r.queued = true; // تحديث واحد لكل دفعة تغييرات
        setImmediate(() => { r.queued = false; for (const [id, ws] of r.socks) { const p = r.room.players.get(id); if (p) send(ws, r.room.view(p)); } });
      },
      onChat: (m, to) => {
        r.chat.push({ m, to });
        if (r.chat.length > 200) r.chat.shift();
        for (const [id, ws] of r.socks) if (!to || to.includes(id)) send(ws, { t: 'chat', m });
      },
    });
    rooms.set(code, r);
    return r;
  }

  setInterval(() => {
    for (const [code, r] of rooms) {
      if (r.socks.size) r.emptySince = Date.now();
      else if (Date.now() - r.emptySince > EMPTY_ROOM_MS) { r.room.destroy(); rooms.delete(code); }
    }
  }, 60_000).unref?.();

  const send = (ws, o) => { if (ws.readyState === 1) ws.send(JSON.stringify(o)); };
  const fail = (ws, text, code) => send(ws, { t: 'error', text, code });
  const sameToken = (a, b) => typeof a === 'string' && a.length === b.length && Buffer.byteLength(a) === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

  function attach(ws, r, p) {
    if (ws.r) detach(ws);
    const old = r.socks.get(p.id);
    if (old && old !== ws) { old.r = old.p = null; send(old, { t: 'replaced' }); old.close(); }
    ws.r = r;
    ws.p = p;
    r.socks.set(p.id, ws);
    r.emptySince = Date.now();
    send(ws, { t: 'joined', code: r.room.code, id: p.id, token: p.token, iceServers, chat: r.chat.filter((c) => !c.to || c.to.includes(p.id)).map((c) => c.m) });
    p.voice = 0;
    r.room.setConnected(p, true);
  }

  function detach(ws) {
    const { r, p } = ws;
    ws.r = ws.p = null;
    if (r && p && r.socks.get(p.id) === ws) { r.socks.delete(p.id); r.room.setConnected(p, false); }
  }

  function kick(r, p) {
    const s = r.socks.get(p.id);
    if (s) { send(s, { t: 'kicked' }); r.socks.delete(p.id); s.r = s.p = null; }
    r.room.leave(p);
  }

  // كل كود بشتغل بمكان واحد بنفس الوقت، وآخر واحد بستعمله هو اللي بضل
  const holders = new Map(); // رقم الكود -> { r, p }
  function usePlus(ws, m) {
    if (!allow(ws, 'plus', 8, 60_000)) return fail(ws, 'محاولات كثيرة. استنى دقيقة.');
    const c = codes.check(m.code);
    if (c.error) return send(ws, { t: 'plus', until: 0, error: c.error });
    if (ws.p) {
      const old = holders.get(c.id);
      if (old && old.p !== ws.p && !old.p.left && rooms.get(old.r.room.code) === old.r) {
        old.r.room.setPlus(old.p, 0);
        const s = old.r.socks.get(old.p.id);
        if (s) send(s, { t: 'plus', until: c.until, moved: true });
      }
      holders.set(c.id, { r: ws.r, p: ws.p });
      ws.r.room.setPlus(ws.p, c.until);
    }
    send(ws, { t: 'plus', until: c.until });
  }
  setInterval(() => { for (const [id, h] of holders) if (h.p.left || !rooms.has(h.r.room.code)) holders.delete(id); }, 60_000).unref?.();

  const target = (v) => (typeof v === 'string' ? v : null);

  const handlers = {
    plus: usePlus,
    create(ws, m) {
      const r = createRoom();
      if (!r) return fail(ws, 'السيرفر مليان هلأ. جرب بعد شوي.');
      const j = r.room.add(m.name);
      if (j.error) { rooms.delete(r.room.code); return fail(ws, j.error); }
      attach(ws, r, j.player);
    },
    join(ws, m) {
      if (!allow(ws, 'join', 12, 60_000)) return fail(ws, 'جربت أكواد كثير. استنى دقيقة.');
      const r = rooms.get(String(m.code));
      if (!r) return fail(ws, 'ما في غرفة بهالكود. تأكد من الأرقام.', 'noroom');
      const j = r.room.add(m.name);
      if (j.error) return fail(ws, j.error);
      attach(ws, r, j.player);
    },
    resume(ws, m) {
      const r = rooms.get(String(m.code));
      const p = r && r.room.players.get(m.id);
      if (!p || p.bot || p.left || !sameToken(m.token, p.token)) return send(ws, { t: 'gone' });
      attach(ws, r, p);
    },
  };

  const inRoom = {
    plus(ws, r, p, m) { usePlus(ws, m); },
    fig(ws, r, p, m) { r.room.setFigure(p, m.id); },
    leave(ws, r, p) { r.socks.delete(p.id); ws.r = ws.p = null; r.room.leave(p); send(ws, { t: 'gone' }); },
    settings(ws, r, p, m) { r.room.configure(p, m.s); },
    bot(ws, r, p) {
      if (p.id !== r.room.hostId) return;
      const j = r.room.addBot();
      if (j.error) fail(ws, j.error); else r.room.onUpdate();
    },
    kick(ws, r, p, m) {
      const x = r.room.players.get(m.id);
      if (p.id === r.room.hostId && x && x !== p && r.room.phase === 'lobby') kick(r, x);
    },
    start(ws, r, p) { const e = r.room.start(p); if (e) fail(ws, e.error); },
    next(ws, r, p) { r.room.hostNext(p); },
    reset(ws, r, p) { r.room.reset(p); },
    act(ws, r, p, m) { r.room.act(p, target(m.id)); },
    look(ws, r, p, m) { r.room.setLook(p, m.n); },
    hush(ws, r, p, m) { r.room.hush(p, target(m.id)); },
    vote(ws, r, p, m) { r.room.vote(p, target(m.id)); },
    done(ws, r, p) { r.room.doneTalking(p); },
    crown(ws, r, p) { r.room.crown(p); },
    pull(ws, r, p, m) { r.room.pull(p, target(m.id)); },
    ready(ws, r, p) { r.room.setReady(p); },
    chat(ws, r, p, m) { if (allow(ws, 'chat', 6, 6000)) r.room.say(p, m.text); else fail(ws, 'شوي شوي عالشات.'); },
    voice(ws, r, p, m) { r.room.setVoice(p, m.on === true); },
    signal(ws, r, p, m) {
      const x = r.room.players.get(m.to);
      const s = x && r.socks.get(x.id);
      if (s && p.voice && x.voice && x.voice === m.toSid) send(s, { t: 'signal', from: p.id, sid: p.voice, toSid: x.voice, data: m.data });
    },
  };

  function allow(ws, key, max, ms) {
    const now = Date.now();
    const b = (ws.rate[key] ||= { n: 0, at: now });
    if (now - b.at > ms) { b.n = 0; b.at = now; }
    return ++b.n <= max;
  }

  const own = (o, k) => (typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null);

  return {
    open(ws) { ws.rate = {}; },
    close: detach,
    message(ws, raw) {
      if (!allow(ws, 'any', 800, 10_000)) return ws.close();
      let m;
      try { m = JSON.parse(raw); } catch { return; }
      if (!m || typeof m !== 'object') return;
      if (m.t === 'ping') return send(ws, { t: 'pong' });
      try {
        const h = own(handlers, m.t);
        if (h && !ws.p) return h(ws, m);
        const g = own(inRoom, m.t);
        if (g && ws.p) g(ws, ws.r, ws.p, m);
      } catch (e) { console.error('خطأ برسالة', m.t, e); }
    },
    // بترجع [status, object]
    api(method, url, body) {
      if (url === '/api/shop') return [200, shop];
      if (url === '/api/codes' && method === 'POST') {
        let m = null;
        try { m = JSON.parse(body); } catch { /* مش JSON */ }
        return adminApi(m && typeof m === 'object' ? m : {});
      }
      return [404, { error: 'مش موجود' }];
    },
  };
}

module.exports = { createHub };
