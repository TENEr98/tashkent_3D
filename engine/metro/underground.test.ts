import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { Transport } from '../types.ts';
import { along } from '../traffic/net.ts';
import { nearestOn } from '../traffic/traffic.ts';
import { after, linesOf } from './line.ts';
import { placeIn } from './underground.ts';

const { metro } = JSON.parse(readFileSync(new URL('../../frontend/public/city/transport.json', import.meta.url), 'utf8')) as Transport;
const lines = linesOf(metro);

test('the platforms of the viaduct lie on it, along it', () => {
  let found = 0;
  for (const [n, line] of lines.entries()) {
    const halls = metro[n].halls ?? [];
    for (let i = 0; i < halls.length; i += 4) {
      const [x, z, degrees] = halls.slice(i, i + 3), stop = line.stops.find(s => Math.hypot(s.x - x, s.z - z) < 120);
      assert.ok(stop, `${line.name}: nobody gets out at ${x}, ${z}`);
      const { place, turn } = placeIn(stop, { x: 0, y: 1.65, z: 0 }, { y: -1.1, z: 7.5 });
      // One rolls in beside the middle of the hall, not past it.
      assert.ok(Math.hypot(place.x - x, place.z - z) < 30, `${stop.name}: ${Math.hypot(place.x - x, place.z - z).toFixed(1)} m from the hall of the city`);
      assert.ok(Math.abs(Math.sin(turn - (degrees * Math.PI) / 180)) < 0.12, `${stop.name}: askew by ${((Math.asin(Math.abs(Math.sin(turn - (degrees * Math.PI) / 180))) * 180) / Math.PI).toFixed(1)} degrees`);
      assert.ok(place.y > 8 && place.y < 13, `${stop.name}: eyes ${place.y} m above the street`);
      found++;
    }
  }
  assert.ok(found >= 15, `${found}`);
});

test('the train keeps to its track on the viaduct without jumps', () => {
  for (const line of lines) for (const stop of line.stops) for (const way of [1, -1]) {
    const next = after(stop, way);
    if (!next || !line.open.length) continue;
    const length = Math.abs(next.s - stop.s), rails = { y: -1.1, z: way * 7.5 };
    let last: ReturnType<typeof placeIn> | null = null;
    for (let gone = 0; gone <= length; gone += 2) {
      const s = stop.s + way * gone, open = line.open.find(o => s > o.from + 15 && s < o.to - 15);
      if (!open) { last = null; continue; }
      // In the second half the axes are those of the next hall.
      const first = gone < length / 2, here = placeIn(first ? stop : next, { x: way * (first ? gone : gone - length), y: 0, z: rails.z }, rails);
      if (last) {
        const step = Math.hypot(here.place.x - last.place.x, here.place.z - last.place.z), bend = Math.abs(Math.sin(here.turn - last.turn));
        assert.ok(step > 1 && step < 3.2, `${stop.name}, ${next.name}: ${step.toFixed(2)} m in a step of two, ${gone} m on`);
        assert.ok(bend < 0.09, `${stop.name}, ${next.name}: turns ${bend.toFixed(3)} at once, ${gone} m on`);
        assert.ok(Math.abs(here.place.y - last.place.y) < 0.2, `${stop.name}, ${next.name}: a step of ${Math.abs(here.place.y - last.place.y)} m up`);
      }
      // On the deck, which is nine metres wide, except by the platforms.
      if (gone > 160 && length - gone > 160) assert.ok(nearestOn(open.path, here.place.x, here.place.z).distance < 3.6, `${stop.name}, ${next.name}: ${nearestOn(open.path, here.place.x, here.place.z).distance.toFixed(1)} m beside the line`);
      last = here;
    }
  }
  assert.ok(along(lines.find(l => l.open.length)!.open[0].path, 1000).y > 0);
});
