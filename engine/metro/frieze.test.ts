import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Frieze, soft, type Spot } from './frieze.ts';

const near = (a: number, b: number, by: number, why = '') => assert.ok(Math.abs(a - b) < by, `${why} ${a}, а ждали ${b}`);
/** How far something reaches from a place, along x or along y. */
const reach = (f: Frieze, x: number, y: number, dx: number, dy: number) => { let n = 0; while (f.height(x + dx * n, y + dy * n) > -0.99) n += 0.002; return n; };

test('on a long board a ball is as wide as it is high, and lies where it was put', () => {
  const f = new Frieze(200, 2.5);
  assert.equal(f.wide, 500);
  f.ball(1.5, -0.3, -0.9, 0.3, 0.3, 0.3);
  near(f.height(1.5, -0.3), -0.6, 0.01, 'верх шара');
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) near(reach(f, 1.5, -0.3, dx, dy), 0.3, 0.025, 'край шара');
  assert.equal(f.height(-1.5, 0.3), -1);
});

test('slopes lean away from what stands out, hollows get less light, the first line is the lowest', () => {
  const f = new Frieze(200, 2).ball(0.5, 0.4, -1, 0.3, 0.3, 0.3) as Frieze, { data, width, height } = f.slopes(-1, -0.7);
  const at = (x: number, y: number) => { const i = Math.round(((x / 2 + 1) / 2) * width - 0.5), j = Math.round(((y + 1) / 2) * height - 0.5); return [0, 1, 2, 3].map(k => data[(j * width + i) * 4 + k]); };
  assert.ok(at(0.7, 0.4)[0] > 150 && at(0.3, 0.4)[0] < 105, 'вправо и влево');
  assert.ok(at(0.5, 0.6)[1] > 150 && at(0.5, 0.2)[1] < 105, 'вверх и вниз');
  assert.deepEqual(at(-1.2, -0.6), [127, 127, 255, 0]);
  assert.ok(at(0.5, 0.4)[3] > 250, 'вершина');
  assert.ok(at(0.82, 0.4)[2] < at(1.6, 0.4)[2], 'у подножия темнее');
});

test('a sheet lies within its line and is highest away from its rim', () => {
  const f = new Frieze(200, 1.5), square: Spot[] = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
  f.sheet(square, -0.9, 0.1, { hard: true });
  near(f.height(0, 0), -0.8, 0.005, 'середина');
  assert.ok(f.height(0.48, 0) < -0.83 && f.height(0.48, 0) > -0.9, 'край');
  assert.equal(f.height(0.53, 0), -1);
  assert.equal(f.height(0.47, 0.53), -1);
});

test('a wet hand takes the edge off and leaves as much clay as there was', () => {
  const f = new Frieze(160, 2);
  f.shape((x, y) => (Math.abs(x) < 0.4 && Math.abs(y) < 0.4 ? -0.5 : -1));
  const sum = () => f.board.reduce((a, b) => a + b, 0), step = () => f.height(0.39, 0) - f.height(0.42, 0), [all, sharp] = [sum(), step()];
  f.soften(0.05);
  near(sum() / all, 1, 0.001, 'глины');
  assert.ok(sharp > 0.49 && step() < 0.3, `край ${sharp} стал ${step()}`);
  near(f.height(0, 0), -0.5, 1e-4, 'середина');
});

test('a cut goes into the ground as well, and is deepest in its middle', () => {
  const f = new Frieze(200, 1.5).cut([[-0.4, 0], [0.4, 0]], 0.02, 0.05) as Frieze;
  assert.ok(f.height(0, 0) < -1.04 && f.height(0.39, 0) > f.height(0, 0));
  assert.equal(f.height(0, 0.2), -1);
});

test('a soft line goes through its points, a closed one comes back', () => {
  const p: Spot[] = [[0, 0], [1, 0.5], [2, -0.3], [3, 0]], open = soft(p, false, 5), round = soft(p, true, 5);
  assert.equal(open.length, 16);
  assert.equal(round.length, 20);
  p.forEach(([x, y], i) => { near(open[i * 5][0], x, 1e-9); near(open[i * 5][1], y, 1e-9); near(round[i * 5][0], x, 1e-9); });
});
