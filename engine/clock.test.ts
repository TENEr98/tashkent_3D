// The city has one clock: cityNow() gives its date and hour, the scene counts it on and stops it. Nothing else asks what time it is.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const ASKS = /\bnew Date\(\s*\)|\bDate\.now\(|\bperformance\.now\(|\.get(UTC)?Hours\(/;
/** Lines that may ask, and why. */
const ALLOWED: [file: string, line: RegExp, why: string][] = [
  ['engine/sky/sun.ts', /Date\.now|getUTCHours/, 'cityNow(): where the date and the hour of the city come from'],
  ['engine/scene.ts', /halted|lost|private ticks/, 'ticks() and halt(): the clock of the city itself'],
  ['engine/scene.ts', /until|failedUntil/, 'how long a frame may work, and when to ask for a file again'],
  ['engine/scene.ts', /start: |since|followNearest|this\.follow\(|this\.rest\(|this\.render\(/, 'flights of the camera and of the guest, which a pause does not stop'],
  ['engine/scene.ts', /touched/, 'when somebody last touched the page: one left alone is drawn less often, see rest.ts'],
  ['engine/ground/surroundings.ts', /until/, 'how long a frame may work'],
  ['engine/people/walkers.ts', /until/, 'how long a frame may work'],
  ['engine/ground/trees.ts', /until/, 'how long the page may work before it breathes'],
  ['engine/patience.ts', /now|asked/, 'how often a card may be asked whether its shaders are ready'],
  ['frontend/src/widgets/station/ui/Station.tsx', /last|came/, 'steps of the frames inside a station, and how long its name may stay on the screen'],
  ['frontend/src/widgets/where/ui/Where.tsx', /where\.at/, 'how long the visitor has been in a place'],
  ['frontend/src/features/sites/ui/Sites.tsx', /Date\.now/, 'terms and news of the register go by the calendar of the reader'],
  ['frontend/src/features/trouble/ui/Trouble.tsx', /report\(/, 'when a failure happened'],
  ['frontend/src/app/sw.ts', /used/, 'which saved file was asked for longest ago'],
];

const root = new URL('../', import.meta.url);
const files = ['engine', 'frontend/tashkent', 'frontend/src'].flatMap(folder => readdirSync(new URL(folder, root), { recursive: true, encoding: 'utf8' }).map(f => `${folder}/${f}`)).filter(f => /\.tsx?$/.test(f) && !f.endsWith('.test.ts'));

test('nothing but the clock of the city asks what time it is', () => {
  const found = files.flatMap(file =>
    readFileSync(new URL(file, root), 'utf8').split('\n').flatMap((line, i) => (ASKS.test(line) && !ALLOWED.some(([f, l]) => f === file && l.test(line)) ? [`${file}:${i + 1}: ${line.trim()}`] : [])));
  assert.deepEqual(found, []);
});

test('the weather is asked for in one place', () => {
  assert.deepEqual(files.filter(f => readFileSync(new URL(f, root), 'utf8').includes('open-meteo.com/v1')), ['engine/sky/weather.ts']);
});
