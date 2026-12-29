'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Room } = require('../game');

function game(list) {
  const r = new Room('1');
  const ps = list.map((_, i) => r.add('ل' + i).player);
  r.start(ps[0]);
  ps.forEach((p, i) => { const [role, sub] = list[i].split(':'); Object.assign(p, { role, sub: sub || null, alive: true, bullet: role === 'sniper', shield: false }); });
  r.next();
  return { r, ps };
}
const open = (r, me) => r.view(me).players.filter((p) => p.awake).map((p) => p.id).sort();

test('كل دور بيصحى لحاله، وما حدا بشوف شباك مفتوح مش إله', () => {
  const { r, ps: [boss, hush, plain, doc, det, cit, cit2] } = game(['mafia:sheikh', 'mafia:silencer', 'mafia', 'doctor', 'detective', 'citizen', 'citizen', 'citizen']);
  assert.deepEqual(r.steps, ['mafia', 'silencer', 'doctor', 'detective']);
  assert.deepEqual(open(r, plain), [boss.id, hush.id, plain.id].sort());
  assert.deepEqual(open(r, cit), []);
  assert.equal(r.view(cit).left, null); // الوقت ما بكشف إذا في حدا صاحي
  r.act(plain, cit.id); r.act(hush, cit.id); r.act(doc, cit.id); // مش دورهم
  assert.equal(r.killPick, undefined); assert.equal(r.hushPick, undefined); assert.equal(r.actions.size, 0);
  assert.equal(r.channel(plain), 'mafia');
  r.act(boss, cit.id); r.next();
  assert.deepEqual(open(r, hush), [hush.id]);
  assert.deepEqual(open(r, boss), []);
  assert.equal(r.channel(boss), null);
  r.act(boss, cit2.id); assert.equal(r.killPick, cit.id);
  r.act(hush, cit2.id); r.next();
  assert.deepEqual(open(r, doc), [doc.id]);
  r.act(doc, null); r.next();
  r.act(det, boss.id); assert.equal(det.notes[0].mafia, true); r.next();
  assert.equal(r.phase, 'dawn');
  assert.deepEqual(r.report.deaths, [cit.id]);
  assert.equal(r.silenced, cit2.id);
  r.destroy();
});

test('إذا مات الشيخ بستلم مافيا عادي، والتسكيت آخر واحد', () => {
  const { r, ps: [boss, hush, plain, cit] } = game(['mafia:sheikh', 'mafia:silencer', 'mafia', 'citizen', 'citizen', 'citizen', 'citizen', 'citizen']);
  assert.equal(r.killer(), boss);
  boss.alive = false; assert.equal(r.killer(), plain);
  plain.alive = false; assert.equal(r.killer(), hush);
  r.act(hush, cit.id); r.next(); r.act(hush, cit.id);
  assert.equal(r.killPick, cit.id); assert.equal(r.hushPick, cit.id);
  r.destroy();
});

test('دور الميت بيتنادى عليه عالفاضي، والأموات والحكم بشوفوا الشبابيك', () => {
  const { r, ps: [m, doc, c1] } = game(['mafia', 'doctor', 'citizen', 'citizen', 'citizen', 'citizen']);
  doc.alive = false; c1.alive = false;
  assert.deepEqual(open(r, c1), [m.id]);
  r.next();
  assert.equal(r.view(m).step.k, 'doctor');
  assert.equal(r.view(m).step.live, undefined);
  assert.ok(r.deadline - Date.now() >= 7900);
  r.next(); assert.equal(r.phase, 'dawn');
  r.destroy();
});
