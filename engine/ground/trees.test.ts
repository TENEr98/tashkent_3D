import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import test from 'node:test';
import { tashkent } from '../../tashkent/index.ts';
import { open } from '../city.ts';
import { KINDS, TREES } from './planting.ts';
import { season } from './treeLooks.ts';
import { treeGeometry, unpack } from './treeModels.ts';

open(tashkent);
const file = (name: string) => new URL(`../../public/models/trees-${name}`, import.meta.url);

test('the models are as tall as planting says, light enough, and stand on the ground', () => {
  for (const [name, most] of [['near', 12_000], ['far', 3000]] as const) {
    const data = readFileSync(file(`${name}.bin`));
    const models = unpack(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength));
    assert.equal(models.length, KINDS.length * 3);
    models.forEach((model, i) => {
      const { height, radius } = TREES[KINDS[Math.floor(i / 3)]];
      assert.equal(KINDS[model.kind], KINDS[Math.floor(i / 3)]);
      const g = treeGeometry(model, name === 'far');
      g.computeBoundingBox();
      const { min, max } = g.boundingBox!;
      const label = `${name} ${KINDS[model.kind]} ${i % 3}`;
      assert.ok(Math.abs(max.y / height[i % 3] - 1) < 0.12, `${label}: ${max.y.toFixed(1)} m tall`);
      assert.ok(Math.max(max.x, -min.x, max.z, -min.z) < radius[i % 3] * 1.45 + 0.5, `${label}: too wide`);
      assert.ok(min.y > (name === 'far' ? -0.6 : -0.45) && min.y < 0.05, `${label}: foot at ${min.y.toFixed(2)}`);
      assert.ok(g.index!.count / 3 <= most, `${label}: ${g.index!.count / 3} triangles`);
    });
  }
  const weight = ['near.bin', 'near.webp', 'far.bin', 'far.webp'].reduce((sum, f) => sum + statSync(file(f)).size, 0);
  assert.ok(weight < 4 * 1024 * 1024, `${weight} bytes`);
});

test('leaves follow the seasons', () => {
  const on = (date: string) => Object.fromEntries(season(date).map((v, i) => [KINDS[i], { leaves: v.x, turned: v.y, blossom: v.w }]));
  const [winter, march, summer, autumn] = ['2026-12-31', '2026-03-27', '2026-07-01', '2026-11-05'].map(on);
  for (const kind of KINDS) {
    assert.equal(winter[kind].leaves > 0.9, kind === 'spruce', `${kind} in winter`);
    assert.equal(summer[kind].leaves, 1);
    assert.equal(summer[kind].turned, 0);
    if (kind !== 'spruce') assert.ok(autumn[kind].turned > 0.5 && autumn[kind].leaves > 0.2, `${kind} in autumn`);
  }
  assert.ok(march.apricot.blossom > 0.9 && march.apricot.leaves < 0.1);
  assert.equal(summer.apricot.blossom, 0);
});
