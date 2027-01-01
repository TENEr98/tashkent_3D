import assert from 'node:assert/strict';
import { test } from 'node:test';
import { StreetNames } from './names.ts';

// An avenue to the east, a street across it, a lane beside the avenue and a path for those on foot.
const data = () => ({ names: [['проспект А', 'A shoh koʻchasi'], ['улица Б', 'B koʻchasi'], ['проезд В', ''], ['аллея Г', '']] as [string, string][], lines: [[0, 3, -500, 0, 1000, 0], [1, 2, 0, -500, 0, 1000], [2, 1, -500, 30, 1000, 0], [3, 0, -500, 12, 1000, 0]] });
const [EAST, SOUTH] = [0, Math.PI / 2];

test('a car is on the street it drives along, not on the one it crosses', () => {
  const names = new StreetNames(data());
  assert.equal(names.at(0, 0, EAST)?.ru, 'проспект А');
  assert.equal(names.at(0, 0, SOUTH)?.ru, 'улица Б');
  assert.equal(names.at(0, 0, EAST + Math.PI)?.ru, 'проспект А', 'the other way too');
  assert.equal(names.at(-200, 11, EAST)?.ru, 'проспект А', 'a path is not for cars');
  assert.equal(names.at(-200, 12)?.ru, 'аллея Г', 'but for those on foot it is');
  assert.equal(names.at(-200, 29, EAST)?.ru, 'проезд В');
  assert.equal(names.at(-200, 200, EAST), null);
});
test('a name is told once, after the turn, and not when a street is only crossed', () => {
  const names = new StreetNames(data()), told: string[] = [];
  let now = 0;
  const drive = (x: number, z: number, heading: number) => { if (names.follow(x, z, (now += 0.2), heading)) told.push(names.on!.ru); };
  for (let x = -300; x <= 0; x += 3) drive(x, 0, EAST);
  for (let i = 0; i < 10; i++) drive(i, i, (SOUTH * i) / 10);
  for (let z = 10; z <= 300; z += 3) drive(0, z, SOUTH);
  assert.deepEqual(told, ['проспект А', 'улица Б']);
  // Off the streets it is remembered for a while, then forgotten; coming back it is told again.
  for (let i = 0; i < 10; i++) drive(0, 900, SOUTH);
  assert.equal(names.on?.ru, 'улица Б');
  for (let i = 0; i < 20; i++) drive(0, 900, SOUTH);
  assert.equal(names.on, null);
  for (let i = 0; i < 5; i++) drive(0, 300, SOUTH);
  assert.deepEqual(told, ['проспект А', 'улица Б', 'улица Б']);
});
