import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { HELM } from '../people/motions.ts';
import { type Cabin, helmOf, seatAt } from './cabin.ts';
import { glance, Riders } from './riders.ts';

const ROAD = new THREE.Matrix4().makeTranslation(10, 0, -5);
/** Who was seated in these cars. */
const seated = (fill: (riders: Riders) => void) => {
  const riders = new Riders();
  riders.begin({ x: 10, y: 2, z: -5 }, 1000);
  fill(riders);
  return (riders as unknown as { list: { id: number; seat: THREE.Matrix4; steer: number | null; who: string }[] }).list;
};
const cabin: Cabin = { helm: [0.45, 0.88, 0.33], bare: true, behind: true, light: 0.5 };

test('in every car that drives there is one who steers, on the left, and nobody sits in a parked one', () => {
  const all = Array.from({ length: 70 }, (_, n) => seated(riders => riders.add(n, cabin, ROAD, 0.25, 8)));
  for (const list of all) {
    assert.deepEqual(list.map(r => r.steer !== null), [true, ...list.slice(1).map(() => false)]);
    assert.ok(list[0].seat.elements[14] < -5 && list[0].steer! > 0.4, 'on the left, and turned as far as the wheels');
    assert.ok(list.every(r => r.who !== 'children' || r.seat.elements[12] < 9.5), 'children sit behind');
    assert.equal(new Set(list.map(r => r.id)).size, list.length);
  }
  const along = all.reduce((sum, list) => sum + list.length - 1, 0) / all.length;
  assert.ok(along > 0.4 && along < 1.1, `${along} passengers a car`);
  assert.equal(seated(riders => riders.add(1, cabin, ROAD, 0, 0, 'none')).length, 0);
  assert.equal(seated(riders => riders.add(-1, cabin, ROAD, 0, 0, 'driver')).length, 1);
});

test('a head fits under the roof, also when that is one flat piece', () => {
  for (const roof of [1.25, 1.4, 1.6, 1.9]) {
    const geometry = new THREE.PlaneGeometry(2, 1.5).rotateX(-Math.PI / 2).translate(-0.3, roof, 0), rail = new THREE.BoxGeometry(1.5, 0.05, 0.05).translate(-0.3, roof + 0.12, 0.65);
    const helm = helmOf('somecar', [4.4, roof + 0.15, 1.7], [{ geometry, material: new THREE.Material() }, { geometry: rail, material: new THREE.Material() }]);
    const hips = new THREE.Vector3().setFromMatrixPosition(seatAt(new THREE.Matrix4(), new THREE.Matrix4(), helm));
    assert.ok(Math.abs(hips.y + 0.91 - roof) < 0.02 && hips.x < helm[0] - HELM.ahead / 2 && hips.z < -0.3, `under ${roof} m the hips are at ${hips.toArray()}`);
  }
});

test('a driver looks into the turn, and round while waiting, never behind', () => {
  const looks = (speed: number, steer: number) => Array.from({ length: 4000 }, (_, i) => glance(i * 50, 7, speed, steer));
  assert.ok([...looks(0, 0), ...looks(15, 1), ...looks(15, -1)].every(v => Math.abs(v) <= 1.15));
  const middle = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length, away = (list: number[]) => list.filter(v => Math.abs(v) > 0.4).length / list.length;
  assert.ok(middle(looks(8, 0.6)) > 0.35 && middle(looks(8, -0.6)) < -0.35);
  assert.ok(away(looks(0, 0)) > 0.18 && away(looks(15, 0)) < 0.15, `${away(looks(0, 0))}, ${away(looks(15, 0))}`);
});
