import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inside, joinRings, joinRoute, simplify, metres, Occupancy, type Pt, project } from './geo.ts';

const square: Pt[] = [[0, 0], [20, 0], [20, 20], [0, 20]];

test('joins ways in any direction and drops unclosed rings', () => {
  const rings = joinRings([[[0, 0], [20, 0], [20, 20]], [[0, 0], [0, 20], [20, 20]], [[50, 50], [60, 60]]]);
  assert.equal(rings.length, 1);
  assert.equal(rings[0].length, 4);
});

test('a route follows its ways whichever way they were drawn, and keeps the longest unbroken part', () => {
  const route = joinRoute([[[10, 0], [0, 0]], [[10, 0], [20, 0]], [[30, 0], [20, 0]], [[90, 0], [95, 0]]]);
  assert.deepEqual(route.map(p => p[0]), [0, 10, 20, 30]);
});

test('reads heights and refuses junk', () => {
  assert.equal(metres('12,5 m'), 12.5);
  assert.equal(Math.round(metres("40'")!), 12);
  assert.equal(metres('5-9'), undefined);
  assert.equal(metres(undefined), undefined);
});

test('occupancy covers the polygon and nothing far from it', () => {
  const grid = new Occupancy([-50, -50], [50, 50]);
  grid.fill(square);
  assert.ok(grid.taken(10, 10));
  assert.ok(!grid.taken(30, 10));
  assert.ok(grid.taken(500, 0), 'outside the city is taken');
  assert.ok(inside([10, 10], square) && !inside([30, 10], square));
});

test('north is negative z, east is positive x', () => {
  const [x, z] = project(69.29, 41.32);
  assert.ok(x > 0 && z < 0);
});

test('a slow bend keeps its shape, a straight line keeps only its ends', () => {
  const bend = Array.from({ length: 80 }, (_, i): Pt => [Math.cos(i / 50) * 100, Math.sin(i / 50) * 100]);
  const kept = simplify(bend, 0.08);
  assert.ok(kept.length > 6 && kept.length < 40);
  assert.equal(simplify([[0, 0], [1, 0], [2, 0], [9, 0]], 0.08).length, 2);
});
