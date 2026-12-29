'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Room } = require('../game');
test('كل لاعب إله شخصية مختلفة، وما بقدر ياخد شخصية غيره', () => {
  const r = new Room('1');
  const a = r.add('سارة').player;
  const b = r.add('حمزة').player;
  assert.ok([a, b].every((p) => p.look < 24) && (a.look >= 20 || (a.look >= 8 && a.look < 24)) && (b.look < 8 || (b.look >= 16 && b.look < 20)));
  for (let i = 0; i < 22; i++) r.addBot();
  assert.equal(new Set([...r.players.values()].map((p) => p.look)).size, 24);
  const was = a.look;
  r.setLook(a, b.look); assert.equal(a.look, was);
  r.setLook(a, 99); assert.ok(a.look < 24);
  r.destroy();
});
