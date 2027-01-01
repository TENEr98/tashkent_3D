import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Drive, Player } from './player.ts';
import { Kind } from '../types.ts';
import { obstacles } from '../ground/walk.ts';

const wall = [obstacles(0, 0, [{ p: [200, -500, 220, -500, 220, 500, 200, 500], h: 60, k: Kind.block }])]; // at x = 20 m
/** On an open road: seconds until `done`. */
function until(player: Player, car: Drive, done: (p: Player) => boolean, most = 200) {
  let t = 0;
  for (; !done(player) && t < most; t += 0.02) player.step('drive', 0.02, [], [], car);
  return t;
}
function go(mode: 'walk' | 'drive', seconds: number, setup: (p: Player) => void) {
  const player = new Player();
  setup(player);
  for (let t = 0; t < seconds; t += 0.02) player.step(mode, 0.02, wall, []);
  return player.body;
}

test('walks up to a wall and slides along it', () => {
  const body = go('walk', 10, p => {
    p.body.heading = Math.PI / 4;
    p.held.add('up');
  });
  assert.ok(body.x > 19 && body.x < 20 && body.z > 20);
});

test('a car accelerates, turns right towards south when heading east, and does not pass a wall', () => {
  assert.ok(go('drive', 2.5, p => p.held.add('up')).x > 5);
  assert.ok(go('drive', 2.5, p => p.held.add('up').add('right')).z > 0.5);
  assert.ok(go('drive', 12, p => p.held.add('up')).x < 18.5);
});

test('every car pulls and runs as its catalogue says', () => {
  for (const car of [{ top: 144, brisk: 17 }, { top: 169, brisk: 11.7 }, { top: 210, brisk: 5.9 }, { top: 115, brisk: 24.5 }]) {
    const player = new Player();
    player.held.add('up');
    const hundred = until(player, car, p => p.body.speed >= 100 / 3.6);
    assert.ok(Math.abs(hundred - car.brisk) < car.brisk * 0.03, `${car.top}: a hundred in ${hundred.toFixed(1)} s`);
    until(player, car, () => false, 120);
    assert.ok(player.body.speed * 3.6 <= car.top && player.body.speed * 3.6 > car.top * 0.98, `${car.top}: ${player.body.speed * 3.6}`);
  }
});

test('the brake stops a car as a brake does, neither like a wall nor like a hill, and holds it', () => {
  const player = new Player();
  const stop = (speed: number, command: 'brake' | 'down') => {
    Object.assign(player.body, { x: 0, z: 0, speed: speed / 3.6, heading: 0 });
    player.held = new Set([command]);
    player.foot = 0;
    let [before, hardest] = [player.body.speed, 0];
    until(player, {}, p => { hardest = Math.max(hardest, (before - p.body.speed) / 0.02); before = p.body.speed; return p.body.speed <= 0.01; });
    return { metres: player.body.x, hardest };
  };
  // Catalogues give about 14 metres from fifty for the best tyres, and the foot has to get to the pedal.
  const [full, soft] = [stop(60, 'brake'), stop(60, 'down')];
  assert.ok(full.metres > 17 && full.metres < 26 && full.hardest < 8.2, `${full.metres} m, ${full.hardest} m/s²`);
  assert.ok(soft.metres > 35 && soft.metres < 60 && soft.hardest < 3.5, `${soft.metres} m`);
  const { x } = player.body;
  player.held = new Set(['brake', 'up']);
  until(player, {}, () => false, 2);
  assert.ok(Math.abs(player.body.x - x) < 0.05, 'the brake is stronger than the engine');
  player.held = new Set(['down']);
  until(player, {}, () => false, 3);
  assert.ok(player.body.speed < -1, 'held on, S goes backwards');
});

test('a fast car does not fly through a wall between two frames', () => {
  const player = new Player();
  Object.assign(player.body, { speed: 58 });
  player.held.add('up');
  for (let t = 0; t < 3; t += 0.1) player.step('drive', 0.1, wall, [], { top: 210, brisk: 6 });
  assert.ok(player.body.x < 20 && player.crashes > 0);
});

test('cars touch where their bodies are: one passes in the next lane and stops at the bumper ahead', () => {
  const drive = (other: { x: number; z: number; long?: number; wide?: number }) => {
    const player = new Player();
    Object.assign(player.body, { speed: 12 });
    player.held.add('up');
    for (let t = 0; t < 4; t += 0.02) player.step('drive', 0.02, [], [{ heading: 0, speed: 0, ...other }], { size: [4.5, 1.5, 1.8] });
    return player;
  };
  const beside = drive({ x: 25, z: 2.2 });
  assert.ok(beside.crashes === 0 && beside.body.x > 50, 'a lane is wide enough for two');
  const behind = drive({ x: 25, z: 0 });
  assert.ok(behind.crashes > 0 && behind.body.x < 25 - 4.5 && behind.body.x > 25 - 8, `${behind.body.x}`);
  const bus = drive({ x: 25, z: 2.0, long: 3.6, wide: 1.25 });
  assert.ok(bus.crashes > 0, 'a bus is wider');
  // Somebody has run into the visitor: out of it they can drive away.
  for (const at of [-3, 0.3, 2]) {
    const player = new Player();
    player.held.add('up');
    for (let t = 0; t < 4; t += 0.02) player.step('drive', 0.02, [], [{ x: at, z: 0.7, heading: 0, speed: 0 }]);
    assert.ok(player.body.x > 8, `from ${at} m: ${player.body.x}`);
  }
});
