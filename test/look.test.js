'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Room } = require('../game');
test('كل لاعب إله شخصية مختلفة، وما بقدر ياخد شخصية غيره', () => {
  const r = new Room('1');
  const a = r.add('سارة').player;
  const b = r.add('حمزة').player;
  assert.ok(a.look >= 8 && b.look < 8);
  for (let i = 0; i < 14; i++) r.addBot();
  assert.equal(new Set([...r.players.values()].map((p) => p.look)).size, 16);
  r.setLook(a, b.look); assert.ok(a.look >= 8);
  r.setLook(a, 99); assert.ok(a.look < 16);
  r.destroy();
});
