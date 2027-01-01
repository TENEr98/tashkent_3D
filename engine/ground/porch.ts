import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, part } from '../models/models.ts';

/** Where the doors of a section of block5 are, in shares of its length and width from the middle, and how high their sill is, a share of its height. */
const DOORS = [[0.246, 0.494], [-0.247, 0.494], [0.246, -0.495], [-0.247, -0.495]];
const SILL = 0.085;
/** How far it reaches from the wall, metres: the things of a yard stay a metre and a half away. */
export const DEEP = 1.3;
const STEPS = 7;

/** A landing before the door with steps down along the wall, a rail and a roof. The wall is at x = 0; one unit high is as high as the sill. */
export function porch() {
  const [wide, tread, rail] = [2.3, 0.29, 1.66];
  const boxes = [part(box(DEEP, 1, wide, DEEP / 2, 0.5), '#a19c93'), part(box(DEEP + 0.15, 0.1, wide + 0.3, DEEP / 2, 2.92), '#b3aea4')];
  for (let i = 1; i <= STEPS; i++) {
    const high = 1 - i / (STEPS + 1);
    boxes.push(part(box(DEEP, high, tread, DEEP / 2, high / 2, wide / 2 + (i - 0.5) * tread), i % 2 ? '#98938a' : '#a19c93'));
  }
  const iron = '#3f6b7a';
  const run = STEPS * tread;
  for (const [z, floor] of [[-wide / 2 + 0.06, 1], [0, 1], [wide / 2, 1], [wide / 2 + run - tread / 2, 1 / (STEPS + 1)]]) boxes.push(part(box(0.045, rail - 1, 0.045, DEEP - 0.06, floor + (rail - 1) / 2, z), iron));
  boxes.push(part(box(0.05, 0.035, wide, DEEP - 0.06, rail), iron));
  const fall = STEPS / (STEPS + 1);
  boxes.push(part(box(0.05, 0.035, Math.hypot(run - tread / 2, fall), 0, 0).rotateX(Math.atan2(fall, run - tread / 2)).translate(DEEP - 0.06, rail - fall / 2, wide / 2 + (run - tread / 2) / 2), iron));
  return mergeGeometries(boxes);
}

let shape: THREE.BufferGeometry | undefined;
/** The photographed block has its doors as high as a person's waist and nothing below them: this puts a porch before each. */
export function porches(sections: THREE.Matrix4[], look: THREE.Material) {
  const mesh = new THREE.InstancedMesh((shape ??= porch()), look, sections.length * DOORS.length);
  const [at, way, up, matrix] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(0, 1, 0), new THREE.Matrix4()];
  sections.forEach((section, n) => DOORS.forEach(([x, z], i) => {
    way.set(0, 0, z).transformDirection(section);
    at.set(x, 0, z).applyMatrix4(section);
    matrix.makeRotationAxis(up, Math.atan2(-way.z, way.x)).scale(new THREE.Vector3(1, SILL * new THREE.Vector3().setFromMatrixColumn(section, 1).length(), 1)).setPosition(at);
    mesh.setMatrixAt(n * DOORS.length + i, matrix);
  }));
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
