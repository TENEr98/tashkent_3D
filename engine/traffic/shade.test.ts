import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Kind } from '../types.ts';
import { Walkways } from './route.ts';
import { Shade, shadedWay } from './shade.ts';

// A house 20 m high south of a lane; the sun stands in the south, half way up: its shadow lies 20 m to the north.
const house = { p: [100, 0, 900, 0, 900, 100, 100, 100], h: 200, k: Kind.house };
const noon: [number, number, number] = [0, Math.SQRT1_2, Math.SQRT1_2];
const shade = new Shade([['0_0', { buildings: [house], trees: [500, 2000] }]], noon);

test('a house and a tree cast their shadows away from the sun, and at night all is dark', () => {
  assert.ok(shade.dark(50, -10) && shade.dark(50, 5), 'north of the house and under it');
  assert.ok(!shade.dark(50, -30) && !shade.dark(50, 30), 'farther than the shadow, and on the sunny side');
  assert.ok(Array.from({ length: 30 }, (_, i) => 200 - i).some(z => shade.dark(50, z)), 'the tree');
  assert.equal(shade.share([10, -10, 90, -10]), 1);
  assert.equal(shade.share([10, -40, 90, -40]), 0);
  assert.equal(new Shade([], [0, -1, 0]).share([0, 0, 5, 5]), 1);
});

test('the way in the shade is longer, but not by more than three tenths', () => {
  // Straight along in the sun, or round by the shadow: 2 × 20 m longer on 200 m.
  const ways = new Walkways([
    { p: [0, -400, 2000, -400], f: 0 },
    { p: [0, -400, 0, -100], f: 0 },
    { p: [0, -100, 2000, -100], f: 0 },
    { p: [2000, -100, 2000, -400], f: 0 },
  ]);
  const long = new Shade([['0_0', { buildings: [{ ...house, p: [0, 0, 2000, 0, 2000, 100, 0, 100] }] }]], noon);
  const found = shadedWay(ways, long, { x: 0, z: -40 }, { x: 200, z: -40 })!;
  assert.equal(found.short.length, 200);
  assert.equal(found.cool.length, 260);
  assert.ok(found.cool.shade > found.short.shade);
});
