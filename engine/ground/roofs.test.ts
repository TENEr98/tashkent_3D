import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { buildingGeometry, contains, wind } from './geometry.ts';
import { ROOF_KINDS, type RoofKind, roofThings } from './roofs.ts';
import { type Building, type Cell, Kind } from '../types.ts';
import { Vector2 } from 'three';

const cell = (key: string): Cell => JSON.parse(readFileSync(new URL(`../../frontend/public/city/${key}.json`, import.meta.url), 'utf8'));
// The centre, old mahallas and a massif of five-storey blocks: courtyards, hipped roofs and odd outlines.
const houses = ['0_0', '-4_-3', '-8_3'].flatMap(key => cell(key).buildings);

/** Heights of the roof of a house over a point, read from the very triangles that are drawn. */
function roofAt(position: ArrayLike<number>, x: number, z: number, y: number) {
  let found: number | null = null;
  for (let i = 0; i < position.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = Array.from({ length: 9 }, (_, k) => position[i + k]);
    const det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    if (Math.abs(det) < 1e-6) continue;
    const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / det, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / det;
    if (u < -1e-3 || v < -1e-3 || u + v > 1.001) continue;
    const h = u * ay + v * by + (1 - u - v) * cy;
    // The lids of lift rooms are over the roof: the roof is what is nearest to the foot of the thing.
    if (found === null || Math.abs(h - y) < Math.abs(found - y)) found = h;
  }
  return found;
}

test('nothing on the roofs of three real squares is over an edge or in the air', () => {
  let all = 0;
  for (const b of houses) {
    const things = roofThings(b);
    if (!things.length) continue;
    const ring = wind(b.p, false), holes = (b.o ?? []).map(o => wind(o, true));
    const position = buildingGeometry([b]).geometry.getAttribute('position').array;
    for (const { kind, x, y, z, turn, long } of things) {
      const r = ROOF_KINDS[kind].r;
      const points = kind === 'wire' ? [-0.5, 0, 0.5].map(t => [x + Math.cos(turn) * long! * t, z - Math.sin(turn) * long! * t]) : Array.from({ length: 8 }, (_, i) => [x + r * Math.cos((i * Math.PI) / 4), z + r * Math.sin((i * Math.PI) / 4)]);
      for (const [px, pz] of points) {
        const p = new Vector2(px, pz);
        assert.ok(contains(ring, p) && !holes.some(h => contains(h, p)), `${kind} over the edge at ${b.p.slice(0, 2)}`);
      }
      const roof = roofAt(position, x, z, y);
      assert.ok(roof !== null && y <= roof + 0.02 && y > roof - 1.2, `${kind}: foot at ${y}, roof at ${roof}`);
      all++;
    }
  }
  assert.ok(all > 1000, `${all}`);
});

test('there are more than ten kinds, and neighbours keep different sets', () => {
  const block = (x: number): Building => ({ p: [x, 0, x + 600, 0, x + 600, 140, x, 140], h: 160, k: Kind.block });
  const sets = [0, 700, 1400, 2100].map(x => [...new Set(roofThings(block(x)).map(t => t.kind))].sort().join());
  assert.ok(new Set(sets).size >= 3, sets.join(' | '));
  const seen = new Set<RoofKind>(houses.flatMap(b => roofThings(b).map(t => t.kind)));
  assert.equal(seen.size, Object.keys(ROOF_KINDS).length, [...seen].join());
  assert.ok(seen.size >= 10);
});
