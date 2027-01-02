import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { CHANGES } from '../../frontend/tashkent/metro.ts';
import type { Transport } from '../types.ts';
import { linesOf, type Stop } from './line.ts';
import { lasts, STOP, TOP } from './timetable.ts';
import { type Hall, Trip } from './trip.ts';

const { metro } = JSON.parse(readFileSync(new URL('../../frontend/public/city/transport.json', import.meta.url), 'utf8')) as Transport;
const lines = linesOf(metro, CHANGES);
const stop = (name: string) => lines.flatMap(l => l.stops).find(s => s.name === name)!;
/** One platform between the tracks, or the tracks between two platforms. */
const hall = (side = false): Hall => ({
  tracks: [1, -1].map(way => ({ at: new Vector3(0, -1.1, way * (side ? 2 : 7.5)), way })),
  ground: (x, z) => (Math.abs(x) < 49.6 && (side ? Math.abs(z) > 3.9 && Math.abs(z) < 9 : Math.abs(z) < 5.6) ? 0 : null),
  leaves: x => Math.abs(x) > 60, start: { x: -44, z: side ? 6.6 : 1.7 }, top: null,
});
const DT = 1 / 20;
/** A trip whose halls come at once; every second one has its platforms at the sides. */
const start = (from: string, late = 0) => {
  const waiting: (() => void)[] = [];
  let count = 0;
  const trip: Trip = new Trip(stop(from), hall(), false, s => {
    const come = () => trip.bring(s, hall(++count % 2 === 1));
    if (late) waiting.push(come); else come();
  }, () => {});
  return { trip, waiting };
};
const wait = (trip: Trip, until: () => boolean, most = 400) => {
  let t = 0;
  for (; !until() && t < most; t += DT) trip.step(DT);
  assert.ok(until(), `waited ${most} s at ${trip.stop.name}`);
  return t;
};
const board = (trip: Trip, track: number) => {
  wait(trip, () => trip.view().boards.includes(track));
  assert.ok(trip.through(track));
};
/** Where in the train somebody is. */
const place = (trip: Trip) => { const t = trip.train(trip.track!); return [trip.at.x - t.x!, trip.at.z - t.z]; };

test('every line is ridden from end to end, both ways, and nobody is shaken out of their place', () => {
  for (const line of lines) for (const way of [1, -1]) {
    const stops: Stop[] = way > 0 ? line.stops : [...line.stops].reverse();
    const { trip } = start(stops[0].name);
    board(trip, way > 0 ? 0 : 1);
    const [u, w] = place(trip), seen = [trip.stop.name];
    let [time, last] = [0, trip.train(trip.track!).x!], hallNow = trip.hall;
    while (trip.stop !== stops.at(-1) || trip.run) {
      trip.step(DT);
      time += DT;
      const now = trip.train(trip.track!).x!;
      if (trip.hall === hallNow) assert.ok((now - last) * way > -1e-6 && Math.abs(now - last) < TOP * DT + 0.01, `${trip.stop.name}: jumps by ${now - last} m`);
      [last, hallNow] = [now, trip.hall];
      const [a, b] = place(trip);
      assert.ok(Math.abs(a - u) < 1e-6 && Math.abs(b - w) < 1e-6, `${trip.stop.name}: shaken`);
      if (seen.at(-1) !== trip.stop.name) seen.push(trip.stop.name);
      assert.ok(time < 4000);
    }
    assert.deepEqual(seen, stops.map(s => s.name), line.name);
    const runs = stops.slice(1).reduce((sum, s, i) => sum + lasts(Math.abs(s.s - stops[i].s)), 0);
    assert.ok(Math.abs(time - runs - (stops.length - 1) * STOP) < STOP + 2, `${line.name}: ${time} s`);
    // The last train waits, and lets everybody out.
    for (let t = 0; t < 60; t += DT) trip.step(DT);
    assert.ok(trip.view().ride?.open && trip.view().said?.what === 'last' && !trip.view().ride?.next);
    assert.ok(trip.through() && trip.track === null && trip.hall.ground(trip.at.x, trip.at.z, 0) === 0);
    assert.equal(trip.view().said, null);
  }
});

test('one walks in by an open door and not through a shut one, and whoever stands in the doorway is taken along', () => {
  const { trip } = start('Пушкин');
  wait(trip, () => trip.view().boards.includes(0));
  assert.ok(trip.through(0) && trip.through());
  const door = trip.at.x;
  const north = (metres: number) => { for (let d = 0; d < metres; d += 0.1) trip.step(DT, 0, 0.1); };
  north(1);
  assert.ok(trip.track === null && trip.at.z > 5.6 && trip.at.z < 6.5, `in the doorway, ${trip.at.z}`);
  wait(trip, () => trip.track === 0, 30);
  assert.equal(trip.at.x, door);
  wait(trip, () => !!trip.run);
  north(0.5);
  trip.step(DT, 0, -3);
  assert.ok(trip.track === 0 && Math.abs(place(trip)[1]) < 1.3, 'the doors are shut on the way');

  const other = start('Пушкин').trip;
  Object.assign(other.at, { x: door, z: 5.4 });
  for (let i = 0; i < 20; i++) other.step(DT, 0, 0.1);
  assert.ok(other.track === null && other.at.z < 5.7, 'nobody falls onto the rails');
});

test('what has to be waited for can be skipped, and nothing is left out by it', () => {
  const { trip } = start('Космонавтов');
  trip.skip();
  const waits = trip.view().waits as number[];
  assert.ok(Math.min(...waits) <= 8);
  board(trip, waits.indexOf(Math.min(...waits)));
  const to = trip.view().ride!.next!;
  trip.skip();
  const said = new Set<string>();
  const went = wait(trip, () => { if (trip.view().said) said.add(`${trip.view().said!.what} ${trip.view().said!.stop.name}`); return !!trip.run && trip.run.time > 3; });
  assert.ok(went < 12);
  trip.skip();
  assert.equal(trip.stop, to);
  assert.ok(wait(trip, () => { if (trip.view().said) said.add(`${trip.view().said!.what} ${trip.view().said!.stop.name}`); return trip.view().ride!.open; }) < 15);
  assert.deepEqual([...said], [`closing ${to.name}`, `arrives ${to.name}`]);
});

test('a hall that is late stops the train in the tunnel, and then it goes on', () => {
  const { trip, waiting } = start('Чорсу', 1);
  board(trip, 0);
  wait(trip, () => !!trip.run);
  for (let t = 0; t < 120; t += DT) trip.step(DT);
  assert.ok(trip.stop.name === 'Чорсу' && trip.way!.s < trip.run!.length);
  waiting.forEach(come => come());
  wait(trip, () => trip.view().ride!.open && trip.stop.name !== 'Чорсу');
});

test('a bench right ahead is walked round, a wall is not', () => {
  const { trip } = start('Узбекистан'), open = trip.hall.ground;
  // Two metres long and one wide, in the middle of the way.
  trip.hall.ground = (x, z, y) => (Math.abs(x + 20) < 1 && Math.abs(z) < 0.55 ? null : open(x, z, y));
  Object.assign(trip.at, { x: -30, z: 0.1 });
  for (let t = 0; t < 12; t += DT) trip.step(DT, 2.8 * DT, 0);
  assert.ok(trip.at.x > 0 && Math.abs(trip.at.z) < 1.2, `${trip.at.x}, ${trip.at.z}`);
  trip.hall.ground = (x, z, y) => (x > 10 ? null : open(x, z, y));
  const { z } = trip.at;
  for (let t = 0; t < 12; t += DT) trip.step(DT, 2.8 * DT, 0);
  assert.ok(trip.at.x <= 10 && trip.at.z === z);
});
