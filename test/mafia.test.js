'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Room, composition, mafiaKinds } = require('../game');

function game(list) {
  const r = new Room('1');
  const ps = list.map((_, i) => r.add('ل' + i).player);
  r.local = true; // الليل دفعة وحدة، بدون أدوار ورا بعض
  r.start(ps[0]);
  ps.forEach((p, i) => { const [role, sub] = list[i].split(':'); Object.assign(p, { role, sub: sub || null, alive: true, bullet: false, shield: false }); });
  r.next();
  return { r, ps };
}

test('أنواع المافيا بتتوزع حسب العدد', () => {
  const all = { sheikh: true, silencer: true, extra: true };
  assert.deepEqual(mafiaKinds(1, all), ['silencer']);
  assert.deepEqual(mafiaKinds(2, all), ['sheikh', 'silencer']);
  assert.deepEqual(mafiaKinds(3, all), ['sheikh', 'silencer', 'extra']);
  assert.deepEqual(mafiaKinds(3, {}), []);
  const s = { mafia: 0, roles: {}, kinds: all };
  assert.equal(composition(8, s).mafia, 3);
  assert.equal(composition(4, s).mafia, 1); // ما بتتخطى الحد
  for (let n = 4; n <= 16; n++) assert.ok(composition(n, s).mafia < n / 2);
});

test('الشايب بكشف الشيخ، وقرار الشيخ بمشي لما يختلفوا', () => {
  const { r, ps } = game(['mafia:sheikh', 'mafia:silencer', 'detective', 'citizen', 'citizen', 'citizen']);
  r.act(ps[2], ps[0].id);
  assert.equal(ps[2].notes[0].mafia, true);
  assert.equal(r.view(ps[3]).players.some((p) => p.sub), false);
  r.act(ps[0], ps[4].id); r.act(ps[1], ps[5].id); r.next();
  assert.deepEqual(r.report.deaths, [ps[4].id]);
  r.destroy();
});

test('المسكّت ما بحكي بالنهار بس بصوّت، ومش يومين ورا بعض', () => {
  const said = [];
  const { r, ps } = game(['mafia:silencer', 'mafia', 'citizen', 'citizen', 'citizen', 'citizen', 'citizen']);
  const [m, m2, a, b] = ps;
  r.onChat = (x) => { if (!x.sys) said.push(x.name); };
  for (const p of [m, a, b]) r.setVoice(p, true);
  r.act(m2, null); assert.equal(r.hushPick, undefined);
  r.act(m, m2.id); assert.equal(r.hushPick, undefined);
  r.act(m, a.id);
  assert.equal(r.view(b).silenced, null); // ما بنكشف قبل الصبح
  r.next(); r.next();
  assert.equal(r.phase, 'day');
  assert.equal(r.view(b).silenced, a.id);
  r.say(a, 'مرحبا'); r.say(b, 'مرحبا');
  assert.deepEqual(said, [b.name]);
  assert.deepEqual(r.voiceTo(a), []);
  assert.ok(r.voiceTo(b).includes(a.id));
  r.next(); r.vote(a, m.id); assert.equal(r.votes.get(a.id), m.id);
  r.votes.clear(); r.next(); r.next();
  assert.equal(r.silenced, null);
  r.act(m, a.id); assert.equal(r.hushPick, undefined);
  r.act(m, b.id); r.act(m, b.id); r.act(m2, b.id); r.next();
  assert.equal(r.silenced, null); // مات، فما في داعي يسكت
  r.destroy();
});
