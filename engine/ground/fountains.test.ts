import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { boxOf, inset, jetsOf } from './fountains-layout.ts';
import { type Fountain, Fountains, season } from './fountains.ts';

const strip: Fountain = { p: [0, 0, 400, 0, 400, 40, 0, 40] };
const calm = new THREE.Vector2();
const visible = (f: Fountains) => f.group.children.map(c => c.visible);

test('the box of a turned strip keeps its length, and insetting shrinks it whatever way it is wound', () => {
  const c = Math.SQRT1_2;
  const ring = ([[0, 0], [40, 0], [40, 4], [0, 4]] as [number, number][]).map(([x, z]): [number, number] => [(x - z) * c, (x + z) * c]);
  for (const r of [ring, [...ring].reverse()]) {
    const [outer, inner] = [boxOf(r), boxOf(inset(r, 0.5))];
    assert.ok(Math.abs(outer.long - 20) < 1e-6 && Math.abs(outer.wide - 2) < 1e-6);
    assert.ok(Math.abs(inner.long - 19.5) < 1e-6 && Math.abs(inner.wide - 1.5) < 1e-6);
  }
});

test('jets start and land inside the basin', () => {
  const round: Fountain = { p: Array.from({ length: 20 }, (_, i) => [Math.cos((i / 10) * Math.PI) * 60, Math.sin((i / 10) * Math.PI) * 60]).flat() };
  for (const f of [strip, round]) {
    const xs = f.p!.filter((_, i) => i % 2 === 0).map(v => v / 10);
    const zs = f.p!.filter((_, i) => i % 2).map(v => v / 10);
    const jets = jetsOf(f);
    assert.ok(jets.length > 8);
    for (const j of jets) {
      const t = (2 * j.vy) / 9.81;
      for (const [v, all] of [[j.x, xs], [j.x + j.vx * t, xs], [j.z, zs], [j.z + j.vz * t, zs]] as const) assert.ok(v > Math.min(...all) && v < Math.max(...all));
    }
  }
});

test('abandoned fountains stay dry', () => assert.equal(jetsOf({ ...strip, off: 1 }).length, 0));

test('winter leaves only the stone, distance leaves nothing', () => {
  const f = new Fountains([strip]);
  f.setMoment(7, 0);
  assert.ok(f.update(0, { x: 0, z: 0, distance: 90 }, calm));
  assert.deepEqual(visible(f), [true, true, true]);
  f.setMoment(season()[1] + 1, 0);
  assert.ok(!f.update(0, { x: 0, z: 0, distance: 90 }, calm));
  assert.deepEqual(visible(f), [true, false, false]);
  f.setMoment(7, 0);
  f.update(0, { x: 3000, z: 0, distance: 90 }, calm);
  assert.deepEqual(visible(f), [false, false, false]);
});
