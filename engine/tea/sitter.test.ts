import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CLOTH, GREET, greeting, POUR, pouring, SIP, sipping } from './seat.ts';
import { bend, readMoves, Sitter } from './sitter.ts';

const near = new URL('../../frontend/public/models/people/near/', import.meta.url);
/** A model without its pictures: Node has nothing to draw them with. */
async function person(name: string) {
  const file = fs.readFileSync(new URL(`${name}.glb`, near));
  const size = file.readUInt32LE(12);
  const json = JSON.parse(file.toString('utf8', 20, 20 + size));
  for (const m of json.materials) delete m.pbrMetallicRoughness.baseColorTexture;
  for (const key of ['images', 'textures', 'samplers']) delete json[key];
  for (const key of ['extensionsUsed', 'extensionsRequired']) json[key] = json[key]?.filter((e: string) => e !== 'EXT_texture_webp');
  const text = Buffer.from(JSON.stringify(json));
  const padded = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, ' ')]);
  const rest = file.subarray(20 + size);
  const head = Buffer.alloc(20);
  [0x46546c67, 2, 20 + padded.length + rest.length, padded.length, 0x4e4f534a].forEach((v, i) => head.writeUInt32LE(v, i * 4));
  const whole = Buffer.concat([head, padded, rest]);
  const { scene } = await new GLTFLoader().parseAsync(whole.buffer.slice(whole.byteOffset, whole.byteOffset + whole.length) as ArrayBuffer, '');
  return new Sitter(scene, readMoves(JSON.parse(fs.readFileSync(new URL('moves.json', near), 'utf8'))));
}
const wristOf = (who: Sitter, side: string) => new THREE.Vector3().setFromMatrixPosition(who.group.getObjectByName(`Bip01_${side}_Hand`)!.matrixWorld);

test('an elbow bends so that both bones keep their length, towards the hint, and an arm too short stops on the way', () => {
  const from = new THREE.Vector3(0, 1, 0);
  const to = new THREE.Vector3(0.4, 0.9, 0.1);
  const elbow = bend(from, to, 0.29, 0.27, new THREE.Vector3(0.1, 0, 0), new THREE.Vector3());
  assert.ok(Math.abs(elbow.distanceTo(from) - 0.29) < 1e-9 && Math.abs(elbow.distanceTo(to) - 0.27) < 1e-9);
  assert.ok(elbow.y < 0.9, 'the elbow hangs');
  const far = new THREE.Vector3(3, 1, 0);
  bend(from, far, 0.29, 0.27, new THREE.Vector3(0, 0, 0), new THREE.Vector3());
  assert.ok(Math.abs(far.x - 0.56 * 0.995) < 1e-9);
});

test('the hand comes to the bowl, brings it to the lips and lies on the heart, wherever the person sits', async () => {
  const who = await person('m05');
  for (const [x, z, heading] of [[0, 0, 0], [120, -40, 2.1]]) {
    const ahead = new THREE.Vector3(Math.cos(heading), 0, Math.sin(heading));
    who.place(x, 0.62, z, heading);
    who.pose(4, 0);
    const { bowl } = who.moves.grips;
    // On the table before them, then at the mouth.
    for (const at of [new THREE.Vector3(x, CLOTH + 0.022, z).addScaledVector(ahead, 0.42), who.mouth.addScaledVector(ahead, 0.05)]) {
      who.pose(4, 0);
      const turn = who.facing(bowl, at);
      who.hold(bowl, at, turn, 1, 1);
      assert.ok(wristOf(who, 'R').distanceTo(who.wrist(bowl, at, turn).at) < 0.002, 'the wrist is where the grip wants it');
      const tip = new THREE.Vector3().setFromMatrixPosition(who.group.getObjectByName('Bip01_R_Finger12')!.matrixWorld);
      assert.ok(Math.abs(tip.distanceTo(at) - 0.055) < 0.02, `the forefinger is on the wall of the bowl: ${tip.distanceTo(at)}`);
    }
    for (const side of ['L', 'R'] as const) {
      who.pose(4, 0);
      who.heart(side, 1);
      const chest = new THREE.Vector3().setFromMatrixPosition(who.group.getObjectByName('Bip01_Spine2')!.matrixWorld);
      const hand = wristOf(who, side).sub(chest);
      assert.ok(hand.dot(ahead) > 0.12 && hand.dot(ahead) < 0.24 && Math.abs(hand.y) < 0.12, `the ${side} hand is before the chest`);
    }
    who.pose(4, 0);
    const guest = who.eyes.addScaledVector(ahead, 1).add(new THREE.Vector3(-ahead.z, 0, ahead.x).multiplyScalar(0.8));
    who.watch(guest, 1);
    const eye = who.group.getObjectByName('Bip01_REye')!;
    assert.ok(Number.isFinite(eye.getWorldQuaternion(new THREE.Quaternion()).w));
    // On a mat, not over it and not in it.
    const hip = new THREE.Vector3().setFromMatrixPosition(who.group.getObjectByName('Bip01_L_Thigh')!.matrixWorld).y;
    assert.ok(hip > 0.62 + 0.08 && hip < 0.62 + 0.15, `hips at ${hip}`);
  }
});

test('every movement at the table begins and ends at rest, and holds a thing before it moves it', () => {
  for (const [part, seconds] of [[sipping, SIP], [pouring, POUR], [greeting, GREET]] as const) {
    for (const t of [0, seconds]) for (const [name, v] of Object.entries(part(t))) if (!['drunk', 'filled'].includes(name)) assert.ok(Number(v) < 1e-9, `${name} at ${t}`);
  }
  for (let t = 0; t < SIP; t += 0.05) if (sipping(t).lift > 0.02) assert.ok(sipping(t).hold > 0.95 && sipping(t).arm === 1, `sip ${t}`);
  for (let t = 0; t < POUR; t += 0.05) {
    if (pouring(t).over > 0.02) assert.ok(pouring(t).hold > 0.95 && pouring(t).arm > 0.99, `pour ${t}`);
    if (pouring(t).runs) assert.ok(pouring(t).over === 1 && pouring(t).tip > 0.7, `tea runs only over the bowl: ${t}`);
  }
  assert.deepEqual([pouring(POUR).filled, sipping(SIP).drunk], [1, 1]);
});
