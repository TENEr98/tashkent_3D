import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { CHANGES } from '../../frontend/tashkent/metro.ts';
import type { Transport } from '../types.ts';
import { after, linesOf, openBetween } from './line.ts';
import { lasts } from './timetable.ts';

const { metro } = JSON.parse(readFileSync(new URL('../../frontend/public/city/transport.json', import.meta.url), 'utf8')) as Transport;
const lines = linesOf(metro, CHANGES);

test('every line can be ridden from end to end and back, and no run is too short or too long', () => {
  for (const { name, stops } of lines) for (const way of [1, -1]) {
    let stop = way > 0 ? stops[0] : stops.at(-1)!, count = 1;
    for (let next = after(stop, way); next; next = after(stop, way)) {
      const length = Math.abs(next.s - stop.s);
      assert.ok(length > 600 && length < 4000, `${name}: ${stop.name} → ${next.name} ${length} m`);
      assert.ok(lasts(length) > 40 && lasts(length) < 220);
      stop = next;
      count++;
    }
    assert.equal(count, metro.find(l => l.name === name)!.stops.length, name);
  }
});

test('one can change between lines, and it is not far to walk', () => {
  const changes = lines.flatMap(l => l.stops).filter(s => s.change.length);
  assert.equal(changes.length, CHANGES.length * 2);
  for (const stop of changes) for (const other of stop.change) {
    assert.notEqual(stop.line, other.line);
    assert.ok(other.change.includes(stop) && Math.hypot(stop.x - other.x, stop.z - other.z) < 400, stop.name);
  }
  // By changing one gets to every line from any other.
  const seen = new Set([lines[0]]);
  for (const line of seen) for (const stop of line.stops) for (const other of stop.change) seen.add(other.line);
  assert.equal(seen.size, lines.length);
});

test('the track is in the open where the map raises it, the same on the way back', () => {
  const stop = (name: string) => lines.flatMap(l => l.stops).find(s => s.name === name)!;
  assert.deepEqual(openBetween(stop('Пушкин'), stop('Буюк Ипак Йули')), []);
  const [[a, b]] = openBetween(stop('Сергели'), stop('Узгариш'));
  assert.ok(a === 0 && Math.abs(b - 847) < 2, 'all the way');
  const down = openBetween(stop('Чаштепа'), stop('Алмазар')), up = openBetween(stop('Алмазар'), stop('Чаштепа'));
  const length = stop('Алмазар').s - stop('Чаштепа').s;
  assert.ok(down.length === 1 && down[0][0] === 0 && down[0][1] > 1000 && down[0][1] < length - 300, 'then it dives');
  assert.ok(Math.abs(up[0][0] - (length - down[0][1])) < 0.01 && Math.abs(up[0][1] - length) < 0.01);
});
