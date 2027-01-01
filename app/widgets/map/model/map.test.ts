import assert from 'node:assert/strict';
import { test } from 'node:test';
import { along, type Look, project, Room, seen, unproject } from './map.ts';

const look: Look = { x: 100, z: -50, scale: 0.5, turn: 0, ax: 200, ay: 150, width: 400, height: 300 };
const near = (a: number[], b: number[]) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-6, `${a} ${b}`));

test('a place goes onto the map and back, turned or not', () => {
  near(project(look, 100, -50), [200, 150]);
  near(project(look, 140, -50), [220, 150]);
  // North is up: z grows to the south.
  near(project(look, 100, -90), [200, 130]);
  const turned = { ...look, turn: 1.1 };
  near(unproject(turned, ...project(turned, 321, 77)), [321, 77]);
  near(seen(look), [-300, -350, 500, 250]);
});
test('somebody who drives east sees the east on top of the small map', () => {
  const heading = 0, [x, y] = project({ ...look, turn: -Math.PI / 2 - heading }, 140, -50);
  near([x, y], [200, 130]);
});
test('words do not lie on one another and are never upside down', () => {
  const room = new Room();
  assert.ok(room.take(100, 100, 80, 14));
  assert.ok(!room.take(130, 104, 80, 14));
  assert.ok(room.take(100, 140, 80, 14));
  const west = { ru: 'улица', uz: '', rank: 2, p: [500, -50, 100, -60, -300, -50] };
  const [spot] = along(west, look, 120);
  assert.ok(Math.abs(spot.turn) < 0.1, String(spot.turn));
  near([spot.x, spot.y], [200, 145]);
  assert.deepEqual(along(west, look, 900), [], 'a word longer than the street');
  const corner = { ru: 'угол', uz: '', rank: 2, p: [0, -50, 100, -50, 100, 50] };
  assert.deepEqual(along(corner, look, 80), [], 'a word does not go round a corner');
});
test('words stay where they are on the street when the map is moved', () => {
  const street = { ru: 'проспект', uz: '', rank: 3, p: [-5000, 0, 5000, 0] };
  const places = (x: number) => along(street, { ...look, x }, 100).map(s => Math.round(unproject({ ...look, x }, s.x, s.y)[0]));
  const [here, aside] = [places(0), places(37)];
  assert.ok(here.length);
  assert.deepEqual(here, aside);
});
