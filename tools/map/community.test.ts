import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fromFile } from '../../engine/ground/landmark.ts';
import { modelProblems, problems, triangles } from './community.ts';
import { open } from '../../engine/city.ts';
import { tashkent } from '../../frontend/tashkent/index.ts';

open(tashkent);

const root = new URL('../../frontend/tashkent/community/', import.meta.url);
const read = (folder: string) => JSON.parse(readFileSync(new URL(`${folder}/place.json`, root), 'utf8'));

for (const folder of readdirSync(root, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name)) {
  test(`frontend/tashkent/community/${folder}`, () => {
    const model = new URL(`${folder}/model.glb`, root);
    const found = problems(read(folder));
    if (!folder.startsWith('_')) {
      if (!/^[a-z0-9-]+$/.test(folder)) found.push('папка: латиница, цифры и дефис');
      found.push(...(existsSync(model) ? modelProblems(model.pathname) : ['нет файла model.glb']));
    }
    assert.deepEqual(found, []);
  });
}

test('mistakes in a place are named', () => {
  const good = read('_example');
  assert.deepEqual(problems({ ...good, lat: 55.75 }), ['lat, lon: место должно быть в Ташкенте']);
  assert.equal(problems({ ...good, license: 'CC BY-NC 4.0', sources: [] }).length, 2);
  assert.ok(problems({}).length >= 9);
  assert.throws(() => triangles(Buffer.from('not a model at all')), /GLB/);
});

test('a front that looks south faces +z, one that looks east +x', () => {
  const face = (facing: number) => fromFile({ ...read('_example'), facing }, '').face.map(v => Math.round(v) + 0);
  assert.deepEqual(face(180), [0, 1]);
  assert.deepEqual(face(90), [1, 0]);
});
