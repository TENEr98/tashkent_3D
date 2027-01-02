import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CYCLE, lightAt, RED, Signals, WALK_AFTER, WALK_BEFORE } from './lights.ts';
import { lampsOfPost, lampsOfWalk, REACHES, signalPost, walkPost } from './signalPosts.ts';

test('the seconds left run down to the next colour, and the three colours fill the cycle', () => {
  const lasts = [0, 0, 0];
  for (let t = 0; t < CYCLE; t += 0.5) {
    const { shows, left } = lightAt(t + 86400 - 20, 13), next = lightAt(t + 86400 - 20 + left + 0.01, 13).shows;
    lasts[shows] += 0.5;
    assert.ok(left > 0 && left <= RED && next === [2, 0, 1][shows], `${shows} for ${left} s, then ${next}`);
  }
  assert.deepEqual(lasts, [RED, 3, CYCLE - RED - 3]);
  // While people may walk the cars stand, also if it is long after midnight or before it.
  for (let t = 27 + WALK_AFTER; t < CYCLE - WALK_BEFORE; t++) assert.equal(lightAt(t - CYCLE * 3, 0).shows, 0);
});

test('only those stop who drive up to the line, and they know how far it is', () => {
  // A road that runs east, 14 m wide; its cars get green at second 0.
  const lights = new Signals([100, 0, 0, 140, 0]), car = { x: 80, z: 3, heading: 0.05 };
  assert.equal(lights.ahead(car, 10), Infinity, 'green');
  assert.equal(lights.ahead(car, 25), 20, 'yellow');
  assert.equal(lights.ahead(car, 40), 20, 'red');
  assert.equal(lights.ahead({ ...car, x: 102 }, 40), Infinity, 'past the line');
  assert.equal(lights.ahead({ ...car, heading: Math.PI }, 40), Infinity, 'the other way');
  assert.equal(lights.ahead({ ...car, z: 12 }, 40), Infinity, 'on a road beside it');
  assert.equal(lights.ahead({ ...car, y: 6 }, 40), Infinity, 'on a bridge above');
  // Of two lines one after the other the near one counts, whatever the far one shows.
  const two = new Signals([100, 0, 0, 140, 0, 120, 0, 0, 140, 28]);
  assert.equal(two.ahead(car, 10), Infinity);
  assert.equal(two.ahead(car, 40), 20);
});

test('a post has all its lamps before it, and the board its two figures, the tens on the left', () => {
  const middles = (geometry: ReturnType<typeof lampsOfPost>, kind: number) => {
    const [p, patch] = [geometry.getAttribute('position'), geometry.getAttribute('tile')], list: [number, number, number][] = [];
    for (let i = 0; i < p.count; i += 4) if (patch.getZ(i) === kind) list.push([0, 1, 2].map(k => [0, 1, 2, 3].reduce((sum, c) => sum + p.getComponent(i + c, k) / 4, 0)) as [number, number, number]);
    return list;
  };
  for (const reach of REACHES) {
    const lamps = lampsOfPost(reach), box = signalPost(reach);
    box.computeBoundingBox();
    assert.ok(Math.abs((reach > 0 ? box.boundingBox!.max.x : box.boundingBox!.min.x) - reach) < 0.4 && box.boundingBox!.max.y < 6.5);
    const [red, yellow, green] = [0, 1, 2].map(kind => middles(lamps, kind));
    assert.ok(red.length === (Math.abs(reach) > 7 ? 3 : 2) && red.every(([x, y], i) => y > yellow[i][1] && yellow[i][1] > green[i][1] && x === green[i][0]));
    const [tens, ones] = [3, 4].map(kind => middles(lamps, kind)[0][0]);
    // Seen from before it, from -z, the left is towards +x.
    assert.ok(tens > ones && Math.abs(ones) < Math.abs(reach));
  }
  assert.equal(middles(lampsOfWalk(), 5).length + middles(lampsOfWalk(), 6).length, 2);
  assert.ok(walkPost().getAttribute('position').count > 50);
});

test('on foot one may go while the cars stand long enough, and where there are no lights nobody says', () => {
  const lights = new Signals([], [100, 0, 0, 140, 0]), me = { x: 100, z: -7.6, heading: Math.PI / 2 };
  assert.deepEqual([10, 26, 30, 50].map(t => lights.walk(me, t, 12)), [false, false, true, false]);
  assert.equal(lights.walk(me, 30, 27), false, 'too slow for what is left');
  assert.equal(lights.walk({ ...me, x: 130 }, 30, 12), null);
  assert.equal(lights.walk({ ...me, heading: 0 }, 10, 12), null, 'walking along the road');
  // The two halves of an avenue, one behind the other: only the near one counts, the other has its own kerb.
  const both = new Signals([], [100, 0, 0, 140, 0, 100, 18, 180, 140, 28]);
  assert.equal(both.walk(me, 30, 12), true);
});
