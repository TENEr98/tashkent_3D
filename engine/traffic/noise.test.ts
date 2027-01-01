import assert from 'node:assert/strict';
import { test } from 'node:test';
import { noiseAt, sample, wallsOf, type Line, type Origin, type Source } from './noise.ts';
import type { Building } from '../types.ts';
import { around, seeded } from '../../tools/checks/city-files.ts';

// An avenue along z = 0, from x = -500 to 500 metres.
const avenue = sample([{ p: [-500, 0, 500, 0], origin: 'avenue' }]);
const none = wallsOf([]);
// A house between the avenue and a point behind it: from z = 30 to 40 metres, 40 metres wide. Decimetres, as the city has them.
const wall: Building = { p: [-200, 300, 200, 300, 200, 400, -200, 400], h: 100, k: 0 };

test('a house by an avenue is louder than one 300 metres away from it', () => {
  const near = noiseAt(avenue, none, 0, 10, 12);
  const far = noiseAt(avenue, none, 0, 300, 12);
  assert.ok(near.db > far.db, `${near.db} and ${far.db}`);
  assert.equal(near.main, 'avenue');
  assert.equal(near.level, 'шумно');
});

test('a house between the avenue and the point makes it quieter', () => {
  const open = noiseAt(avenue, none, 0, 60, 12);
  const behind = noiseAt(avenue, wallsOf([wall]), 0, 60, 12);
  assert.ok(behind.db < open.db, `${behind.db} and ${open.db}`);
});

test('at night the streets are not louder than by day', () => {
  const night = noiseAt(avenue, none, 0, 50, 2);
  const day = noiseAt(avenue, none, 0, 50, 12);
  assert.ok(night.db <= day.db);
  assert.equal(noiseAt([], none, 0, 0, 12).db, -Infinity);
});

// On the real city: twenty houses within 15 metres of an avenue, against the same houses without that avenue, and against a house
// of the same avenue 300 metres away. The roads come from the files of the city, the noise is the function under test.
test('on the real city the houses by an avenue are louder than without it, and louder than a house 300 metres away', () => {
  const box = { x0: -3000, x1: 3000, z0: -3000, z1: 3000 };
  const { roads, buildings } = around(box.x0, box.x1, box.z0, box.z1);
  const lines: Line[] = [];
  for (const r of roads) {
    const origin: Origin | undefined = ({ 0: 'street', 1: 'avenue', 2: 'rail', 4: 'runway' } as Record<number, Origin>)[r.c];
    if (origin) lines.push({ origin, p: r.p });
  }
  const sources: Source[] = sample(lines);
  const avenues = sources.filter(s => s.origin === 'avenue');
  const walls = wallsOf(buildings);
  const centres = buildings.filter(b => b.p.length >= 6).map(b => {
    const xs = b.p.filter((_, i) => i % 2 === 0), zs = b.p.filter((_, i) => i % 2 === 1);
    return { x: xs.reduce((a, v) => a + v, 0) / xs.length / 10, z: zs.reduce((a, v) => a + v, 0) / zs.length / 10 };
  });
  const sidewise = (p: { x: number; z: number }) => Math.min(...avenues.map(s => Math.hypot(s.x - p.x, s.z - p.z)));
  // Houses are tried in a seeded order until twenty are found: the distances are the slow part, so not all are measured.
  const next = seeded(4242);
  const order = centres.map(c => [next(), c] as const).sort((a, b) => a[0] - b[0]).map(([, c]) => c);
  const pick: typeof centres = [];
  for (const c of order) {
    if (pick.length === 20) break;
    if (sidewise(c) <= 15) pick.push(c);
  }
  assert.equal(pick.length, 20, 'houses by an avenue');
  const farOf = (near: { x: number; z: number }) => {
    for (const c of order) {
      const d = sidewise(c);
      if (d >= 280 && d <= 320 && Math.hypot(c.x - near.x, c.z - near.z) > 100) return c;
    }
    return null;
  };
  // Sources beyond 400 metres add nothing to a point (the noise reaches 250), so each question is asked of the ones near it.
  const around400 = (p: { x: number; z: number }) => sources.filter(s => Math.abs(s.x - p.x) < 400 && Math.abs(s.z - p.z) < 400);
  for (const p of pick) {
    const local = around400(p);
    const heard = noiseAt(local, walls, p.x, p.z, 12);
    const loud = heard.db;
    assert.equal(heard.main, 'avenue', `${Math.round(p.x)},${Math.round(p.z)}: the main source`);
    const quiet = noiseAt(local.filter(s => s.origin !== 'avenue'), walls, p.x, p.z, 12).db;
    assert.ok(loud > quiet, `${Math.round(p.x)},${Math.round(p.z)}: ${loud} against ${quiet} without the avenue`);
    const away = farOf(p);
    assert.ok(away, 'a house 300 metres away');
    const there = noiseAt(around400(away), walls, away.x, away.z, 12).db;
    assert.ok(loud > there, `${Math.round(p.x)},${Math.round(p.z)}: ${loud} against ${there} 300 m away`);
  }
});
