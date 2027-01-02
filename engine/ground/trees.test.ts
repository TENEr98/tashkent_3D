import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import test from 'node:test';
import * as THREE from 'three';
import { tashkent } from '../../frontend/tashkent/index.ts';
import { open } from '../city.ts';
import { isLoading, loadModels } from '../models/assets.ts';
import { lookFrom, mayBeSeen } from '../models/many.ts';
import { KINDS, TREES } from './planting.ts';
import { fallen, grass, season } from './treeLooks.ts';
import { treeGeometry, unpack } from './treeModels.ts';
import { Trees } from './trees.ts';

open(tashkent);
const file = (name: string) => new URL(`../../frontend/public/models/trees/trees-${name}`, import.meta.url);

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
  assert.ok(weight < 3 * 1024 * 1024, `${weight} bytes`);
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
test('the ground changes with the seasons, little by little', () => {
  const on = (date: string) => Object.fromEntries(fallen(date).map((v, i) => [KINDS[i], v]));
  for (const date of ['2026-01-15', '2026-04-01', '2026-07-15']) assert.ok(Math.max(...fallen(date)) < 0.02, `leaves on the ground on ${date}`);
  for (const kind of KINDS) assert.equal(on('2026-10-25')[kind] > 0.3, kind !== 'spruce', kind);
  const day = (n: number) => new Date(Date.UTC(2026, 0, 1 + n)).toISOString().slice(0, 10);
  for (let n = 0; n < 365; n++) for (const i of [0, 1]) {
    const [a, b] = [grass(day(n))[i], grass(day(n + 1))[i]];
    assert.ok(Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b) < 0.02, `${day(n)}: ${a.getHexString()} to ${b.getHexString()}`);
  }
  const [spring, summer] = ['2026-04-01', '2026-07-15'].map(d => grass(d)[1]);
  assert.ok(spring.g > spring.r && summer.r > summer.g, 'green in spring, straw in summer');
});

test('every tree is drawn by somebody, however fast one goes and however thick the wood is', async () => {
  // What the models need of a browser.
  const blank = { drawImage() {}, getImageData: (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) };
  Object.assign(globalThis, {
    fetch: async (url: string) => new Response(readFileSync(url)),
    createImageBitmap: async () => ({ width: 768, height: 768, close() {} }),
    document: { createElement: () => ({ getContext: () => blank }) },
  });
  const renderer = { getClearColor: (c: THREE.Color) => c, getClearAlpha: () => 1, setClearColor() {}, shadowMap: {}, setRenderTarget() {}, render() {} } as unknown as THREE.WebGLRenderer;
  const trees = new Trees({ value: 0 }, { value: new THREE.Vector2() }, new THREE.Vector3(0, 1, 0), false);
  const loaded = trees.load(new URL('../../frontend/public/models/trees/', import.meta.url).pathname);
  const seen = trees as unknown as { far: unknown };
  while (!seen.far || isLoading()) await new Promise(done => setTimeout(done, 5));
  // The studio lets the first view stand only when nothing is on its way: the full models must not be waited for yet.
  loadModels();
  await loaded;
  let seed = 5;
  const luck = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const count = 9000;
  const spots = new Float32Array(count * 4), looks = new Uint8Array(count * 4);
  for (let i = 0; i < count; i++) {
    // Half of them in one corner, as thick as no wood is.
    spots.set(i % 2 ? [luck() * 1000, luck() * 1000, 1, 1] : [luck() * 250, luck() * 250, 1, 1], i * 4);
    looks.set([luck() * 256, Math.floor(luck() * 18), luck() * 256, 0], i * 4);
  }
  trees.add('0_0', 0, 0, { spots, looks });
  const scene = new THREE.Scene().add(trees.group);
  const camera = new THREE.PerspectiveCamera(45, 1.5, 1, 9000);
  const { shared, near, middle } = trees as unknown as { shared: Record<'near' | 'reach', { value: number }> & { shapes: { value: THREE.Vector3[] } }; near: THREE.BatchedMesh; middle: THREE.BatchedMesh };
  const matrix = new THREE.Matrix4();
  const handed = (mesh: THREE.BatchedMesh) => new Set(Array.from({ length: mesh.maxInstanceCount }, (_, i) => i).filter(i => mesh.getVisibleAt(i)).map(i => { const { elements } = mesh.getMatrixAt(i, matrix); return `${elements[12]} ${elements[14]}`; }));
  for (let step = 0; step < 60; step++) {
    // From the open into the thick, at last through a long lens.
    camera.position.set(700 - step * 11, step % 20 === 19 ? 60 : 1.7, 700 - step * 11);
    camera.lookAt(100, 5, 120);
    camera.fov = step < 50 ? 45 : 8;
    lookFrom(scene, camera, 1300);
    trees.update(renderer, camera, 1 / 60);
    const [full, simple] = [handed(near), handed(middle)];
    for (let i = 0; i < count; i++) {
      const [x, z] = [spots[i * 4], spots[i * 4 + 1]], tall = shared.shapes.value[looks[i * 4 + 1]].y;
      const foot = new THREE.Vector3(x, tall / 2, z), away = foot.distanceTo(camera.position);
      if (!mayBeSeen(foot, tall * 0.5)) continue;
      const [close, far] = [away / shared.near.value, away / (shared.reach.value * (tall * 0.6 + 7))];
      // The same as in the shaders: a full model up to 1, a simple one from 0.82 of that on, a picture from 0.85 of its reach on.
      if (close < 1) assert.ok(full.has(`${x} ${z}`), `step ${step}: no full model ${away.toFixed(1)} m away`);
      if (close > 0.82 && far < 1) assert.ok(simple.has(`${x} ${z}`), `step ${step}: no simple model ${away.toFixed(1)} m away`);
      assert.ok(close < 1 || far >= 1 || simple.has(`${x} ${z}`));
    }
  }
});
