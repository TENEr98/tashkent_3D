import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { Patience } from './patience.ts';

/** As much of three.js as is needed here: every look has one shader for each way of drawing, and the first question to it is where a real one waits. */
function stand() {
  const ready = new Set<string>(), drawn: string[] = [], programs: { name: string }[] = [], made = new Map<string, { isReady(): boolean; getUniforms(): unknown }>();
  const renderer = {
    info: { programs },
    renderBufferDirect(_camera: unknown, _scene: unknown, _geometry: unknown, material: THREE.Material, object: THREE.Object3D) {
      const name = `${material.name}${object instanceof THREE.InstancedMesh ? ' copies' : ''}`;
      if (!made.has(name)) {
        const program = { name, isReady: () => ready.has(name), getUniforms: () => `uniforms of ${name}` };
        made.set(name, program);
        programs.push(program);
      }
      // The sky that is mirrored in a wall is drawn while the wall is.
      if (name === 'wall' && !made.has('sky')) renderer.renderBufferDirect(null, new THREE.Scene(), null, Object.assign(new THREE.Material(), { name: 'sky' }), new THREE.Mesh());
      assert.equal(made.get(name)!.getUniforms(), `uniforms of ${name}`);
      drawn.push(name);
    },
    render(scene: THREE.Scene) {
      scene.traverse(o => o instanceof THREE.Mesh && renderer.renderBufferDirect(null, scene, null, o.material as THREE.Material, o));
    },
  };
  const scene = new THREE.Scene(), patience = new Patience(renderer as unknown as THREE.WebGLRenderer);
  const look = (name: string) => Object.assign(new THREE.Material(), { name });
  return { ready, scene, patience, look, shot: () => { drawn.length = 0; patience.render(scene, new THREE.Camera()); return [...drawn]; } };
}

test('what has no shader yet is left out and comes as soon as it has one', () => {
  const { ready, scene, patience, look, shot } = stand();
  scene.add(new THREE.Mesh(undefined, look('road')), new THREE.Mesh(undefined, look('tree')));
  assert.deepEqual(shot(), []);
  assert.equal(patience.late, 2);
  ready.add('road');
  assert.deepEqual(shot(), ['road']);
  ready.add('tree');
  assert.deepEqual(shot(), ['road', 'tree']);
  assert.equal(patience.late, 0);
});

test('a picture that another one needs first is waited for', () => {
  const { ready, scene, look, shot } = stand();
  scene.add(new THREE.Mesh(undefined, look('wall')));
  assert.deepEqual(shot(), ['sky']);
  ready.add('wall');
  assert.deepEqual(shot(), ['wall']);
});

test('copies of a thing that is known wait for a shader of their own, and what was seen does not vanish', () => {
  const { ready, scene, patience, look, shot } = stand(), road = look('road');
  ready.add('road');
  scene.add(new THREE.Mesh(undefined, road));
  assert.deepEqual(shot(), ['road']);
  scene.add(new THREE.InstancedMesh(undefined, road, 1));
  assert.deepEqual(shot(), ['road']);
  assert.equal(patience.late, 1);
  ready.add('road copies');
  assert.deepEqual(shot(), ['road', 'road copies']);
  // It is asked no more whether it is ready.
  ready.clear();
  assert.deepEqual(shot(), ['road', 'road copies']);
});
