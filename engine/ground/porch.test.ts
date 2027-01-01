import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Kind } from '../types.ts';
import { standIn } from '../models/assets.ts';
import { DEEP, porches } from './porch.ts';

test('every door of the photographed block has a porch before it, from the ground to the sill and clear of the yard', () => {
  // Blocks of four floors that look four ways; only some get the model with the high doors.
  const stands = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => standIn({ p: [n * 10, 0, n * 10 + 600, 0, n * 10 + 600, 120, n * 10, 120], h: 140, k: Kind.block })).filter(s => s?.model === 'block5');
  assert.ok(stands.length);
  for (const stand of stands) {
    const mesh = porches(stand!.matrices, new THREE.MeshBasicMaterial());
    assert.equal(mesh.count, stand!.matrices.length * 4);
    const section = stand!.matrices[0];
    const inverse = section.clone().invert();
    const [height, width] = [1, 2].map(i => new THREE.Vector3().setFromMatrixColumn(section, i).length());
    for (let i = 0; i < 4; i++) {
      const matrix = new THREE.Matrix4();
      mesh.getMatrixAt(i, matrix);
      const spot = (x: number, y: number) => new THREE.Vector3(x, y, 0).applyMatrix4(matrix).applyMatrix4(inverse);
      const [wall, edge, landing] = [spot(0, 0), spot(DEEP, 0), spot(0.5, 1)];
      assert.ok(Math.abs(Math.abs(wall.z) - 0.494) < 0.002 && Math.abs(Math.abs(wall.x) - 0.2465) < 0.002, `${wall.toArray()}`);
      assert.ok(Math.abs((Math.abs(edge.z) - Math.abs(wall.z)) * width - DEEP) < 0.01, 'it leads away from the wall');
      assert.ok(Math.abs(landing.y * height - 0.085 * height) < 0.01, 'the landing is level with the sill');
    }
  }
});
