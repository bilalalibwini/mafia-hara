'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Room, composition, MAX_PLAYERS } = require('../game');

function game(list) {
  const r = new Room('1');
  const ps = list.map((_, i) => r.add('ل' + i).player);
  r.local = true;
  r.start(ps[0]);
  ps.forEach((p, i) => Object.assign(p, { role: list[i], sub: null, alive: true, bullet: list[i] === 'sniper', shield: false }));
  r.next();
  return { r, ps };
}
const night = (r) => { while (r.phase !== 'night') r.next(); };

test('التوزيع بكبر مع العدد، ومجموعه دايماً صح', () => {
  let kinds = 0;
  for (let n = 4; n <= MAX_PLAYERS; n++) {
    const c = composition(n, { byCount: true, mafia: 1, roles: {}, kinds: {} });
    assert.equal(Object.values(c).reduce((a, b) => a + b), n);
    assert.ok(c.citizen >= 1 && c.mafia < n / 2 && c.mafia <= 3);
    const k = Object.values(c).filter(Boolean).length;
    assert.ok(k >= kinds, `${n}`);
    kinds = k;
  }
  assert.deepEqual(composition(4, { byCount: true, roles: {} }), { mafia: 1, doctor: 1, detective: 1, citizen: 1 });
  assert.equal(composition(24, { byCount: true, roles: {} }).twin, 2);
});

test('الحارس بموت مكان اللي بحرسه، إلا إذا الطبيب حماه', () => {
  const list = ['mafia', 'guard', 'doctor', 'citizen', 'citizen', 'citizen', 'citizen', 'citizen'];
  const { r, ps: [m, g, d, a, b] } = game(list);
  r.act(g, g.id); assert.equal(r.actions.has(g.id), false);
  r.act(m, a.id); r.act(g, a.id); r.act(d, g.id); r.next();
  assert.deepEqual(r.report, { type: 'night', deaths: [], saved: true });
  night(r);
  r.act(g, a.id); assert.equal(r.actions.has(g.id), false); // مش نفس الشخص
  r.act(m, b.id); r.act(g, b.id); r.act(d, a.id); r.next();
  assert.deepEqual(r.report.deaths, [g.id]);
  assert.ok(b.alive);
  r.destroy();
});

test('الممرضة بتستلم بعد الطبيب، وما بتعمل إشي قبله', () => {
  const { r, ps: [m, d, n, a] } = game(['mafia', 'doctor', 'nurse', 'citizen', 'citizen', 'citizen', 'citizen', 'citizen']);
  assert.equal(r.taskOf(n), 'idle');
  r.act(m, d.id); r.next(); night(r);
  assert.equal(r.taskOf(n), 'doctor');
  r.act(m, a.id); r.act(n, a.id); r.next();
  assert.ok(a.alive && r.report.saved);
  r.destroy();
});

test('الخائن محسوب مع المافيا بالفوز، والشايب ما بكشفه، والتوأم بعرفوا بعض', () => {
  const { r, ps: [m, t, det, t1, t2, c] } = game(['mafia', 'traitor', 'detective', 'twin', 'twin', 'citizen']);
  r.act(det, t.id);
  assert.equal(det.notes[0].mafia, false);
  const role = (me, p) => r.view(me).players.find((x) => x.id === p.id).role;
  assert.equal(role(t, m), null); assert.equal(role(m, t), null);
  assert.equal(role(t1, t2), 'twin'); assert.equal(role(c, t1), null);
  assert.equal(r.checkWin(), null);
  c.alive = false; t1.alive = false;
  assert.equal(r.checkWin(), 'mafia');
  m.alive = false;
  assert.equal(r.checkWin(), 'town');
  r.destroy();
});

test('20 و 24 لاعب بلعبوا لعبة كاملة، ونسبة الفوز حسب العدد', async () => {
  for (const n of [6, 9, 12, 16, 20, 24]) {
    const w = { town: 0, mafia: 0 };
    await Promise.all(Array.from({ length: 80 }, () => new Promise((ok, bad) => {
      const q = new Room('x');
      const h = q.add('أنا').player;
      q.speed = 0.0003;
      for (let k = 1; k < n; k++) assert.ok(!q.addBot().error);
      const t = setTimeout(() => bad(new Error('علقت بـ ' + q.phase)), 25000);
      q.onUpdate = () => { if (q.phase === 'ended') { clearTimeout(t); w[q.winner]++; q.onUpdate = () => {}; ok(); } };
      h.bot = true;
      q.start(h);
    })));
    console.log(n, w);
  }
});
