import assert from 'node:assert/strict';
import { test } from 'node:test';
import { placeOf } from '../people/errands.ts';
import { bikeWay, pairs } from './cycle.ts';
import { Streets } from './streets.ts';
import { Walkways } from './route.ts';
import { WALK, type WalkEdge } from '../types.ts';
import { read, seeded, streetsOf, walkEdges } from '../../tools/checks/city-files.ts';
import { pace } from '../../tools/pace.ts';

// A one-way street from A (0,0) to B (100,0), and a loop back through C (50,50). Coming back to A on the one-way is not allowed.
const loop: WalkEdge[] = [
  { p: [0, 0, 1000, 0], f: WALK.road },
  { p: [1000, 0, 500, 500], f: WALK.road },
  { p: [500, 500, 0, 0], f: WALK.road },
];
test('a bicycle does not ride a one-way street the wrong way, and goes round by the loop', () => {
  const streets = new Streets();
  streets.add([{ p: [0, 0, 10000, 0], c: 0, o: 1 }], 0, 0);
  const bike = bikeWay(new Walkways(loop), loop, streets, { x: 100, z: 0 }, { x: 0, z: 0 });
  assert.ok(bike);
  assert.ok(!bike.route.edges.includes(0));
  assert.ok(Math.abs(bike.route.length - 141.4) < 2, `${bike.route.length}`);
  assert.ok(bike.minutes > 0);
});

// Fifteen trips of one to five kilometres on the real streets; the same trips for the same seed.
test('on the real streets fifteen bicycle trips of 1 to 5 km keep to no more avenue than the shortest legal way, ride no one-way street backwards, and are quick', () => {
  const walk = walkEdges();
  const ways = new Walkways(walk);
  const { streets, roads } = streetsOf(-6000, 6000, -6000, 6000);
  const names = read('search') as [string, number, number][];
  const places = names.filter(([name]) => ['school', 'bazaar', 'clinic', 'pharmacy'].includes(placeOf(name) ?? '')).map(([, x, z]) => ({ x, z }));
  const next = seeded(777);
  const oneway = roads.filter(r => r.o);
  const trips: { route: number; backwards: number; ms: number; avenue: number; shortAvenue: number }[] = [];
  for (let tries = 0; tries < 400 && trips.length < 15; tries++) {
    const a = places[Math.floor(next() * places.length)], b = places[Math.floor(next() * places.length)];
    const straight = Math.hypot(a.x - b.x, a.z - b.z);
    if (straight < 800 || straight > 4000) continue;
    const started = performance.now();
    const bike = bikeWay(ways, walk, streets, a, b);
    const ms = performance.now() - started;
    if (!bike) continue;
    // Brute force: every piece of the way is compared with the one-way streets near it, and a ride against one is counted.
    let backwards = 0;
    const P = pairs(bike.route);
    // Only the one-way streets within 50 metres of the way's box can be near it: the rest is not looked at.
    const xs = P.map(p => p[0]), zs = P.map(p => p[1]);
    const nearby = oneway.filter(r => {
      const rx = r.p.filter((_, i) => i % 2 === 0), rz = r.p.filter((_, i) => i % 2 === 1);
      return Math.max(...rx) >= Math.min(...xs) - 50 && Math.min(...rx) <= Math.max(...xs) + 50 && Math.max(...rz) >= Math.min(...zs) - 50 && Math.min(...rz) <= Math.max(...zs) + 50;
    });
    for (let i = 1; i < P.length; i++) {
      const [[ax, az], [bx, bz]] = [P[i - 1], P[i]];
      const [mx, mz] = [(ax + bx) / 2, (az + bz) / 2];
      for (const r of nearby) {
        for (let k = 0; k + 3 < r.p.length; k += 2) {
          const [cx, cz, dx, dz] = [r.p[k], r.p[k + 1], r.p[k + 2], r.p[k + 3]];
          const [ex, ez] = [dx - cx, dz - cz], long = Math.hypot(ex, ez) || 1;
          const t = Math.max(0, Math.min(1, ((mx - cx) * ex + (mz - cz) * ez) / (long * long)));
          if (Math.hypot(cx + ex * t - mx, cz + ez * t - mz) > 3) continue;
          const [tx, tz] = [bx - ax, bz - az];
          const tl = Math.hypot(tx, tz) || 1;
          if (Math.abs((tx * ex + tz * ez) / (tl * long)) < Math.cos((20 * Math.PI) / 180)) continue;
          if ((tx * ex + tz * ez) < 0) backwards++;
        }
      }
    }
    const legal = bikeWay(ways, walk, streets, a, b, true);
    if (!legal) continue;
    trips.push({ route: bike.route.length, backwards, ms, avenue: bike.avenue, shortAvenue: legal.avenue });
  }
  assert.equal(trips.length, 15, `${trips.length} trips`);
  const most = 2000 * pace();
  for (const t of trips) {
    assert.ok(t.avenue <= t.shortAvenue + 1e-9, `${t.avenue} against ${t.shortAvenue}`);
    assert.equal(t.backwards, 0, 'a one-way street ridden backwards');
    assert.ok(t.ms < most, `${Math.round(t.ms)} ms, at most ${Math.round(most)} on a core that is as slow as this one is now`);
  }
});
