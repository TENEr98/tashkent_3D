import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { BufferGeometry } from 'three';
import { areaGeometry, arrowGeometry, bridgeGeometry, buildingGeometry, detailGeometry, frontOf, KERB, markingGeometry, pavementGeometry, ribbonGeometry } from './geometry.ts';
import { type Building, Kind } from './types.ts';

/** Volume enclosed by outward-facing triangles; the open bottom lies at y = 0 and adds nothing. */
function volume(g: BufferGeometry) {
  const p = g.getAttribute('position');
  let sum = 0;
  for (let i = 0; i < p.count; i += 3) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = [0, 1, 2].flatMap(k => [p.getX(i + k), p.getY(i + k), p.getZ(i + k)]);
    sum += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
  }
  return sum / 6;
}
const square = [0, 0, 100, 0, 100, 100, 0, 100]; // 10 x 10 m
const block: Building = { p: square, h: 120, k: Kind.block };
const low = { ...block, h: 100 }; // flat roofs above 11 m get lift rooms
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 15, `${a} is not ${b}`);

test('walls and roof face outwards whichever way the outline is drawn', () => {
  near(volume(buildingGeometry([low]).geometry), 1000);
  near(volume(buildingGeometry([{ ...low, p: [0, 0, 0, 100, 100, 100, 100, 0] }]).geometry), 1000);
});

test('a courtyard is cut out', () => {
  near(volume(buildingGeometry([{ ...low, o: [[30, 30, 70, 30, 70, 70, 30, 70]] }]).geometry), 1000 - 16 * 10);
});

test('hipped and domed roofs are closed and rise above the walls', () => {
  assert.ok(volume(buildingGeometry([{ ...block, k: Kind.house, h: 40 }]).geometry) > 400);
  const dome = volume(buildingGeometry([{ ...block, r: 50, rs: 'dome' }]).geometry);
  assert.ok(dome > 700 && dome < 1200);
});

test('starts point at the first vertex of each building', () => {
  const { starts, geometry } = buildingGeometry([block, block]);
  assert.deepEqual(starts, [0, geometry.getAttribute('position').count / 2]);
});

test('a bent road keeps its width, faces up and survives repeated points', () => {
  const g = ribbonGeometry([{ p: [0, 0, 0, 0, 100, 0, 100, 100], w: 40 }]);
  assert.equal(g.getAttribute('position').count, 6);
  const p = g.getAttribute('position');
  const [a, b, c] = [0, 1, 2].map(i => g.index!.getX(i));
  const up = (p.getZ(b) - p.getZ(a)) * (p.getX(c) - p.getX(a)) - (p.getX(b) - p.getX(a)) * (p.getZ(c) - p.getZ(a));
  assert.ok(up > 0);
  assert.ok([...(p.array as Float32Array)].every(Number.isFinite));
});

test('areas face up', () => {
  assert.equal(areaGeometry([{ p: square, k: 'green' }]).getAttribute('normal').getY(0), 1);
});

test('balconies and cornices are closed boxes outside the walls, and stay off bridges and domes', () => {
  const long: Building = { p: [0, 0, 600, 0, 600, 120, 0, 120], h: 150, k: Kind.block };
  const g = detailGeometry([long]);
  const p = g.getAttribute('position');
  assert.ok(p.count > 1000);
  for (let i = 0; i < p.count; i++) assert.ok(p.getX(i) > -2 && p.getX(i) < 62 && p.getZ(i) > -2 && p.getZ(i) < 14 && p.getY(i) >= 0 && p.getY(i) < 22);
  assert.equal(detailGeometry([{ ...long, m: 60 }]).getAttribute('position').count, 0);
});

test('pavements are raised, face up, and show their kerb to the road on the left', () => {
  const { top, sides } = pavementGeometry([[0, 0, 500, 0]]); // heading east, so the road is to the north
  assert.ok(Math.abs(top.getAttribute('position').getY(0) - KERB) < 1e-6);
  assert.ok(sides[0].getAttribute('normal').getZ(0) < -0.9 && sides[1].getAttribute('normal').getZ(0) > 0.9);
});

test('a four-lane road gets edges, a double centre line and a dash on each side', () => {
  const { solid, dashed } = markingGeometry([{ p: [0, 0, 1000, 0], w: 140 }]);
  assert.equal(solid.getAttribute('position').count, 4 * 4);
  assert.equal(dashed.getAttribute('position').count, 2 * 4);
});

test('roads that overlap show the same piece of asphalt', () => {
  const g = ribbonGeometry([{ p: [0, 0, 500, 300], w: 80 }]);
  const [p, uv] = [g.getAttribute('position'), g.getAttribute('uv')];
  for (let i = 0; i < p.count; i++) assert.ok(uv.getX(i) === p.getX(i) && uv.getY(i) === p.getZ(i));
});

test('a bridge leaves out the parapet where a ramp joins', () => {
  const road = { p: [0, 0, 200, 0], y: [62, 62], w: 80 };
  const count = (open: number[]) => bridgeGeometry([{ ...road, open }]).getAttribute('position').count;
  assert.ok(count([2]) < count([0]) && count([3]) < count([2]));
  assert.ok(count([4]) < count([0]), 'and the column');
});

test('a three-lane one-way road gets an arrow per lane before its end', () => {
  const { arrows, stops } = arrowGeometry([{ p: [0, 0, 1000, 0], w: 100, o: 1 }]);
  assert.equal(arrows.getAttribute('position').count, 3 * 6);
  assert.equal(stops.getAttribute('position').count, 4);
  for (let i = 0; i < 18; i++) assert.ok(arrows.getAttribute('position').getX(i) > 80 && arrows.getAttribute('position').getX(i) < 100);
});

test('the front of a building looks outwards', () => {
  const f = frontOf({ ...block, p: [0, 0, 400, 0, 400, 100, 0, 100] });
  assert.ok(Math.abs(f.x - 20) < 0.1 && Math.abs(Math.sin(f.angle) - (f.z > 5 ? 1 : -1)) < 0.01);
});
