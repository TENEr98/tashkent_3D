import assert from 'node:assert/strict';
import test from 'node:test';
import { place, spot } from './places.mjs';

test('a place is found by its name in any alphabet, by its address and as a station', () => {
  for (const words of ['Чорсу', 'Chorsu', 'базар чорсу']) assert.deepEqual([place(words).name, place(words).landmark], ['Базар Чорсу', true], words);
  const tower = place('Амира Темура 15');
  assert.ok(Math.hypot(tower.x - 2, tower.z + 559) < 40 && tower.h > 59 && tower.floors > 15, `${tower.name}: ${tower.x}, ${tower.z}, ${tower.h} m`);
  assert.ok(tower.since > 1990, 'and it is known since when it stands');
  const station = place('станция Космонавтов');
  assert.ok(station.name === 'Станция «Космонавтов»' && Math.hypot(station.x + 1195, station.z - 721) < 100 && station.h < 6, `${station.name}: ${station.x}, ${station.z}`);
});

test('a square is the square, not the station of the same name', () => {
  const { name, heart, p } = place('Сквер');
  assert.equal(name, 'Сквер Амира Темура');
  assert.ok(Math.hypot(...heart) < 40 && p.length > 20, 'with its own outline, and the monument in the middle');
  assert.match(place('станция Сквер').name, /^Станция/);
});

test('a slip of the pen gives three names that look like it, and no picture', () => {
  for (const [words, meant] of [['Чарсу', 'Базар Чорсу'], ['Амира Тимура 15', 'Amir Temur shoh, 15'], ['Гастиница Узбекистан', 'Гостиница «Узбекистан»'], ['телебошня', 'Ташкентская телебашня']]) {
    assert.throws(() => place(words), ({ message }) => {
      const names = message.split('Похоже на это: ')[1].split('; ');
      return message.includes(`«${words}»`) && names.length === 3 && names.includes(meant);
    }, words);
  }
});

test('a house has its roof, a front to the street and people around it', () => {
  const house = spot(-3300, -2200);
  assert.ok(house.sloped && house.floors === 1 && house.h > house.walls + 1, `${house.walls} and ${house.h} m`);
  const { p, at, width } = house.line;
  assert.ok(p.length >= 4 && at >= 0 && width > 2 && Number.isFinite(house.face));
  assert.ok(house.walks.length > 20 && house.posts.length % 2 === 0 && house.parked.length % 3 === 0);
  assert.ok(house.walks.every((v, i) => Math.abs(v - (i % 2 ? house.z : house.x)) < 150));
});

test('a street is a line to look along, a point without a house a piece of ground', () => {
  const street = place('проспект Навои');
  assert.ok(street.street && street.line.width >= 10 && !street.floors);
  const ground = spot(15, 60);
  assert.ok(!ground.floors && !ground.street && ground.p.length === 8);
});

test('a station on the viaduct is seen from its long side', () => {
  const { p, face } = place('станция Чаштепа');
  const [length, along] = [Math.hypot(p[2] - p[0], p[3] - p[1]), (Math.atan2(p[2] - p[0], p[1] - p[3]) * 180) / Math.PI];
  assert.ok(length > 90 && Math.abs(Math.cos(((face - along) * Math.PI) / 180)) < 0.01, `${length} m, ${along} and ${face}`);
});
