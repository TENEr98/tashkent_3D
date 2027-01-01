import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { siteGeometry } from './geometry.ts';
import { rising } from './sight.ts';

const site = (x: number, done: number | null) => ({ p: [x, 0, x + 100, 0, x + 100, 100, x, 100], floors: 10, done });

test('a site contains just the visible floors, with no time-dependent attributes', () => {
  const half = siteGeometry([site(0, null)]).geometry;
  const full = siteGeometry([site(0, 1)]).geometry;
  assert.ok(half.getAttribute('position').count < full.getAttribute('position').count);
  assert.ok(!half.hasAttribute('stage') && !half.hasAttribute('done'));
  half.computeBoundingBox();
  assert.equal(half.boundingBox!.max.y, 16);
  assert.equal(rising(site(0, null)).h, 160);
  assert.equal(rising(site(0, 0.12)).h, 32);
  const fence = siteGeometry([site(0, 0)]).geometry;
  fence.computeBoundingBox();
  assert.equal(fence.boundingBox!.max.y, 2);
});

test('ray hits on neighbouring frames still point to the right registry cards', () => {
  const sites = [{ ...site(0, 0.2), s: 8 }, { ...site(300, 0.7), s: 3 }];
  const { geometry, starts } = siteGeometry(sites);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial());
  for (const [x, card] of [[4, 8], [34, 3]]) {
    const ray = new THREE.Raycaster(new THREE.Vector3(x, 50, 6.5), new THREE.Vector3(0, -1, 0));
    const hit = ray.intersectObject(mesh)[0];
    assert.equal(sites[starts.findLastIndex(start => start <= hit.face!.a)].s, card);
  }
});
