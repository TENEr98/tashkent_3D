import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as THREE from 'three';
import type { CityScene } from './scene.ts';
import { Stage } from './stage.ts';

/** Writes down what it is told to do; `passes` is what it answers to settle(), one after another. */
function scene(passes: boolean[] = []) {
  const done: string[] = [];
  const lived: [dt: number, now: number][] = [];
  const views: unknown[][] = [];
  const fake = {
    done, lived, views,
    freeze: () => done.push('freeze'), settle: () => (done.push('settle'), passes.shift() ?? true), restart: (now: number) => done.push(`restart ${now}`), draw: () => done.push('draw'),
    live: (dt: number, now: number) => lived.push([dt, now]), look: (...view: unknown[]) => views.push(view), setMoment: (date: string, hour: number) => done.push(`${date} ${hour}`), showYear: (year: number | null) => done.push(`year ${year}`),
  };
  return { fake, stage: new Stage(fake as unknown as CityScene) };
}
const noon = { date: '2026-06-15', hour: 12, weather: null };

test('a second of life is thirty steps, nothing is drawn meanwhile, and a picture is one frame', () => {
  const { fake, stage } = scene();
  stage.moment(noon);
  stage.step(1);
  assert.equal(fake.lived.length, 30);
  assert.ok(Math.abs(fake.lived.at(-1)![1] - 1000) < 1e-6 && Math.abs(stage.now - 1000) < 1e-6);
  assert.deepEqual(fake.done, ['freeze', '2026-06-15 12', 'restart 0']);
  stage.draw();
  assert.equal(fake.done.at(-1), 'draw');
});

test('life goes on from step to step and begins anew with the next moment', () => {
  const { fake, stage } = scene();
  stage.moment(noon);
  stage.step(0.5);
  stage.step(0.5);
  stage.moment(noon);
  assert.equal(stage.now, 0);
  stage.step(0);
  assert.equal(fake.done.filter(d => d === 'restart 0').length, 2, 'also when it is not to live at all: then the streets are empty');
  assert.equal(fake.lived.length, 30);
});

test('a year of the past is shown until another order does not ask for it', () => {
  const { fake, stage } = scene();
  for (const year of [undefined, 1985, 1985, undefined]) stage.moment({ ...noon, year });
  assert.deepEqual(fake.done.filter(d => d.startsWith('year')), ['year 1985', 'year null']);
});

test('ready means that nothing is on its way and two looks in a row found nothing new', async () => {
  const { fake, stage } = scene([false, true, false, true, true]);
  THREE.DefaultLoadingManager.itemStart('a model');
  let ready = false;
  const waits = stage.ready().then(() => { ready = true; });
  await new Promise(done => setTimeout(done, 30));
  assert.deepEqual([ready, fake.done], [false, ['freeze']], 'it does not even look while something is loading');
  THREE.DefaultLoadingManager.itemEnd('a model');
  await waits;
  assert.equal(fake.done.filter(d => d === 'settle').length, 5);
});

test('a lens of 29 mm sees as much as a visitor does', () => {
  const { fake, stage } = scene();
  const [from, to] = [{ x: 0, y: 2, z: 0 }, { x: 10, y: 2, z: 0 }];
  for (const lens of [28.97, 50, 200, undefined]) stage.camera({ from, to, lens });
  assert.deepEqual(fake.views.map(v => v[2] && Math.round(v[2] as number)), [45, 27, 7, undefined]);
});

test('the way is clear when nothing stands in it', () => {
  const { fake, stage } = scene();
  Object.assign(fake, { between: (from: { x: number }, _: unknown, but?: string) => (from.x && !but ? 'tree' : null) });
  const [here, there] = [{ x: 0, y: 2, z: 0 }, { x: 10, y: 2, z: 0 }];
  assert.deepEqual([stage.clear(here, there), stage.clear(there, here), stage.between(there, here), stage.between(there, here, 'Hotel')], [true, false, 'tree', null]);
});

test('whoever lives in the streets asks for luck and for the time only where the stage gives them', () => {
  // Otherwise the same order would give another picture every time. Math.random is a default for visitors, never called by name.
  const files = globSync('engine/{actors,people/*,traffic/*}.ts').filter(f => !/\.test\.ts$/.test(f));
  assert.ok(files.length > 15);
  for (const file of files) assert.doesNotMatch(readFileSync(file, 'utf8').replace('near[Math.floor(Math.random() * near.length)]', ''), /Math\.random\(|Date\.now\(/, file);
});
