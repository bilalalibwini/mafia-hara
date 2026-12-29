'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Room } = require('../game');

function game(list) {
  const r = new Room('1');
  const ps = list.map((_, i) => r.add('ل' + i).player);
  r.settings.style = 'classic';
  r.local = true; // الليل دفعة وحدة، بدون أدوار ورا بعض
  r.start(ps[0]);
  ps.forEach((p, i) => { const [role, sub] = list[i].split(':'); Object.assign(p, { role, sub: sub || null, alive: true, bullet: role === 'sniper', shield: false }); });
  r.next();
  return { r, ps };
}
const talkAll = (r) => { while (r.phase === 'talk') r.next(); };

test('بس صاحب الدور بينسمع وبكتب، والمسكّت بنتخطّاه وبنبلش من بعده', () => {
  const { r, ps } = game(['mafia:silencer', 'citizen', 'citizen', 'citizen', 'citizen']);
  for (const p of ps) r.setVoice(p, true);
  r.act(ps[0], null); r.act(ps[0], ps[1].id); r.next(); r.next();
  assert.equal(r.phase, 'talk');
  assert.equal(r.speaker, ps[2].id);
  assert.equal(r.voiceTo(ps[2]).length, 4);
  for (const p of [ps[0], ps[1], ps[3], ps[4]]) { assert.deepEqual(r.voiceTo(p), []); assert.equal(r.channel(p), null); }
  assert.equal(r.channel(ps[2]), 'all');
  r.doneTalking(ps[3]); assert.equal(r.speaker, ps[2].id);
  const order = [];
  while (r.phase === 'talk') { order.push(r.speaker); r.doneTalking(r.players.get(r.speaker)); }
  assert.deepEqual(order, [ps[2], ps[3], ps[4], ps[0]].map((p) => p.id));
  assert.equal(r.phase, 'vote');
  r.destroy();
});

test('تصويت، دفاع المتعادلين، وتصويت أخير عليهم بس', () => {
  const { r, ps: [m, a, b, c, d] } = game(['mafia', 'citizen', 'citizen', 'citizen', 'citizen']);
  r.next(); r.next(); talkAll(r);
  r.vote(a, m.id); r.vote(b, m.id); r.vote(m, a.id); r.vote(c, a.id); r.next();
  assert.equal(r.phase, 'defend');
  assert.deepEqual(new Set(r.accused), new Set([m.id, a.id]));
  r.next(); r.next();
  assert.ok(r.phase === 'vote' && r.final);
  r.vote(b, c.id); assert.equal(r.votes.size, 0);
  r.vote(b, m.id); r.next();
  assert.equal(r.report.out, m.id);
  r.next(); assert.equal(r.winner, 'town');
  assert.ok(d.alive);
  r.destroy();
});

test('ولد الصالحين بسحب لما ينقتل بالليل، وبعدها بكمّل النهار', () => {
  const { r, ps: [m, son, a, b, c, d] } = game(['mafia', 'son', 'citizen', 'citizen', 'citizen', 'citizen']);
  r.act(m, son.id); r.next(); r.next();
  assert.equal(r.phase, 'pull');
  r.pull(son, a.id);
  assert.equal(r.phase, 'verdict');
  assert.ok(!a.alive && r.report.night);
  r.next();
  assert.equal(r.phase, 'talk');
  assert.ok(b.alive && c.alive && d.alive);
  const g = game(['mafia', 'son', 'citizen', 'citizen']);
  g.r.act(g.ps[0], g.ps[1].id); g.r.next(); g.r.next(); g.r.pull(g.ps[1], g.ps[0].id); g.r.next();
  assert.equal(g.r.winner, 'town');
  g.r.destroy(); r.destroy();
});

test('الزعيم صوته بثلاثة بس بعد ما يكشف حاله، والقناص بموت مع الصالح', () => {
  const { r, ps: [m, chief, a, b, sn] } = game(['mafia', 'chief', 'citizen', 'citizen', 'sniper', 'citizen', 'citizen', 'citizen']);
  r.crown(chief); assert.equal(r.revealed, null); // مش بالليل
  r.act(sn, a.id); r.next();
  assert.deepEqual(new Set(r.report.deaths), new Set([a.id, sn.id]));
  r.next(); talkAll(r);
  r.vote(chief, m.id); r.vote(m, b.id); r.vote(b, chief.id); r.next();
  assert.equal(r.accused.length, 3);
  assert.equal(r.view(b).players.find((p) => p.id === chief.id).role, null);
  r.crown(chief);
  assert.equal(r.view(b).players.find((p) => p.id === chief.id).role, 'chief');
  while (r.phase === 'defend') r.next();
  r.vote(chief, m.id); r.vote(m, b.id); r.vote(b, null); r.next();
  assert.equal(r.report.out, m.id);
  r.destroy();
});

test('إذا اللي بحكي طلع، بنتقل الدور، وألعاب كلاسيكية كاملة بتخلص', async () => {
  const { r, ps } = game(['citizen', 'citizen', 'citizen', 'citizen', 'citizen', 'mafia']);
  r.next(); r.next();
  const s = r.players.get(r.speaker);
  r.leave(s);
  assert.ok(r.phase === 'talk' && r.speaker !== s.id);
  r.destroy();
  assert.ok(ps.length);
  await Promise.all(Array.from({ length: 200 }, (_, i) => new Promise((ok, bad) => {
    const q = new Room('x');
    q.settings.style = 'classic';
    q.settings.roles.neighbor = true;
    const h = q.add('أنا').player;
    q.speed = 0.0004;
    for (let k = 0; k < 4 + (i % 11); k++) q.addBot();
    const t = setTimeout(() => bad(new Error('علقت بـ ' + q.phase)), 20000);
    q.onUpdate = () => { if (q.phase === 'ended') { clearTimeout(t); q.onUpdate = () => {}; ok(); } };
    q.start(h);
  })));
});
