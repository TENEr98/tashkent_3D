import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { along } from '../traffic/net.ts';
import { busLines } from '../people/walkers.ts';
import { NO_LINES, type Transport } from '../types.ts';
import { rows, running, stopsOf } from './boards.ts';

const transport: Transport = { ...NO_LINES, ...JSON.parse(readFileSync(new URL('../../frontend/public/city/transport.json', import.meta.url), 'utf8')) };
const services = busLines(transport).map(l => l.service);
const stops = stopsOf(transport, services);

test('most stops of the map have their lines, with where they go', () => {
  assert.ok(stops.length > transport.busStops.length / 3 / 2, `${stops.length}`);
  assert.ok(stops.filter(s => s.calls.some(c => c.to)).length > stops.length * 0.9);
  assert.ok(!running(23.5) && !running(3) && running(12));
});

test('the minutes of the board are those in which the bus really comes', () => {
  let asked = 0;
  for (const stop of stops.filter((_, i) => i % 97 === 0)) {
    for (const clock of [8 * 3600 + 17, 18 * 3600 + 400]) {
      for (const row of rows(stop, clock)) {
        const calls = stop.calls.filter(c => c.ref === row.ref && c.to === row.to);
        // The clock goes on second by second till a bus of the line stands at the stop, as the city draws it.
        const came = calls.map(({ service, s }) => {
          for (let t = 0; t <= service.interval + 60; t++) if (service.positions(clock + t).some(at => Math.abs(at - s) < 0.5)) return t;
          return Infinity;
        });
        assert.ok(Math.abs(Math.min(...came) / 60 - row.minutes) <= 1, `${row.ref} at ${stop.x},${stop.z}: ${row.minutes} min, came in ${Math.min(...came)} s`);
        asked++;
      }
    }
  }
  assert.ok(asked > 30, `${asked}`);
  // The stop is where the line says it is.
  const [{ calls: [{ service, s }], x, z }] = stops;
  const at = along(service.path, s);
  assert.ok(Math.hypot(at.x - x, at.z - z) < 40);
});
