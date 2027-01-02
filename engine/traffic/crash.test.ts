import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contact, type Crashed, DENTS, dent, depth, SCAR, slide, strike, unhurt, weigh } from './crash.ts';

const car = (x: number, z: number, heading = 0, vx = 0, vz = 0, mass = 1100): Crashed => ({ x, z, heading, vx, vz, spin: 0, long: 2.24, wide: 0.87, mass });
const moves = (...all: Crashed[]) => all.reduce(([x, z], m) => [x + m.vx * m.mass, z + m.vz * m.mass], [0, 0]);

test('two cars touch where they touch, and the way out is the short one', () => {
  assert.equal(contact(car(0, 0), car(4.6, 0)), null);
  const behind = contact(car(0, 0), car(4.3, 0.3))!;
  assert.ok(behind.nx === 1 && Math.abs(behind.deep - 0.18) < 1e-9 && Math.abs(behind.x - 2.15) < 0.1, JSON.stringify(behind));
  const beside = contact(car(0, 0), car(1, 1.6))!;
  assert.ok(Math.abs(beside.nz - 1) < 1e-9 && Math.abs(beside.deep - 0.14) < 1e-9);
  const corner = contact(car(0, 0), car(2.9, 1.4, Math.PI / 2))!;
  assert.ok(corner.x > 1.9 && corner.x < 2.3 && corner.z > -0.9 && corner.z < 0.9, JSON.stringify(corner));
});

test('whoever is hit from behind is pushed on, and the one who hit does not fly back', () => {
  const [me, other] = [car(0, 0, 0, 12), car(4.4, 0)], before = moves(me, other);
  const blow = strike(me, other, contact(me, other)!);
  assert.ok(Math.abs(blow - 12) < 1e-9);
  assert.ok(me.vx > 4 && me.vx < 7 && other.vx > 5 && other.vx < 8 && other.vx > me.vx, `${me.vx} and ${other.vx}`);
  const after = moves(me, other);
  assert.ok(Math.abs(before[0] - after[0]) < 1e-6 && Math.abs(before[1] - after[1]) < 1e-6, 'nothing comes from nowhere');
  assert.equal(strike(me, other, contact(me, other)!), 0, 'they part: no second blow');
});

test('a lorry hardly feels a car, a wall does not at all, and nobody bounces', () => {
  const [me, lorry] = [car(0, 0, 0, 12), { ...car(6, 0), long: 4, mass: weigh(4, 1.25) }];
  strike(me, lorry, contact(me, lorry)!);
  assert.ok(lorry.vx < 1.6 && me.vx > 0 && me.vx < 1.5, `${me.vx} and ${lorry.vx}`);
  const [mad, wall] = [car(0, 0, 0, 20), { ...car(2.9, 0), long: 0.7, wide: 9, mass: Infinity }];
  strike(mad, wall, contact(mad, wall)!);
  assert.ok(mad.vx <= 0 && mad.vx > -1.5 && wall.vx === 0, `${mad.vx}`);
});

test('hit on its rear corner a car turns, and comes to rest within a few metres', () => {
  const [me, other] = [car(0, 0, 0, 10), car(4.3, 1.2)];
  strike(me, other, contact(me, other)!);
  assert.ok(Math.abs(other.spin) > 0.4, `it turns by ${other.spin}`);
  const from = other.x;
  for (let t = 0; t < 4; t += 0.02) slide(other, 0.02, 5);
  assert.ok(Math.hypot(other.vx, other.vz) === 0 && other.spin === 0 && other.x - from > 0.8 && other.x - from < 8, `${other.x - from} m`);
});

test('a blow leaves a dent where it came, a harder one a deeper one, and another on the same place goes deeper still', () => {
  assert.ok(depth(1, 0.5) < 0.01 && depth(14, 0.5) > 0.2 && depth(14, 0.9) > depth(14, 0.1) && depth(60, 1) < 0.43, 'never deeper than an engine lets it');
  const [hurt, me] = [unhurt(), car(10, 20, Math.PI / 2)], from = (dx: number, dz: number, nx: number, nz: number) => ({ x: 10 + dx, z: 20 + dz, nx, nz });
  dent(hurt, me, from(-0.5, 2.2, 0, -1), 0.1);
  assert.ok(Math.abs(hurt[0] - 2.2) < 1e-6 && Math.abs(hurt[2] - 0.5) < 1e-6 && Math.abs(hurt[3] - 0.1) < 1e-6 && Math.abs(hurt[4] + 1) < 1e-6 && Math.abs(hurt[5]) < 1e-6, `${hurt.slice(0, 6)}`);
  dent(hurt, me, from(-0.4, 2.24, 0, -1), 0.1);
  assert.ok(hurt[3] > 0.12 && hurt[SCAR + 3] === 0);
  for (let i = 0; i < 9; i++) dent(hurt, me, from(i % 2 ? 0.87 : -0.87, i * 0.5 - 2, i % 2 ? -1 : 1, 0), 0.05 + i * 0.01);
  assert.ok(Array.from({ length: DENTS }, (_, i) => hurt[i * SCAR + 3]).every(d => d > 0.05), 'the deepest stay');
});
