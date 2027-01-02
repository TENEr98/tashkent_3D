import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { CHANGES, hours, INTERVALS } from '../../frontend/tashkent/metro.ts';
import type { Transport } from '../types.ts';
import { linesOf } from './line.ts';
import { every, isOpen, LineTimes, spanAt } from './service.ts';
import { AWAY, trainAt } from './timetable.ts';
import { Trip } from './trip.ts';

const { metro } = JSON.parse(readFileSync(new URL('../../frontend/public/city/transport.json', import.meta.url), 'utf8')) as Transport;
const lines = linesOf(metro, CHANGES), ring = 'Кольцевая', of = (line: string) => (day: string) => hours(line, day);

test('every line has its own interval and hours: rush, day, late evening, night, and the night of the New Year', () => {
  for (const { name } of lines) {
    const rush = INTERVALS[name], day = '2026-12-30', eve = '2026-12-31', open = (date: string, hour: number) => isOpen(of(name), date, hour);
    assert.ok(rush >= 90 && rush <= 600, name);
    assert.ok(open(day, 8.5) && every(rush, 8.5) === rush, `${name}: rush`);
    assert.ok(open(day, 13) && every(rush, 13) > rush, `${name}: day`);
    assert.ok(open(day, 22.5) && every(rush, 22.5) > every(rush, 13), `${name}: late`);
    assert.ok(!open(day, 2) && !open(day, 4.99) && open(day, 5), `${name}: night`);
    assert.equal(open(day, 23.5), name !== ring);
    // Over midnight, whether the calendar has been turned or not.
    assert.ok(open(eve, 24.5) && open('2027-01-01', 0.5) && !open(eve, 25.1) && !open('2027-01-01', 1.1), `${name}: New Year`);
    assert.ok(!open(day, 24.5) && open(day, 29.1), `${name}: a city left running`);
  }
});

test('the last train is at its end before the line shuts, and no one stands at a platform after it', () => {
  for (const line of lines) {
    const times = new LineTimes(line), cycle = every(INTERVALS[line.name], 23), span = spanAt(of(line.name), '2026-12-30', 22);
    assert.deepEqual(times.trains(span[1], cycle, span), [], line.name);
    assert.ok(times.trains(span[1] - 600, cycle, span).length, `${line.name}: ten minutes before`);
    assert.deepEqual(times.trains(span[0] - 1, cycle, span), []);
    for (const stop of line.stops) for (const until of times.times(stop, [1, -1], cycle, span).until) assert.ok(until + 25 <= span[1], stop.name);
  }
});

test('the train over the streets and the one at the platform are the same train', () => {
  for (const line of lines) {
    const times = new LineTimes(line), cycle = every(INTERVALS[line.name], 13);
    let met = 0;
    for (const [i, stop] of line.stops.entries()) for (const [track, way] of ([1, -1] as const).entries()) {
      const { late } = times.times(stop, [1, -1], cycle);
      for (let clock = 47000; clock < 47000 + cycle; clock += 7.3) {
        const { x } = trainAt(clock + late[track], cycle);
        // Before the first stop and after the last one there is no line for the city to draw.
        if (x === null || (x < 0 && i === (way > 0 ? 0 : line.stops.length - 1)) || (x > 0 && i === (way > 0 ? line.stops.length - 1 : 0))) continue;
        const near = Math.min(...times.trains(clock, cycle).filter(t => t.way === way).map(t => Math.abs(t.s - (stop.s + way * x))));
        assert.ok(near < 0.01, `${stop.name}, ${way}: ${near} m`);
        if (Math.abs(x) > 1 && Math.abs(x) < AWAY) met++;
      }
    }
    assert.ok(met > 20, line.name);
  }
});

test('whoever rides stays in a train of the timetable, and the last one has nobody waiting after it', () => {
  const line = lines.find(l => l.name === ring)!, times = new LineTimes(line), rush = INTERVALS[ring];
  const hall = () => ({ tracks: [1, -1].map(way => ({ at: new Vector3(0, -1.1, way * 7.5), way })), ground: (x: number, z: number) => (Math.abs(x) < 49.6 && Math.abs(z) < 5.6 ? 0 : null), leaves: () => false, start: { x: -44, z: 1.7 }, top: null });
  const span = spanAt(of(ring), '2026-12-30', 21), plan = (stop: (typeof line.stops)[number], ways: number[], clock: number) => times.times(stop, ways, every(rush, clock / 3600), span);
  const trip: Trip = new Trip(line.stops[3], hall(), false, stop => trip.bring(stop, hall()), () => {}, plan, 12 * 3600);
  const go = (until: () => boolean, most: number) => { let t = 0; for (; !until() && t < most; t += 0.05) trip.step(0.05); assert.ok(until(), trip.stop.name); };
  assert.ok(Math.max(...(trip.waits as number[])) <= every(rush, 12));
  go(() => trip.view().boards.includes(0), 900);
  trip.through(0);
  for (let n = 0; n < 3; n++) {
    const from = trip.stop;
    go(() => trip.stop !== from && !trip.run, 400);
    const { x } = trip.train(0), near = Math.min(...times.trains(trip.clock, every(rush, 12)).filter(t => t.way === 1).map(t => Math.abs(t.s - trip.stop.s - x!)));
    assert.ok(near < 1, `${trip.stop.name}: ${near} m from the timetable`);
  }
  const late = new Trip(line.stops[3], hall(), false, () => {}, () => {}, plan, 22.99 * 3600);
  assert.deepEqual(late.waits, [null, null]);
  late.skip();
  assert.equal(late.clock, 22.99 * 3600);
});
