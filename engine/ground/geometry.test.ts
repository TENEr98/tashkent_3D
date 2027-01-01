import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { BufferGeometry } from 'three';
import { areaGeometry, arrowGeometry, bridgeGeometry, buildingGeometry, detailGeometry, footGeometry, frontLights, frontOf, KERB, shutNear, markingGeometry, pavementGeometry, pieces, pitGeometry, ribbonGeometry, stopGeometry } from './geometry.ts';
import { type Building, Kind } from '../types.ts';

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
  const ys = Array.from({ length: top.getAttribute('position').count }, (_, i) => top.getAttribute('position').getY(i));
  assert.ok(Math.abs(Math.max(...ys) - KERB) < 1e-6 && ys[0] < 0.05 && ys.at(-1)! < 0.05, 'the kerb is dropped at both ends');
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

test('a bridge leaves out the parapet where a ramp joins, and the column over a road', () => {
  const count = (more: object) => bridgeGeometry([{ p: [0, 0, 200, 0], y: [62, 62], w: 80, ...more }]).getAttribute('position').count;
  assert.ok(count({ rim: [1, 0, 200] }) < count({}) && count({ rim: [0, 0, 200, 1, 0, 200] }) < count({ rim: [1, 0, 200] }));
  assert.ok(count({ open: [1] }) < count({}));
});

test('an underpass has walls down to the road, and the ground opens over its ramp but not over its ceiling', () => {
  const road = { p: [0, 0, 1000, 0, 2000, 0], y: [0, -58, -58], w: 80, c: 1 as const, cover: [1000, 2000] };
  const p = bridgeGeometry([road]).getAttribute('position');
  const heights = Array.from({ length: p.count }, (_, i) => p.getY(i));
  assert.ok(Math.min(...heights) < -5.5 && Math.max(...heights) <= 1);
  const pit = pitGeometry([road]).getAttribute('position');
  for (let i = 0; i < pit.count; i++) assert.ok(pit.getX(i) <= 100.1 && pit.getY(i) === 0);
});

test('cuts leave the rest of a line, with its heights', () => {
  const rest = pieces([0, 0, 100, 0], [0, 100], [2, 4]);
  assert.deepEqual(rest.map(r => r.p.map(Math.round)), [[0, 0, 20, 0], [40, 0, 100, 0]]);
  assert.deepEqual(rest[1].y!.map(Math.round), [40, 100]);
});

test('arrows lie along the lane; one gives way at dashes and stops at a whole line', () => {
  const g = arrowGeometry([500, 0, 0, 1]);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) assert.ok(Math.abs(p.getZ(i)) <= 1.01 && Math.abs(p.getX(i) - 50) < 2.8);
  const lines = (size: number) => stopGeometry([0, 0, 0, size]).getAttribute('position').count / 4;
  assert.equal(lines(60), 1);
  assert.ok(lines(-60) > 4);
});

test('the front of a building looks outwards', () => {
  const f = frontOf({ ...block, p: [0, 0, 400, 0, 400, 100, 0, 100] });
  assert.ok(Math.abs(f.x - 20) < 0.1 && Math.abs(Math.sin(f.angle) - (f.z > 5 ? 1 : -1)) < 0.01);
});

test('light from doors and shops falls outside the house, and its foot lies on the ground around it', () => {
  const house = { p: [0, 0, 400, 0, 400, 150, 0, 150], h: 160, k: Kind.block } as Building;
  const lights = frontLights([house]);
  assert.ok(lights.length > 0);
  for (let i = 0; i < lights.length; i += 3) assert.ok(lights[i] < 0 || lights[i] > 40 || lights[i + 1] < 0 || lights[i + 1] > 15);
  const p = footGeometry([house]).getAttribute('position');
  assert.equal(p.count, 24);
  for (let i = 0; i < p.count; i++) assert.ok(p.getY(i) < 0.05 && p.getX(i) <= 40 + 1.8);
});

test('public houses by a school of the map go dark with it, homes do not', () => {
  const school: Building = { p: square, h: 100, k: Kind.public };
  const { geometry, starts } = buildingGeometry([school, { ...school, k: Kind.block }]);
  assert.ok(shutNear(geometry, starts, [school, { ...school, k: Kind.block }], 0, 0, [[30, 5, 18.5]]));
  const shut = geometry.getAttribute('shut');
  assert.deepEqual([shut.getX(0), shut.getX(starts[1])], [148, 0]);
  assert.ok(!shutNear(geometry, starts, [school], 0, 0, [[500, 5, 18.5]]));
});
