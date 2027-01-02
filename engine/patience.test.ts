import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { Patience } from './patience.ts';

/** As much of three.js as is needed here: every look has one shader for each way of drawing, and the first question to it is where a real one waits. */
function stand() {
  const ready = new Set<string>(), drawn: string[] = [], programs: { name: string }[] = [], made = new Map<string, { isReady(): boolean; getUniforms(): unknown }>();
  const renderer = {
    info: { programs },
    // What three.js remembers of a look: the shader it was given last.
    properties: { get: (look: THREE.Material) => ({ currentProgram: made.get(look.name) }) },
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
  // The card is not asked more often than every dozen milliseconds.
  const shot = async () => {
    await new Promise(done => setTimeout(done, 15));
    drawn.length = 0;
    patience.render(scene, new THREE.Camera());
    return [...drawn];
  };
  return { ready, scene, patience, look, shot, programs };
}

test('what has no shader yet is left out and comes as soon as it has one', async () => {
  const { ready, scene, patience, look, shot } = stand();
  scene.add(new THREE.Mesh(undefined, look('road')), new THREE.Mesh(undefined, look('tree')));
  assert.deepEqual(await shot(), []);
  assert.equal(patience.late, 2);
  ready.add('road');
  assert.deepEqual(await shot(), ['road']);
  ready.add('tree');
  assert.deepEqual(await shot(), ['road', 'tree']);
  assert.equal(patience.late, 0);
});

test('a picture that another one needs first is waited for', async () => {
  const { ready, scene, look, shot } = stand();
  scene.add(new THREE.Mesh(undefined, look('wall')));
  assert.deepEqual(await shot(), ['sky']);
  ready.add('wall');
  assert.deepEqual(await shot(), ['wall']);
});

test('copies of a thing that is known wait for a shader of their own, and what was seen does not vanish', async () => {
  const { ready, scene, patience, look, shot } = stand(), road = look('road');
  ready.add('road');
  scene.add(new THREE.Mesh(undefined, road));
  await shot();
  assert.deepEqual(await shot(), ['road']);
  scene.add(new THREE.InstancedMesh(undefined, road, 1));
  assert.deepEqual(await shot(), ['road']);
  assert.equal(patience.late, 1);
  ready.add('road copies');
  assert.deepEqual(await shot(), ['road', 'road copies']);
  // It is asked no more whether it is ready.
  ready.clear();
  assert.deepEqual(await shot(), ['road', 'road copies']);
});

test('only a few are made at a time, those who were ordered first before all others', async () => {
  const { ready, scene, patience, look, shot } = stand(), names = ['a', 'b', 'c', 'd', 'e', 'f'];
  for (const name of names) scene.add(new THREE.Mesh(undefined, look(name)));
  assert.deepEqual(await shot(), []);
  // The fifth has not even been ordered: it is ready at once, but nobody knows.
  for (const name of ['c', 'e', 'f']) ready.add(name);
  assert.deepEqual(await shot(), ['c']);
  assert.deepEqual(await shot(), ['c', 'e']);
  for (const name of names) ready.add(name);
  await shot();
  assert.deepEqual(await shot(), names);
  assert.equal(patience.late, 0);
});

test('a shader that was given up before it was ready does not hold up the others', async () => {
  const { ready, scene, patience, look, shot, programs } = stand();
  for (const name of ['a', 'b', 'c', 'd']) scene.add(new THREE.Mesh(undefined, look(name)));
  await shot();
  // All four go out of sight while theirs are still being made, and three.js lets go of them.
  scene.clear();
  programs.length = 0;
  ready.add('e');
  scene.add(new THREE.Mesh(undefined, look('e')));
  await shot();
  assert.deepEqual(await shot(), ['e']);
  assert.equal(patience.late, 0);
});
