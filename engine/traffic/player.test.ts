import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Player } from './player.ts';
import { Kind } from '../types.ts';
import { obstacles } from '../ground/walk.ts';

const wall = [obstacles(0, 0, [{ p: [200, -500, 220, -500, 220, 500, 200, 500], h: 60, k: Kind.block }])]; // at x = 20 m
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
  assert.ok(go('drive', 1.5, p => p.held.add('up')).x > 5);
  assert.ok(go('drive', 1.5, p => p.held.add('up').add('right')).z > 0.5);
  assert.ok(go('drive', 8, p => p.held.add('up')).x < 18.5);
});
