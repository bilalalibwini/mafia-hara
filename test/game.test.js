'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Room, composition } = require('../game');

function make(roles, opt = {}) {
  const r = new Room('10000');
  const ps = roles.map((_, i) => r.add('لاعب' + i).player);
  Object.assign(r.settings, opt);
  r.local = true; // الليل دفعة وحدة، بدون أدوار ورا بعض
  r.start(ps[0]);
  ps.forEach((p, i) => { p.role = roles[i]; p.sub = null; p.bullet = roles[i] === 'sniper'; p.alive = roles[i] !== 'narrator'; });
  r.auto = !roles.includes('narrator');
  r.next();
  return { r, ps };
}

test('توزيع الأدوار منطقي لكل عدد وكل إعداد', () => {
  for (let n = 4; n <= 16; n++) for (let mafia = 0; mafia <= 5; mafia++) for (let b = 0; b < 16; b++) {
    const roles = { doctor: !!(b & 1), detective: !!(b & 2), sniper: !!(b & 4), chief: !!(b & 8), son: !!(b & 8) };
    const c = composition(n, { mafia, roles });
    assert.equal(Object.values(c).reduce((a, x) => a + x), n);
    assert.ok(c.mafia >= 1 && c.mafia < n / 2 && c.citizen >= 1);
  }
});

test('الطبيب بنقذ، وما بقدر يحمي نفس الشخص ليلتين', () => {
  const { r, ps: [m, d, a] } = make(['mafia', 'doctor', 'citizen', 'citizen', 'citizen']);
  r.act(m, a.id); r.act(d, a.id); r.next();
  assert.deepEqual(r.report, { type: 'night', deaths: [], saved: true });
  assert.ok(a.alive);
  r.next(); r.next(); r.next(); r.next();
  assert.equal(r.phase, 'night');
  r.act(d, a.id);
  assert.equal(r.actions.has(d.id), false);
  r.destroy();
});

test('القناص معه رصاصة وحدة، وقتل آخر مافيا بربّح البلد', () => {
  const { r, ps: [m, s, a] } = make(['mafia', 'sniper', 'citizen', 'citizen', 'citizen', 'citizen']);
  r.act(m, s.id); r.act(s, m.id); r.next();
  assert.equal(s.bullet, false);
  assert.equal(r.phase, 'dawn');
  assert.equal(r.view(a).winner, null);
  r.next();
  assert.equal(r.view(a).winner, 'town');
  r.destroy();
});

test('التعادل ما بطلّع حدا، وولد الصالحين بسحب معه واحد قبل ما ينحسب الفوز', () => {
  const { r, ps: [m, son, a, b, c] } = make(['mafia', 'son', 'citizen', 'citizen', 'citizen']);
  r.next(); r.next(); r.next();
  assert.equal(r.phase, 'vote');
  r.vote(m, son.id); r.vote(son, m.id); r.next();
  assert.ok(r.report.tie);
  r.next(); r.next(); r.next(); r.next();
  r.vote(m, son.id); r.next();
  assert.equal(r.phase, 'pull');
  assert.equal(r.view(son).players.find((p) => p.id === m.id).role, null); // ما بشوف الأدوار قبل ما يختار
  r.pull(a, m.id); assert.equal(r.phase, 'pull'); // بس هو بسحب
  r.pull(son, m.id);
  assert.equal(m.alive, false);
  assert.equal(r.phase, 'verdict');
  r.next();
  assert.equal(r.winner, 'town');
  assert.ok(b.alive && c.alive);
  r.destroy();
});

test('زعيم الصالحين صوته بثلاثة، والميت بشوف الأدوار إذا الإعداد شغّال', () => {
  const { r, ps: [m, chief, a, b] } = make(['mafia', 'chief', 'citizen', 'citizen', 'citizen', 'citizen']);
  r.next(); r.next(); r.next();
  r.vote(m, a.id); r.vote(b, a.id); r.vote(chief, b.id); r.next();
  assert.equal(r.report.out, b.id);
  assert.deepEqual(r.report.heavy, ['chief']);
  assert.equal(r.view(b).players.find((p) => p.id === m.id).role, 'mafia');
  assert.equal(r.view(a).players.find((p) => p.id === m.id).role, null);
  r.settings.ghost = false;
  assert.equal(r.view(b).players.find((p) => p.id === m.id).role, null);
  r.destroy();
});

test('المافيا بتفوز لما تتساوى مع الباقي', () => {
  const { r, ps } = make(['mafia', 'citizen', 'citizen']);
  assert.ok(ps.length === 3 && r.phase === 'lobby'); // 3 ما بكفوا
  const g = make(['mafia', 'mafia', 'citizen', 'citizen', 'citizen']);
  g.r.act(g.ps[0], g.ps[2].id); g.r.act(g.ps[1], g.ps[2].id); g.r.next();
  assert.equal(g.r.winner, 'mafia');
  g.r.destroy();
});

test('المتصفح ما بوصله أدوار غيره ولا اختيارات المافيا', () => {
  const { r, ps: [m, m2, d, a] } = make(['mafia', 'mafia', 'detective', 'citizen', 'citizen', 'citizen', 'citizen']);
  r.act(m, a.id); r.act(d, m.id);
  const v = r.view(a);
  for (const p of v.players) if (p.id !== a.id) { assert.equal(p.role, null); assert.equal('acted' in p, false); assert.equal('target' in p, false); }
  assert.equal(r.view(m2).kill, a.id);
  assert.equal(d.notes[0].mafia, true);
  assert.equal(JSON.stringify(v).includes('detective":true'), true); // الإعدادات بس
  r.act(d, m2.id);
  assert.equal(d.notes.length, 1);
  r.destroy();
});

test('شات وصوت المافيا بالليل بينهم وبين الراوي وبس', () => {
  const got = [];
  const { r, ps: [n, m, m2, a, b] } = make(['narrator', 'mafia', 'mafia', 'citizen', 'citizen', 'citizen', 'citizen']);
  r.onChat = (msg, to) => got.push(to);
  for (const p of [n, m, m2, a, b]) r.setVoice(p, true);
  r.say(m, 'مين'); r.say(a, 'أنا');
  assert.deepEqual(got, [[n.id, m.id, m2.id]]);
  assert.deepEqual(r.voiceTo(m).sort(), [n.id, m2.id].sort());
  assert.deepEqual(r.voiceTo(a), []);
  b.alive = false;
  assert.deepEqual(r.voiceTo(b), [n.id]);
  assert.equal(r.deadline, r.deadline);
  r.destroy();
});

test('طلوع لاعب ما بعلّق اللعبة، وصاحب الغرفة بنتقل', () => {
  const { r, ps } = make(['mafia', 'citizen', 'citizen', 'citizen']);
  r.leave(ps[0]);
  assert.equal(r.phase, 'ended');
  assert.equal(r.winner, 'town');
  assert.equal(r.hostId, ps[1].id);
  r.reset(ps[1]);
  assert.equal(r.players.size, 3);
  r.destroy();
});

test('مئات الألعاب الكاملة مع لاعبين كمبيوتر بتخلص لحالها', async () => {
  const wins = { town: 0, mafia: 0 };
  await Promise.all(Array.from({ length: 300 }, (_, i) => new Promise((done, bad) => {
    const r = new Room('x');
    const h = r.add('أنا').player;
    r.speed = 0.0004;
    for (let k = 0; k < 4 + (i % 11); k++) r.addBot();
    h.connected = false; h.bot = true;
    const t = setTimeout(() => bad(new Error('علقت بـ ' + r.phase)), 20000);
    r.onUpdate = () => { if (r.phase === 'ended') { clearTimeout(t); wins[r.winner]++; r.onUpdate = () => {}; done(); } };
    r.start(h);
  })));
  console.log(wins);
  assert.equal(wins.town + wins.mafia, 300);
});
