import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { aside, like } from './aside.ts';
import { air } from './sky/air.ts';

/** What three.js sees at the time it chooses a shader and clears the picture. */
function seen(scene: THREE.Scene, target: THREE.WebGLRenderTarget) {
  (scene.onBeforeRender as unknown as (...all: unknown[]) => void)(null, scene, null, target);
  const now = { screen: !!(target as { isXRRenderTarget?: boolean }).isXRRenderTarget, colours: target.texture.colorSpace, aside: { ...air.airAside.value }, behind: (scene.background as THREE.Color | null)?.clone() };
  (scene.onAfterRender as unknown as () => void)();
  return now;
}
const stage = () => Object.assign(new THREE.Scene(), { fog: new THREE.Fog('#0a0a0b', 70, 190), background: new THREE.Color('#b9d3e4') });

test('a picture drawn aside passes for a screen, and afterwards nothing is left of it', () => {
  const scene = stage(), target = new THREE.WebGLRenderTarget(4, 4), { background } = scene, plain = seen(scene, target);
  for (const haze of [false, true]) {
    let now = plain;
    aside(scene, () => { now = seen(scene, target); }, haze);
    assert.deepEqual([now.screen, now.colours, now.aside], [true, THREE.SRGBColorSpace, { x: 1, y: haze ? 0 : 1 }]);
    // three.js writes the colour behind everything as the screen wants it: what comes out is the light it stands for.
    const out = now.behind!.clone().convertLinearToSRGB();
    for (const k of ['r', 'g', 'b'] as const) assert.ok(Math.abs(out[k] - background[k]) < 1e-4);
  }
  assert.equal(scene.background, background);
  assert.deepEqual(seen(scene, target), plain);
});

test('it is put right again when the picture fails in the middle', () => {
  const scene = stage(), target = new THREE.WebGLRenderTarget(4, 4), plain = seen(scene, target);
  assert.throws(() => aside(scene, () => {
    (scene.onBeforeRender as unknown as (...all: unknown[]) => void)(null, scene, null, target);
    throw new Error('lost');
  }), /lost/);
  assert.deepEqual(seen(scene, target), plain);
});

test('a stage like a scene has its haze and its surroundings, which give no light', () => {
  const scene = Object.assign(stage(), { environment: new THREE.Texture() }), { fog, environment, environmentIntensity, background } = like(scene);
  assert.deepEqual([fog, environment, environmentIntensity, background], [scene.fog, scene.environment, 0, null]);
});
