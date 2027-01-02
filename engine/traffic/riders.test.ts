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

test('whoever has got in on the way sits behind on the right, or beside the driver where there is no seat behind, and nobody else does', () => {
  const names = ['f01'] as const, fare = { id: 77, names };
  for (const behind of [true, false]) for (let n = 0; n < 60; n++) {
    const list = seated(riders => riders.add(n, { ...cabin, behind }, ROAD, 0, 0, 'all', { fare, talks: true })) as unknown as { id: number; seat: THREE.Matrix4; look: number; names?: unknown }[];
    const [theirs, ...more] = list.filter(r => r.names === names);
    assert.ok(!more.length && theirs.id === 77 && theirs.seat.elements[14] > -5 && theirs.seat.elements[12] < list[0].seat.elements[12] + 0.1 === true);
    assert.ok(behind === theirs.seat.elements[12] < 9.5);
    assert.equal(new Set(list.map(r => r.seat.elements.slice(12).map(v => v.toFixed(2)).join())).size, list.length, 'two in one seat');
    assert.ok(list[0].look > 0.8, 'the driver looks at whoever stands at the window');
  }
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

test('after a blow the driver gets out, goes to where it was hit without walking through the car, and is back before it drives on', () => {
  for (const [ahead, right] of [[-2.2, 0.3], [2.2, -0.5], [0.2, 0.85], [-0.4, -0.85]]) {
    let [outside, last, talked] = [0, null as number[] | null, 0];
    for (let stood = 0; stood < 14; stood += 0.05) {
      const [driver] = seated(riders => riders.add(5, cabin, new THREE.Matrix4(), 0, 0, 'all', { blow: { stood, stands: 14, ahead, right, long: 2.2, wide: 0.85 } })) as unknown as { seat: THREE.Matrix4; steer: number | null; out?: { heading: number; motion: string } }[];
      if (!driver.out) { assert.ok(driver.steer !== null && (stood < 1.3 || stood > 13.2)); last = null; continue; }
      const [x, , z] = new THREE.Vector3().setFromMatrixPosition(driver.seat).toArray();
      assert.ok(z < -0.85 - 0.3 || Math.abs(x) > 2.2 + 0.25, `in the car at ${x}, ${z}`);
      if (last) assert.ok(Math.hypot(x - last[0], z - last[1]) < 0.1, 'a leap');
      last = [x, z];
      outside += 0.05;
      if (driver.out.motion === 'talk') {
        talked += 0.05;
        const look = Math.atan2(right - z, ahead - x);
        assert.ok(Math.cos(driver.out.heading - look) > 0.99, 'looks at the dent');
      }
    }
    assert.ok(outside > 11 && talked > 5, `${outside} s outside, ${talked} s at the dent`);
  }
});
