import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { type Cell, cellOrigin, Kind } from '../../../engine/types.ts';
import { type At, near, RAMADAN, occasionOf, type Scene, type Wedding, weddingsOn } from './weddings.ts';

const city = new URL('../../public/city/', import.meta.url);
const json = <T>(name: string) => JSON.parse(readFileSync(new URL(name, city), 'utf8')) as T;
const middle = (p: number[], ox = 0, oz = 0): At => {
  const sum = [0, 0];
  p.forEach((v, i) => (sum[i % 2] += v / 10 / (p.length / 2)));
  return { x: ox + sum[0], z: oz + sum[1] };
};
/** Every fortieth private house of the city, with the mahalla nearest to it. */
const quarters = json<[string, string, number, number][]>('quarters.json');
const homes: At[] = readdirSync(city).filter(f => /^-?\d+_-?\d+\.json$/.test(f)).flatMap(f =>
  json<Cell>(f).buildings.filter(b => b.k === Kind.house).filter((_, i) => i % 40 === 0).map(b => {
    const at = middle(b.p, ...cellOrigin(f.slice(0, -5)));
    const [name] = quarters.reduce((a, b) => (Math.hypot(a[2] - at.x, a[3] - at.z) < Math.hypot(b[2] - at.x, b[3] - at.z) ? a : b));
    return { ...at, name };
  }));
// Wedding halls from OpenStreetMap (middles of the outlines), metres from Amir Temur Square.
const halls: At[] = [
  [237, 396], [-1584, 3567], [-4615, -1864], [-4586, -964], [-5900, -3371], [-6755, -1803], [-7086, 2164], [-4192, 3294], [5991, 4150], [6236, 5122],
  [3271, 5954], [-5308, 665], [6225, 1712], [-133, -5496], [2100, -8039], [7261, -3944], [-1343, -1512], [-4156, -3699], [7502, -4873], [7598, -2659],
].map(([x, z]) => ({ x, z }));
const sights = json<{ parks: { k: string; p: number[][] }[] }>('parks.json').parks.filter(p => p.k === 'park').map(p => middle(p.p[0]));

const gap = (a: At, b: At) => Math.hypot(a.x - b.x, a.z - b.z);
const days: [string, Wedding[]][] = [];
for (let t = Date.UTC(2025, 0, 1); t < Date.UTC(2031, 0, 1); t += 864e5) {
  const date = new Date(t).toISOString().slice(0, 10);
  days.push([date, weddingsOn(date, homes, halls, sights, ['2026-07-18'])]);
}
const lunar = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { month: 'numeric', timeZone: 'UTC' });
const weekday = (date: string) => new Date(date).getUTCDay();

test('only Friday to Sunday, never in Ramadan or mourning, and as many as the day asks', () => {
  for (const [date, list] of days) {
    // The calculated calendar may be a day off the announced one: two days inside the month are Ramadan by any count.
    const fast = [-2, 0, 2].every(d => lunar.format(Date.parse(date) + d * 864e5) === '9');
    const off = ![5, 6, 0].includes(weekday(date)) || date === '2026-07-18' || fast;
    if (off) assert.equal(list.length, 0, date);
    else if (!RAMADAN.some(([from, to]) => date >= from && date <= to)) {
      const [least, most] = weekday(date) === 5 ? [6, 10] : [12, 20];
      assert.ok(list.length >= least && list.length <= most, `${date}: ${list.length}`);
    }
  }
  for (const date of ['2025-03-01', '2026-02-20', '2027-03-07', '2030-12-27']) assert.equal(days.find(d => d[0] === date)?.[1].length ?? weddingsOn(date, homes, halls, sights).length, 0, date);
  assert.ok(weddingsOn('2026-07-18', homes, halls, sights).length >= 16);
  assert.ok(weddingsOn('2026-03-20', homes, halls, sights).length >= 6);
});

test('the same day every time', () => {
  assert.deepEqual(weddingsOn('2026-09-12', homes, halls, sights), weddingsOn('2026-09-12', homes, halls, sights));
});

test('hours, guests, cars, places and the time for the road', () => {
  for (const [, list] of days) {
    assert.equal(new Set(list.map(w => w.hall)).size, list.length, 'one wedding for a hall');
    for (const w of list) {
      assert.ok(w.cars >= 5 && w.cars <= 8);
      assert.ok(gap(w.bride, w.groom) >= 1500 && gap(w.bride, w.groom) <= 9000);
      assert.notEqual(w.bride.name, w.groom.name);
      assert.ok(gap(w.hall, w.groom) <= 8000);
      assert.deepEqual(w.scenes.map(s => s.kind), ['osh', 'fetch', 'walk', 'party', 'home']);
      assert.equal(w.route.length, w.scenes.length);
      for (const [i, s] of w.scenes.entries()) {
        assert.ok(s.from >= 6 && s.to <= 23 && s.from < s.to);
        assert.ok(s.guests <= (s.kind === 'osh' ? 250 : 200));
        const next = w.scenes[i + 1];
        if (!next) continue;
        assert.ok((next.from - s.to) * 25_000 >= gap(s, next) - 1e-6, `${w.id} ${s.kind}`);
        assert.ok(w.route[i].leave >= s.to - 1e-9 && (next.from - w.route[i].leave) * 25_000 >= gap(s, next) - 1e-6);
      }
    }
  }
});

test('no circle of 2 km holds more than three weddings at once', () => {
  // Another way than the code takes: centres on a 100 m grid, over a month of weekends.
  for (const [date, list] of days.filter(([d]) => d.startsWith('2026-09'))) {
    const scenes = list.flatMap(w => w.scenes);
    for (const { from: t } of scenes) {
      const now = scenes.filter(s => s.from <= t && t < s.to);
      for (const s of now) for (let x = s.x - 2000; x <= s.x + 2000; x += 100) for (let z = s.z - 2000; z <= s.z + 2000; z += 100) {
        assert.ok(now.filter(o => gap(o, { x, z }) <= 2000).length <= 3, `${date} at ${t}`);
      }
    }
  }
});

test('what is near now, and the occasion for the guests', () => {
  const list = weddingsOn('2026-09-12', homes, halls, sights);
  const [w] = list;
  const party = w.scenes.find(s => s.kind === 'party') as Scene;
  assert.ok(near(list, party.x, party.z, party.from, 10).some(n => n.wedding === w && n.scene === party));
  assert.ok(!near(list, party.x, party.z, party.to, 10).some(n => n.scene === party));
  const { x, z, from, to, guests, words, who, stand, walk } = occasionOf(party);
  assert.deepEqual([x, z, from, to, guests, words], [party.x, party.z, party.from, party.to, party.guests, ['на свадьбу', 'на свадьбе', 'со свадьбы']]);
  assert.ok(who.length && stand && walk);
});
