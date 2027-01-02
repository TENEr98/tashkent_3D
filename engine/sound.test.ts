import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { test } from 'node:test';
import { type Hearing, mix, toLine } from './sound.ts';

const quiet: Hearing = { height: 2, hour: 14, month: 7, rain: 0, wind: 6, cars: 0, carSpeed: 0, people: 0, trees: 0, water: null, teahouse: null, music: null };
const at = (h: Partial<Hearing>) => mix({ ...quiet, ...h });

test('each of twelve places sounds as it should', () => {
  const morning = at({ hour: 7, trees: 30 });
  const avenue = at({ cars: 25, carSpeed: 14 });
  const park = at({ trees: 60 });
  const summerNight = at({ hour: 23, trees: 20 });
  const winterNight = at({ hour: 23, month: 1 });
  const rain = at({ hour: 23, rain: 3 });
  const fountain = at({ water: 5 });
  const square = at({ people: 30 });
  const winterDay = at({ month: 1, trees: 20 });
  const tea = at({ teahouse: 8 });
  const roof = at({ height: 200, cars: 25, carSpeed: 14 });
  const flight = at({ height: 600, hour: 7, rain: 3, cars: 25, carSpeed: 14, people: 30, trees: 60, water: 0, teahouse: 0 });

  assert.ok(morning.layers.birds > 0.7 && morning.shots.myna > 0, 'birds in the morning');
  assert.ok(avenue.layers.traffic > 0.9 && avenue.shots.pass > 0 && avenue.shots.horn > 0, 'cars by the avenue');
  assert.ok(park.layers.traffic === 0 && park.shots.pass === 0 && park.layers.birds > 0, 'no cars in the park');
  assert.ok(summerNight.layers.crickets > 0.5 && summerNight.layers.birds === 0, 'crickets on a summer night');
  assert.ok(winterNight.layers.crickets === 0, 'none in winter');
  assert.ok(rain.layers.rain > 0.5 && rain.layers.crickets === 0, 'rain when it rains');
  assert.ok(fountain.layers.water > 0.8 && morning.layers.water === 0, 'water by the fountain only');
  assert.ok(square.layers.crowd === 1 && square.shots.steps > 0, 'people around');
  assert.ok(winterDay.shots.crow > 0 && park.shots.crow === 0, 'rooks in winter');
  assert.ok(tea.shots.cup > 0 && park.shots.cup === 0, 'cups by the teahouse');
  assert.ok(at({ music: 2 }).layers.music > 0.7 && at({ music: 15 }).layers.music < 0.1 && avenue.layers.music === 0, 'music beside the car that plays it');
  assert.ok(roof.layers.traffic > 0 && roof.layers.traffic < avenue.layers.traffic && roof.shots.steps === 0, 'fading with height');
  assert.ok(flight.layers.wind > 0.4, 'wind up high');
  assert.deepEqual(Object.entries(flight.layers).filter(([, v]) => v).map(([k]) => k), ['wind']);
  assert.ok(Object.values(flight.shots).every(v => v === 0), 'and nothing else');
});

test('distance to a shore', () => {
  const pond = [0, 0, 100, 0, 100, 100, 0, 100];
  assert.equal(toLine(pond, 50, 50, true), 0);
  assert.equal(toLine(pond, -30, 50, true), 30); // the side that closes the ring
  assert.equal(toLine([0, 0, 100, 0], 150, 0), 50);
});

test('every recording is credited and all together they are light', () => {
  const folder = new URL('../frontend/public/sounds/', import.meta.url);
  const files = readdirSync(folder);
  const credits = readFileSync(new URL('../credits.html', folder), 'utf8');
  for (const f of files) assert.ok(credits.includes(f), `${f} has no author in credits.html`);
  const total = files.reduce((sum, f) => sum + statSync(new URL(f, folder)).size, 0);
  assert.ok(total < 2.5 * 1024 * 1024, `${total} bytes`);
});
