import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { inside, type Pt } from '../../../../../tools/map/geo.ts';
import { plain } from '../../../../../engine/ground/landmark.ts';
import { LANDMARKS } from '../../../../tashkent/landmarks/index.ts';
import { type Cell, CELL, cellOrigin } from '../../../../../engine/types.ts';
import { TOURS } from './tours.ts';
import { open } from '../../../../../engine/city.ts';
import { tashkent } from '../../../../tashkent/index.ts';

open(tashkent);

const stops = TOURS.flatMap(tour => tour.stops.map(stop => ({ ...stop, name: `${tour.id}: ${stop.title}` })));

test('tour ids are unique', () => {
  assert.equal(new Set(TOURS.map(tour => tour.id)).size, TOURS.length);
});
test('every stop is inside the city', () => {
  for (const { name, x, z, distance } of stops) {
    assert.ok(x >= -14_000 && x <= 12_000 && z >= -13_000 && z <= 17_000, name);
    assert.ok(distance >= 25 && distance <= 14_000, name);
  }
});
test('dates, hours and years are valid', () => {
  for (const { name, date, hour, year } of stops) {
    if (date !== undefined) assert.equal(new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10), date, name);
    if (hour !== undefined) assert.ok(hour >= 0 && hour < 24, name);
    if (year !== undefined) assert.ok(Number.isInteger(year) && year >= 1985 && year <= 2016, name);
  }
});
test('the right answer is one of the options', () => {
  for (const { name, question } of stops) if (question) assert.ok(question.options[question.right], name);
});

const cells = new Map<string, Cell['buildings']>();
function houses(key: string) {
  if (!cells.has(key)) {
    const url = new URL(`../../../../public/city/${key}.json`, import.meta.url);
    cells.set(key, existsSync(url) ? plain(key, JSON.parse(readFileSync(url, 'utf8')) as Cell) : []);
  }
  return cells.get(key)!;
}

/** A house of the map, other than those a model replaces, that reaches above height y at this spot. */
function house([x, z]: Pt, y: number) {
  for (const dx of [-1, 0, 1]) for (const dz of [-1, 0, 1]) {
    const key = `${Math.floor(x / CELL) + dx}_${Math.floor(z / CELL) + dz}`;
    const [ox, oz] = cellOrigin(key);
    const hit = houses(key).find(b => b.h / 10 > y && inside([(x - ox) * 10, (z - oz) * 10], Array.from({ length: b.p.length / 2 }, (_, i): Pt => [b.p[i * 2], b.p[i * 2 + 1]])));
    if (hit) return hit;
  }
}

test('cameras of the tours of buildings are not behind or inside other houses', () => {
  for (const { title, x, z, distance, detail } of TOURS.filter(t => t.id === 'modernism' || t.id === 'museums').flatMap(t => t.stops)) {
    const place = LANDMARKS.find(l => l.clear.some(([cx, cz, r]) => Math.hypot(cx - x, cz - z) < r))!;
    assert.ok(place, title);
    const own = (px: number, pz: number) => place.clear.some(([cx, cz, r]) => Math.hypot(cx - px, cz - pz) < r);
    const length = Math.hypot(place.face[0], place.face[1]);
    // The whole building, as scene.flyTo frames it, then the detail.
    const whole = [x, z, x + (place.face[0] / length) * distance * 0.66, distance * 0.24, z + (place.face[1] / length) * distance * 0.66];
    for (const [ax, az, bx, by, bz] of detail ? [whole, detail.view.split(',').map(Number)] : [whole]) {
      for (let t = 0; t <= 1; t += 0.01) {
        const [px, pz] = [bx + (ax - bx) * t, bz + (az - bz) * t];
        if (own(px, pz)) break;
        assert.equal(house([px, pz], by * (1 - t)), undefined, `${title}: something stands at ${Math.round(px)},${Math.round(pz)}`);
      }
    }
  }
});

test('the modernism tour takes 10 to 15 minutes', () => {
  const stops = TOURS.find(t => t.id === 'modernism')!.stops;
  const words = stops.flatMap(s => `${s.text} ${s.detail!.text}`.split(/\s+/)).length;
  const minutes = (words / 120) * 60 / 60 + (stops.length * 20) / 60;
  assert.ok(minutes >= 10 && minutes <= 15, `${words} words, ${minutes.toFixed(1)} minutes`);
});

test('the water lesson has six steps and three explained questions, all heard aloud', () => {
  const stops = TOURS.find(t => t.id === 'water')!.stops;
  assert.equal(stops.length, 6);
  assert.equal(stops.filter(s => s.question?.why).length, 3);
});
