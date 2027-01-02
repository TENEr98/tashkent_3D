import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { PerspectiveCamera, Vector3 } from 'three';
import { openTrees, plain } from '../../engine/ground/landmark.ts';
import { mainsAround, plant } from '../../engine/ground/planting.ts';
import { between, rising } from '../../engine/ground/sight.ts';
import { BARE, cellKey, cellOrigin } from '../../engine/types.ts';
import { angle, boxed, covered, HIDDEN, reads, Sorry } from './angles.ts';
import { spot } from './places.mjs';

const free = () => null;
const size = [1400, 900];
/** Twenty metres long, its front with a pavement and a street to the south. */
const house = { name: 'дом', p: [-10, -5, 10, -5, 10, 5, -10, 5], h: 9.9, walls: 9.9, floors: 3, face: 180, walks: [-24, 34, -14, 34, 6, 34, 16, 34, 26, 34, 0, 90], line: { p: [-200, 20, 200, 20], at: 200, width: 8 } };
const corners = ({ p, h }) => Array.from({ length: p.length }, (_, i) => new Vector3(p[i - (i % 2)], i % 2 ? h : 0, p[i - (i % 2) + 1]));
/** Where points are in the picture, from -1 to 1 across and up, as three.js draws it. */
function picture({ from, to, lens }, [width, height], points) {
  const camera = new PerspectiveCamera((Math.atan(12 / lens) * 360) / Math.PI, width / height, 0.1, 50_000);
  camera.position.set(from.x, from.y, from.z);
  camera.lookAt(to.x, to.y, to.z);
  camera.updateMatrixWorld(true);
  return points.map(p => p.clone().project(camera));
}
const compass = (from, x = 0, z = 0) => (((Math.atan2(from.x - x, z - from.z) * 180) / Math.PI) + 360) % 360;

test('the subject takes its share of the picture through any lens and in any shape of it', () => {
  for (const [view, share] of [['общий', 0.6], ['крупно', 0.8], ['сверху', 0.4]]) for (const lens of [undefined, 50, 200]) for (const shape of [size, [1080, 1920], [1080, 1080]]) {
    const seen = picture(angle({ view, lens, size: shape }, house, free), shape, corners(house));
    const [xs, ys] = [seen.map(p => p.x), seen.map(p => p.y)];
    const takes = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2;
    assert.ok(Math.abs(takes - share) < 0.02, `${view}, ${lens} mm, ${shape}: ${takes}`);
    assert.ok(Math.abs(Math.max(...xs) + Math.min(...xs)) < 0.02 && Math.abs(Math.max(...ys) + Math.min(...ys)) < 0.02, `${view} is in the middle`);
  }
});

test('a side is where the camera stands', () => {
  // Whoever looks at a front that faces south has the west on the left.
  for (const [side, wanted] of [['север', 0], ['восток', 90], ['юг', 180], ['запад', 270], ['спереди', 180], ['сзади', 0], ['слева', 270], ['справа', 90], ['45', 45], ['-90', 270]]) {
    assert.ok(Math.abs(compass(angle({ side, size }, house, free).from) - wanted) % 360 < 0.01, side);
  }
  assert.throws(() => angle({ side: 'спереди', size }, { ...house, face: undefined }, free), Sorry);
});

test('in the street one stands on the pavement and looks with the eyes of a person', () => {
  const { from, to, lens } = angle({ view: 'улица', size }, house, free);
  assert.ok(from.y === 1.6 && house.walks.some((x, i) => i % 2 === 0 && from.x === x && from.z === house.walks[i + 1]), JSON.stringify(from));
  const [feet, ...rest] = picture({ from, to, lens }, size, corners(house)).map(p => p.y).sort((a, b) => a - b);
  assert.ok(feet > -0.6 && feet < -0.3 && rest.at(-1) < 0.9, `the ground takes the lower quarter: ${feet}`);
});

test('a post before the lens is stepped round, one further away stays', () => {
  const wish = { view: 'улица', size };
  const { from, to } = angle(wish, house, free);
  const before = share => [from.x + (to.x - from.x) * share, from.z + (to.z - from.z) * share];
  const [near, far] = [0.1, 0.7].map(share => angle(wish, { ...house, posts: before(share) }, free).from);
  assert.deepEqual([near.x === from.x && near.z === from.z, far], [false, from]);
});

test('one never stands in the subject itself', () => {
  // Its paths and its street run through it, as those of a palace with a gate do.
  const palace = { ...house, p: [-40, -40, 40, -40, 40, 40, -40, 40], h: 30, walls: undefined, floors: undefined, walks: [0, 0, 39, 0, 0, 41, 60, 60], line: { p: [-200, 0, 200, 0], at: 200, width: 8 } };
  for (const view of ['улица', 'вдоль', 'снизу', 'из окна 3']) {
    const { x, z } = angle({ view, size }, palace, free).from;
    assert.ok(Math.max(Math.abs(x), Math.abs(z)) > 41.9, `${view}: ${x}, ${z}`);
  }
});

test('from below the whole height is seen from near the foot of the wall', () => {
  const shot = angle({ view: 'снизу', size }, { ...house, h: 40, walls: 40 }, free);
  assert.ok(shot.from.y === 0.5 && Math.hypot(shot.from.x, shot.from.z) < 55 && shot.to.y > 10, JSON.stringify(shot));
  const [foot, top] = picture(shot, size, [new Vector3(0, 0, 5), new Vector3(0, 40, 5)]);
  assert.ok(foot.y > -1 && top.y < 1, `${foot.y} ${top.y}`);
});

test('a window looks out of the house, from its own storey', () => {
  const { from, to, said } = angle({ view: 'из окна 3', size }, house, free);
  assert.ok(Math.abs(from.y - 7.8) < 0.01 && from.z > 5 && from.z < 6 && Math.abs(from.x) < 10, JSON.stringify(from));
  assert.ok(to.z > from.z + 30 && to.y < from.y && !said.length, 'to the street, and a little down');
  const high = angle({ view: 'из окна 5', size }, house, free);
  assert.ok(Math.abs(high.from.y - 14) < 0.01 && high.to.y < 14, 'there is no such storey: the house itself from that height');
  assert.match(high.said[0], /этажей в этом доме 3/);
});

test('along the street one sees the street run away and the house beside it', () => {
  const shot = angle({ view: 'вдоль', size }, house, free);
  assert.ok(Math.abs(shot.from.z - 20) < 6 && Math.abs(shot.from.x) > 15, JSON.stringify(shot.from));
  const [end, middle] = picture(shot, size, [new Vector3(Math.sign(-shot.from.x) * 100, 0, 20), new Vector3(0, 5, 0)]);
  assert.ok(Math.abs(end.x) < 1 && Math.abs(middle.x) < 1 && end.z < 1 && middle.z < 1, `${end.x} ${middle.x}`);
  assert.throws(() => angle({ view: 'вдоль', size }, { ...house, line: undefined }, free), Sorry);
});

test('what is in the way is walked round by ten degrees, and it is said what it was', () => {
  // A tree hides everything from the south-west and the south.
  const tree = (from, to) => (compass(from) > 125 && compass(from) < 260 && Math.hypot(to.x, to.z) < 12 ? 'tree' : null);
  const shot = angle({ view: 'общий', size }, house, tree);
  assert.ok(shot.hidden === 0 && Math.abs(compass(shot.from) - 120) < 0.01, `${compass(shot.from)}`);
  assert.deepEqual(shot.said, ['повернул на 30° вправо, мешало дерево']);
});

test('when it is hidden from all sides the camera rises, and then comes closer', () => {
  /** A wall right round the house: whatever crosses it lower than its top is stopped. */
  const wall = (radius, top) => (a, b) => {
    const [ra, rb] = [a, b].map(q => Math.hypot(q.x, q.z));
    return ra > radius !== rb > radius && a.y + ((b.y - a.y) * (ra - radius)) / (ra - rb) < top ? 'house' : null;
  };
  const high = angle({ view: 'общий', size }, house, wall(22, 14));
  assert.match(high.said[0], /^поднялся на \d0°.*мешал дом/);
  assert.ok(high.hidden <= HIDDEN);
  const near = angle({ view: 'крупно', size, side: 'юг' }, house, (a, b) => wall(30, 60)(a, b));
  assert.match(near.said[0], /подошёл ближе|поднялся/);
  assert.ok(near.hidden <= HIDDEN, `${near.hidden}`);
  const none = angle({ view: 'улица', size }, house, (a, b) => (a === b || Math.hypot(b.x - a.x, b.z - a.z) < 3 ? null : 'house'));
  assert.match(none.said[0], /закрыто 100%, чище места не нашлось/);
});

test('eight drafts are eight sides, and any of them can be had again by its number', () => {
  const sides = [1, 2, 3, 4, 5, 6, 7, 8].map(n => compass(angle({ view: `${n}`, size }, house, free).from));
  assert.deepEqual(sides.map(Math.round), [180, 225, 270, 315, 0, 45, 90, 135]);
  assert.deepEqual([reads('5'), reads('Улица 5'), reads('из окна 5')], [{ word: 'общий', draft: 5 }, { word: 'улица', draft: 5 }, { word: 'окно', floor: 5 }]);
  for (const none of ['', '9', '0', 'сбоку', 'из окна', 'из окна 0', 'окно 5', 'вдоль 2']) assert.equal(reads(none), null, none);
});

test('somebody right before the lens spoils the picture, somebody further away does not', () => {
  const camera = { from: { x: 0, y: 1.6, z: 0 }, to: { x: 0, y: 1.6, z: 50 }, lens: 28 };
  const somebody = (x, z) => ({ name: 'student', at: { x, y: 0, z }, heading: 0, size: { x: 0.5, y: 1.75, z: 0.5 } });
  const jeep = { name: 'tracker', at: { x: 0, y: 0, z: 4 }, heading: 0, size: { x: 4.3, y: 1.7, z: 1.8 } };
  assert.ok(covered(camera, size, [somebody(0, 1)]) > 0.12);
  assert.ok(covered(camera, size, [jeep]) > 0.5);
  for (const [x, z] of [[0, 7], [0, -1], [5, 2]]) assert.ok(covered(camera, size, [somebody(x, z)]) < 0.12, `${x},${z}`);
  assert.deepEqual(boxed(jeep).p.map(Math.round), [-2, 3, 2, 3, 2, 5, -2, 5], 'as long as it is, along its way');
});

/** The city as far as lines of sight need it, out of the files it is made of. */
const read = file => JSON.parse(readFileSync(new URL(`../../frontend/public/city/${file}.json`, import.meta.url), 'utf8'));
test('fifty places by lot: never in a wall, in a tree or under the ground, and the subject is not hidden', () => {
  const [overview, sites] = [read('overview'), read('transport').sites.map(rising)];
  const mains = Object.entries(overview).map(([key, { roads }]) => [key, roads.filter(r => r.c < 2)]);
  const squares = new Map();
  const square = key => {
    const cell = existsSync(new URL(`../../frontend/public/city/${key}.json`, import.meta.url)) ? { ...BARE, ...read(key) } : BARE;
    return squares.get(key) ?? squares.set(key, { corner: cellOrigin(key), houses: [...plain(key, { ...BARE, ...overview[key] }), ...plain(key, cell)], trees: plant(key, cell, openTrees(key, cell), mainsAround(mains, ...cellOrigin(key))) }).get(key);
  };
  const names = [...read('search').map(([name, x, z]) => [name, x, z]), ...Object.entries(read('addresses')).flatMap(([street, list]) => list.map(([number, x, z]) => [`${street}, ${number}`, x, z]))];
  let seed = 379;
  const luck = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < 50; n++) {
    const [name, x, z] = names[Math.floor(luck() * names.length)];
    const [cx, cz] = cellKey(x, z).split('_').map(Number);
    const around = [-1, 0, 1].flatMap(i => [-1, 0, 1].map(j => square(`${cx + i}_${cz + j}`)));
    const near = sites.filter(({ p }) => Math.hypot(p[0] / 10 - x, p[1] / 10 - z) < 1500);
    const see = (a, b) => between(around, [near], [], a, b);
    for (const view of ['сверху', 'улица', 'крупно']) {
      const { from, hidden } = angle({ view, size }, spot(x, z), see);
      assert.equal(see(from, from), null, `${name} (${x},${z}), ${view}: the camera is in a wall`);
      assert.ok(from.y > 0.3 && hidden <= HIDDEN, `${name} (${x},${z}), ${view}: ${from.y} m up, ${hidden} hidden`);
    }
  }
});
