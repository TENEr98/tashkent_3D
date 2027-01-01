import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';
import { StationKit } from '../../engine/metro/kit.ts';
import { lit, shine } from '../../engine/metro/light.ts';
import { readStation } from '../../engine/metro/model.ts';
import { DESIGNS } from '../stations.ts';

const light = (name: string) => new URL(`../../public/models/metro/stations/${name}.light`, import.meta.url);
const built = Object.entries(DESIGNS).flatMap(([name, { build, model }]) => (build ? [{ name, build, model: model! }] : []));

for (const { name, build, model } of built) test(`${name}: every way out leads to both trains, nothing is too heavy, its light belongs to it`, async () => {
  const kit = new StationKit(), scene = kit.done((await build()).default(kit));
  assert.deepEqual(readStation(scene).faults, []);
  assert.ok(existsSync(light(model)), `сначала: node tools/queue.mjs -- node tools/metro/light.ts ${model}`);
  const file = gunzipSync(readFileSync(light(model)));
  assert.equal(shine(scene, new Uint8Array(file).buffer), null, `посчитай свет заново: node tools/queue.mjs -- node tools/metro/light.ts ${model}`);
  // Pictures are asked for by a name: a slip of the pen would leave a grey wall.
  const book = new URL(`./${model}-art.ts`, import.meta.url), pages = existsSync(book) ? Object.keys(await import(book.href) as object) : [];
  for (const { material } of lit(scene)) for (const make of Object.values(material.skin.pictures ?? {})) assert.ok(!make.page || pages.includes(make.page), `${model}-art.ts: нет ${make.page}`);
});

test('no light lies about without its station', () => {
  const known = new Set(built.map(b => b.model));
  assert.deepEqual(readdirSync(new URL('../../public/models/metro/stations/', import.meta.url)).filter(f => f.endsWith('.light') && !known.has(f.slice(0, -6))), []);
});
