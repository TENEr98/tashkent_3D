import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { insideOf, toSegment } from '../../engine/ground/kit.ts';
import { type Cell, cellKey, cellOrigin } from '../../engine/types.ts';
import { blocked, obstacles } from '../../engine/ground/walk.ts';
import { clearWashes, footprint, groundOf, LOOKS, onWash, WASH, type Wash, washLooks, washParts, washWalls } from '../../engine/ground/wash.ts';

const city = new URL('../../frontend/public/city/', import.meta.url);
const json = (file: string) => JSON.parse(readFileSync(new URL(file, city), 'utf8'));
const washes: Wash[] = json('washes.json');
const overview: Record<string, Cell> = json('overview.json');
const detail: string[] = json('index.json').cells;
const cells = new Map<string, Cell[]>();
const near = (key: string) => {
  let found = cells.get(key);
  if (!found) cells.set(key, (found = [overview[key], detail.includes(key) ? json(`${key}.json`) : undefined].filter(Boolean) as Cell[]));
  return found;
};

/** Houses, roads and pavements around a place, in metres of the city; the eight cells around are asked too. */
function around(x: number, z: number) {
  const houses: number[][][] = [];
  const lines: { p: number[]; half: number; what: string }[] = [];
  const [i, j] = cellKey(x, z).split('_').map(Number);
  const close = (p: number[]) => {
    const xs = p.filter((_, n) => n % 2 === 0), zs = p.filter((_, n) => n % 2 === 1);
    return Math.min(...xs) < x + 30 && Math.max(...xs) > x - 30 && Math.min(...zs) < z + 30 && Math.max(...zs) > z - 30;
  };
  for (let a = i - 1; a <= i + 1; a++) {
    for (let b = j - 1; b <= j + 1; b++) {
      const [ox, oz] = cellOrigin(`${a}_${b}`);
      const world = (p: number[]) => p.map((v, n) => v / 10 + (n % 2 ? oz : ox));
      for (const cell of near(`${a}_${b}`)) {
        for (const h of cell.buildings) {
          const rings = [h.p, ...(h.o ?? [])].map(world);
          // insideOf takes decimetres.
          if (close(rings[0])) houses.push(rings.map(r => r.map(v => v * 10)));
        }
        for (const r of cell.roads) if (close(world(r.p))) lines.push({ p: world(r.p), half: r.w / 20, what: 'road' });
        for (const p of cell.pavements ?? []) if (close(world(p))) lines.push({ p: world(p), half: 1.2, what: 'pavement' });
      }
    }
  }
  return (u: number, v: number) => (houses.some(h => insideOf(h, u, v)) ? 'house'
    : lines.find(l => l.p.some((_, n) => n % 2 === 0 && n > 1 && toSegment(u, v, l.p[n - 2], l.p[n - 1], l.p[n], l.p[n + 1]) < l.half))?.what);
}

test('every car wash of the map stands clear of roads, pavements, houses and other washes', () => {
  // 149 places on the map, less the ones drawn twice.
  assert.ok(washes.length >= 145, `${washes.length} washes`);
  const ground = washes.map(([x, z, angle, bays, kind]) => {
    const [x0, x1, z0, z1] = footprint(bays, kind);
    const [fx, fz] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
    const points: [number, number][] = [];
    for (let i = 0, n = Math.ceil((x1 - x0) * 2); i <= n; i++) {
      for (let j = 0, m = Math.ceil((z1 - z0) * 2); j <= m; j++) {
        const [u, v] = [x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * j) / m];
        points.push([x + fx * u - fz * v, z + fz * u + fx * v]);
      }
    }
    return { x, z, fx, fz, x0, x1, z0, z1, points };
  });
  const wrong: string[] = [];
  ground.forEach((g, i) => {
    const covered = around(g.x, g.z);
    for (const [x, z] of g.points) {
      const other = ground.findIndex((o, j) => {
        if (j === i || Math.abs(o.x - x) > 25 || Math.abs(o.z - z) > 25) return false;
        const [u, v] = [(x - o.x) * o.fx + (z - o.z) * o.fz, (z - o.z) * o.fx - (x - o.x) * o.fz];
        return u > o.x0 && u < o.x1 && v > o.z0 && v < o.z1;
      });
      const what = other < 0 ? covered(x, z) : `wash ${other}`;
      if (what) return void wrong.push(`${i} at ${washes[i][0]} ${washes[i][1]}: ${what}`);
    }
  });
  assert.deepEqual(wrong, []);
});

test('cars drive in past no house, and nobody walks right before the bays', () => {
  const wrong: string[] = [];
  for (const wash of washes) {
    const [x, z, angle, bays, kind, , drive] = wash;
    if (!bays) continue;
    const [c, s] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
    const [, x1, z0, z1] = footprint(bays, kind), covered = around(x, z);
    const seen = new Set<string>();
    for (const [from, to, left, right] of groundOf(wash)) for (let u = Math.max(from, x1 + 0.1); u < to - 0.5; u += 0.4) for (let v = left; v <= right; v += 0.4) {
      const what = covered(x + u * c - v * s, z + u * s + v * c);
      if (what === 'house' || (what && u < x1 + Math.min(drive - 0.8, 5) && v > z0 && v < z1)) seen.add(`${what} ${(u - x1).toFixed(0)} m before the bays`);
    }
    if (seen.size) wrong.push(`${x} ${z}: ${[...seen].join(', ')}`);
  }
  assert.deepEqual(wrong, []);
});

test('the entry looks towards the nearest road', () => {
  const wrong: string[] = [];
  washes.forEach(([x, z, angle, bays], i) => {
    if (!bays) return;
    const [a, b] = cellKey(x, z).split('_').map(Number);
    let best = Infinity, dx = 0, dz = 0;
    for (let n = 0; n < 9; n++) {
      const key = `${a - 1 + (n % 3)}_${b - 1 + Math.floor(n / 3)}`;
      const [ox, oz] = cellOrigin(key);
      for (const road of near(key).flatMap(c => c.roads).filter(r => r.c < 2 && !r.y)) {
        for (let k = 2; k < road.p.length; k += 2) {
          const [u, v, s, t] = [road.p[k - 2] / 10 + ox, road.p[k - 1] / 10 + oz, road.p[k] / 10 + ox, road.p[k + 1] / 10 + oz];
          const along = Math.max(0, Math.min(1, ((x - u) * (s - u) + (z - v) * (t - v)) / ((s - u) ** 2 + (t - v) ** 2 || 1)));
          const [px, pz] = [u + (s - u) * along - x, v + (t - v) * along - z];
          if (Math.hypot(px, pz) < best) [best, dx, dz] = [Math.hypot(px, pz), px, pz];
        }
      }
    }
    const off = Math.abs(((Math.atan2(dz, dx) * 180) / Math.PI - angle + 540) % 360 - 180);
    // A wash backed against a wall looks where the wall does, never away from the road.
    if (off > 90) wrong.push(`${i} at ${x} ${z}: ${off.toFixed(0)} degrees off`);
  });
  assert.deepEqual(wrong, []);
});

test('rows are sound and close washes look different', () => {
  for (const [, , angle, bays, kind, name, drive] of washes) {
    assert.ok(bays ? drive >= 0 && drive < 40 : drive === 0, `${name}: ${drive} m to the road`);
    assert.ok(Math.abs(angle) <= 180 && (bays === 0 || (kind === 1 ? bays === 1 : bays >= 2 && bays <= 4)));
    assert.doesNotMatch(name, /Дим[аы]|Дилшод|Рустам|Максуд|Замира|Пулат|Абдурах/);
  }
  const looks = washLooks(washes);
  washes.forEach(([x, z], i) => washes.forEach(([u, v], j) => {
    if (i < j && Math.hypot(x - u, z - v) < 400) assert.notEqual(looks[i], looks[j], `washes ${i} and ${j}`);
  }));
  assert.equal(new Set(looks).size, LOOKS.length);
});

test('the parts of a wash have the sizes of the table and few triangles', () => {
  const sizes = { bay: [6.5, 4, 3.4, 350], tunnel: [11, 5, 3.8, 700], brushes: [1, 4, 3, 900], washer: [0.6, 0.5, 1, 450], foam: [0.5, 0.5, 1.5, 250], vacuum: [0.6, 0.6, 1.6, 300], buckets: [0.9, 0.6, 0.5, 300], carpets: [1, 5, 2, 500], sign: [0.3, 2.4, 4.2, 250], puddle: [4.5, 3, 0.03, 200] } as const;
  const wrong: string[] = [];
  for (const [kind, [x, z, y, most]] of Object.entries(sizes)) {
    const g = WASH[kind as keyof typeof WASH].make();
    g.computeBoundingBox();
    const b = g.boundingBox!;
    const got = [b.max.x - b.min.x, b.max.z - b.min.z, b.max.y];
    if (got.some((v, i) => Math.abs(v / [x, z, y][i] - 1) > 0.05)) wrong.push(`${kind} ${got.map(v => v.toFixed(3))}`);
    if (g.getAttribute('position').count / 3 > most) wrong.push(`${kind} ${g.getAttribute('position').count / 3} triangles`);
  }
  assert.deepEqual(wrong, []);
  assert.ok(washParts(3, 0, 0).filter(p => p.kind === 'bay').length === 3);
});

test('nothing of the map is left standing in a wash, and only there', () => {
  let gone = 0;
  for (const key of new Set(washes.map(([x, z]) => cellKey(x, z)))) {
    const [ox, oz] = cellOrigin(key), before: Cell = json(`${key}.json`), after = clearWashes(key, before, washes);
    for (const [what, step] of [['trees', 2], ['parked', 3], ['lamps', 3]] as const) {
      gone += (before[what].length - after[what].length) / step;
      assert.equal(after[what].length % step, 0);
      for (let i = 0; i < after[what].length; i += step) assert.ok(!onWash(washes, ox + after[what][i] / 10, oz + after[what][i + 1] / 10, 0), `${what} in ${key}`);
    }
  }
  assert.ok(gone > 50 && gone < 300, `${gone} things removed`);
});

test('a car drives into a bay and through a tunnel, but nobody passes their sides', () => {
  for (const wash of washes) {
    const [x, z, angle, bays, kind] = wash, solid = [obstacles(0, 0, washWalls(wash))];
    const [c, s] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
    const shut = (ahead: number, aside: number) => blocked(solid, x + ahead * c - aside * s, z + ahead * s + aside * c);
    for (const bay of washParts(bays, kind, 0).filter(p => p.kind === 'bay' || p.kind === 'tunnel')) {
      for (let ahead = 9; ahead > (kind ? -9 : -2.4); ahead -= 0.3) assert.ok(!shut(bay.ahead + ahead, bay.aside), 'way in');
      for (const side of [-1, 1]) assert.ok(shut(bay.ahead, bay.aside + (kind ? 2.4 : 1.9) * side), 'side');
      if (!kind) assert.ok(shut(bay.ahead - 3.2, bay.aside), 'back');
    }
  }
});
