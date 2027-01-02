import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { test } from 'node:test';
import { type District, districtOf } from '../../engine/ground/where.ts';
import { DISTRICT_IDS } from '../../frontend/tashkent/districts.ts';
import { inside, joinRings, project, type Pt } from './geo.ts';

const file = new URL('../../frontend/public/city/districts.json', import.meta.url);
const districts: District[] = JSON.parse(readFileSync(file, 'utf8'));

test('all twelve districts in a small file', () => {
  assert.deepEqual(districts.map(d => d.id).sort(), Object.values(DISTRICT_IDS).sort());
  assert.ok(statSync(file).size <= 60 * 1024);
});

// Where each place is comes from OpenStreetMap objects, its district from a source that knows nothing of the outlines.
test('known places fall into their districts', () => {
  const places: [lat: number, lon: number, district: string, what: string][] = [
    [41.3457, 69.2848, 'yunusobod', 'TV tower'], // https://top.uz/rayon/yunusabad/tashkent?PAGEN_1=3
    [41.3373, 69.2401, 'olmazor', 'Hazrati Imam'], // https://en.wikipedia.org/wiki/Hazrati_Imam_Complex
    [41.3155, 69.2603, 'shayxontohur', 'Pakhtakor stadium'], // https://en.wikipedia.org/wiki/Pakhtakor_Central_Stadium
    [41.308, 69.2519, 'chilonzor', 'Humo Arena'], // https://en.wikipedia.org/wiki/Humo_Arena
    [41.301, 69.2596, 'yakkasaroy', 'museum of applied arts'], // https://top.uz/company/muzey-prikladnogo-iskusstva
    [41.2912, 69.2869, 'mirobod', 'northern railway station'], // https://www.goldenpages.uz/company/?Id=1550
    [41.3182, 69.2943, 'mirzo-ulugbek', 'Hamid Olimjon square'], // https://www.goldenpages.uz/street/?Id=5033
    [41.2853, 69.189, 'uchtepa', 'Farhod bazaar'], // https://www.goldenpages.uz/company/?Id=70515 (a shop beside it)
    // A district's own administration stands inside it: no other source needed.
    [41.2204, 69.2251, 'sergeli', 'Sergeli hokimiyat'],
    [41.2341, 69.3378, 'bektemir', 'Bektemir hokimiyat'],
    [41.2867, 69.3041, 'yashnobod', 'Yashnobod hokimiyat'],
    [41.2029, 69.2181, 'yangihayot', 'Yangi Hayot hokimiyat'],
  ];
  for (const [lat, lon, id, what] of places) assert.equal(districtOf(districts, ...project(lon, lat))?.id, id, what);
  assert.equal(districtOf(districts, 30_000, 30_000), null);
});

test('neighbours neither overlap nor leave holes', () => {
  const edges = new Map<string, { ends: Pt[]; times: number }>();
  for (const ring of districts.flatMap(d => d.p)) ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length];
    const key = [String(a), String(b)].sort().join(';');
    const edge = edges.get(key) ?? { ends: [a, b], times: 0 };
    edge.times++;
    edges.set(key, edge);
  });
  assert.ok([...edges.values()].every(e => e.times <= 2));
  // What only one district has is the edge of the city: itself and an exclave of Mirzo-Ulugbek. A hole or a slit
  // between neighbours would be a ring inside another.
  const rim = joinRings([...edges.values()].filter(e => e.times === 1).map(e => e.ends));
  assert.equal(rim.length, 2);
  assert.ok(rim.every(a => rim.every(b => a === b || !inside(a[0], b))));
  for (let x = -20_000; x < 20_000; x += 100) for (let z = -20_000; z < 20_000; z += 100) {
    assert.ok(districts.filter(d => districtOf([d], x, z)).length < 2, `two districts at ${x}, ${z}`);
  }
});
