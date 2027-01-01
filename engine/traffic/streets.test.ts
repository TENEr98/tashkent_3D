import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Streets } from './streets.ts';

test('two carriageways of one avenue 15 metres apart are one crossing, and a light is found within 40 metres of it', () => {
  const s = new Streets();
  s.add([{ p: [-3000, 1000, 3000, 1000], c: 1 }, { p: [-3000, 1150, 3000, 1150], c: 1 }], 0, 0);
  s.signals([]);
  const path: [number, number][] = [[0, 0], [0, 200]];
  assert.deepEqual(s.crossings(path).map(c => c.light), [false]);
  s.signals([30, 100, 0, 0, 1]);
  assert.deepEqual(s.crossings(path).map(c => c.light), [true]);
});

test('a road on a bridge is not crossed: its height is not on the ground', () => {
  const s = new Streets();
  s.add([{ p: [-3000, 1000, 3000, 1000], c: 1, y: [5, 5] }], 0, 0);
  assert.deepEqual(s.crossings([[0, 0], [0, 200]]), []);
});

test('a way that runs beside an avenue counts its metres, and one that crosses it does not', () => {
  const s = new Streets();
  s.add([{ p: [-3000, 1000, 3000, 1000], c: 1 }], 0, 0);
  const beside = s.along([[-200, 102], [200, 102]]);
  assert.ok(Math.abs(beside - 400) < 4, `${beside}`);
  assert.equal(s.along([[0, 0], [0, 200]]), 0);
});

test('a one-way street gives its direction where a way runs the same way, and nothing where it runs across', () => {
  const s = new Streets();
  s.add([{ p: [0, 0, 10000, 0], c: 0, o: 1 }], 0, 0);
  assert.deepEqual(s.direction(50, 1, 1, 0), [1, 0]);
  assert.equal(s.direction(50, 1, 0, 1), null);
  assert.equal(s.direction(50, 20, 1, 0), null);
});
