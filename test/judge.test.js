'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Room } = require('../game');

test('صاحب الغرفة بعيّن أي لاعب حكم، والحكم هو اللي بنقل المراحل', () => {
  const r = new Room('1');
  const [host, j, ...rest] = ['أ', 'ب', 'ج', 'د', 'هـ', 'و'].map((n) => r.add(n).player);
  r.configure(j, { judge: j.id }); assert.equal(r.settings.judge, null);
  r.configure(host, { judge: 'p99' }); assert.equal(r.settings.judge, null);
  r.configure(host, { judge: r.addBot().player.id }); assert.equal(r.settings.judge, null);
  r.configure(host, { judge: j.id });
  r.start(host);
  assert.equal(j.role, 'narrator');
  assert.notEqual(host.role, 'narrator');
  assert.equal(r.deadline, null);
  r.hostNext(host); assert.equal(r.phase, 'reveal');
  r.hostNext(j); assert.equal(r.phase, 'night');
  j.connected = false; r.dropped(j); // غاب الحكم: الموقع بكمّل
  assert.ok(r.auto && r.deadline);
  assert.equal(r.hostId, host.id);
  r.destroy();
  assert.ok(rest.length);
});

test('إذا الحكم طلع من غرفة الانتظار بنشال تعيينه', () => {
  const r = new Room('1');
  const [a, b] = ['أ', 'ب'].map((n) => r.add(n).player);
  r.configure(a, { judge: b.id });
  r.leave(b);
  assert.equal(r.settings.judge, null);
});
