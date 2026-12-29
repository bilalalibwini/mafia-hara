'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Room } = require('../game');
const { Codes } = require('../codes');
const SECRET = 'x'.repeat(32);

test('الكود الصحيح بشتغل، والمزوّر والمنتهي والموقوف لأ', () => {
  const c = new Codes(SECRET);
  const k = c.issue(30);
  assert.equal(c.check(k.code.toLowerCase().replace(/-/g, ' ')).id, k.id);
  assert.ok(k.until - Date.now() >= 30 * 864e5);
  assert.ok(c.check(k.code, k.until + 1).error);
  assert.ok(new Codes('y'.repeat(32)).check(k.code).error);
  assert.ok(new Codes(SECRET, `5, ${k.id}`).check(k.code).error);
  assert.ok(new Codes('').check(k.code).error);
  const raw = k.code.replace('HARA-', '').replace(/-/g, '');
  for (let i = 0; i < 20; i++) for (const ch of '2Z') if (raw[i] !== ch) assert.ok(c.check(raw.slice(0, i) + ch + raw.slice(i + 1)).error);
});

function room(n) {
  const r = new Room('1');
  const ps = Array.from({ length: n }, (_, i) => r.add('ل' + i).player);
  return { r, ps };
}
const roles = (r, ps, list) => ps.forEach((p, i) => { p.role = list[i]; p.sub = null; p.alive = true; p.bullet = list[i] === 'sniper'; p.shield = list[i] === 'stubborn'; });

test('إضافات الغرفة بتشتغل بس لما صاحبها مفعّل الباقة', () => {
  const { r, ps } = room(8);
  const want = { roles: { mukhtar: true }, theme: 'yafa' };
  r.configure(ps[0], want);
  assert.equal(r.settings.roles.mukhtar, false);
  assert.equal(r.settings.theme, 'stone');
  r.setPlus(ps[0], Date.now() + 1e6);
  r.configure(ps[0], want);
  assert.equal(r.settings.theme, 'yafa');
  r.setFigure(ps[1], 'cat'); assert.equal(ps[1].fig, null);
  r.setFigure(ps[0], 'cat'); assert.equal(ps[0].fig, 'cat');
  r.leave(ps[0]);
  assert.equal(r.settings.roles.mukhtar, false);
  assert.equal(r.settings.theme, 'stone');
  r.destroy();
});

test('العنيد بنجو مرة وحدة، والجارة بتعرف مين طلع، والمختار بصوتين', () => {
  const { r, ps } = room(7);
  const [m, st, nb, mk, d, a] = ps;
  r.local = true; // الليل دفعة وحدة، بدون أدوار ورا بعض
  r.start(ps[0]);
  roles(r, ps, ['mafia', 'stubborn', 'neighbor', 'mukhtar', 'doctor', 'citizen', 'citizen']);
  r.next();
  r.act(m, st.id); r.act(nb, m.id); r.act(a, m.id); r.next();
  assert.ok(st.alive && r.report.saved);
  assert.equal(nb.notes[0].out, true);
  assert.equal(r.view(a).me.notes.length, 0);
  r.next(); r.next();
  r.vote(mk, a.id); r.vote(m, d.id); r.next();
  assert.equal(r.report.out, a.id);
  r.next();
  r.act(m, st.id); r.act(nb, mk.id); r.act(mk, m.id); r.next();
  assert.equal(st.alive, false);
  assert.equal(nb.notes[1].out, false); // اختيار الشك مش طلعة
  r.destroy();
});
