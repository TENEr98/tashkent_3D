import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { standIn } from './assets.ts';
import { type Building, Kind } from '../types.ts';

const slab: Building = { p: [0, 0, 600, 0, 600, 120, 0, 120], h: 130, k: Kind.block };

test('a slab block is covered from end to end by sections of a model', () => {
  const stand = standIn(slab)!;
  assert.ok(stand.matrices.length >= 2);
  const first = new Vector3(0.5, 0, 0).applyMatrix4(stand.matrices[0]);
  const last = new Vector3(0.5, 0, 0).applyMatrix4(stand.matrices.at(-1)!);
  assert.ok([first.x, last.x].some(x => Math.abs(x) < 0.1 || Math.abs(x - 60) < 0.1));
  assert.ok(Math.abs(first.z - 6) < 0.01);
});

test('courtyards, towers and odd shapes keep their own walls', () => {
  assert.equal(standIn({ ...slab, o: [[10, 10, 20, 10, 20, 20]] }), null);
  assert.equal(standIn({ ...slab, h: 600 }), null);
  assert.equal(standIn({ ...slab, p: [0, 0, 600, 0, 600, 120, 120, 120, 120, 600, 0, 600] }), null);
});
