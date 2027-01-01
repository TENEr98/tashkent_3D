import assert from 'node:assert/strict';
import { test } from 'node:test';
import { block, StationKit, toward, net } from '../../engine/metro/kit.ts';
import { lit } from '../../engine/metro/light.ts';
import { work } from './light.ts';

test('past the last bay the floor goes on with the light of the bay, no seam is seen', async () => {
  const k = new StationKit();
  k.room([-15, 0, -3], [15, 4, 3]);
  const stone = k.skin('Stone', { rough: 0.5 }), lamp = k.skin('Glow', { rough: 1, glow: 20 }), floor = (x0: number, x1: number) => toward(net(8, 6, (i, j) => [x0 + ((x1 - x0) * i) / 8, 0, j - 3, i, j]), [0, 1, 0]);
  // Three bays of six metres with a lamp in each, and three metres more at either end without one.
  k.add('bay', stone, floor(-3, 3)).add('bay', lamp, block([-0.5, 3, -0.5], [0.5, 3.1, 0.5], { bare: 'y+' }));
  for (const s of [1, -1]) k.add('hall', stone, s > 0 ? floor(9, 12) : floor(-12, -9));
  const scene = k.done({ step: 6, count: 3, half: 12 }), { light } = await work(scene, { rays: 64, lamps: 32 }), at = new Map<string, number>();
  let from = 0;
  for (const { geometry, material, parent } of lit(scene)) {
    const p = geometry.getAttribute('position');
    for (let i = 0; i < p.count; i++) if (material === stone) at.set(`${parent!.name} ${p.getX(i).toFixed(2)} ${p.getZ(i).toFixed(2)}`, light[(from + i) * 3 + 1]);
    from += p.count;
  }
  for (let z = -3; z <= 3; z++) {
    const [bay, hall, last] = ['bay 3.00', 'hall 9.00', 'hall 12.00'].map(s => at.get(`${s} ${z.toFixed(2)}`)!);
    assert.ok(Math.abs(hall / bay - 1) < 0.01, `z = ${z}: ${bay} and ${hall}`);
    if (!z) assert.ok(last < hall * 0.8, 'the end of the hall keeps its own light');
  }
});
