import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { Transport } from '../../engine/types.ts';
import type { Pt } from './geo.ts';
import { aloft, hallIn, HEIGHT, SLOPE, type Track } from './metro.ts';

const straight = (...x: number[]) => x.map((v): Pt => [v, 0]);

test('the track climbs out of the tunnel to the viaduct no steeper than a train can', () => {
  const kinds: Track[] = ['tunnel', 'tunnel', 'ground', 'bridge', 'bridge'];
  const [piece, ...more] = aloft(straight(0, 500, 560, 800, 3000), kinds);
  assert.equal(more.length, 0);
  assert.equal(piece.y[0], 0);
  assert.equal(piece.y.at(-1), HEIGHT);
  assert.ok(piece.p[0][0] >= 500, 'nothing is drawn over the tunnel');
  for (let i = 1; i < piece.p.length; i++) assert.ok(Math.abs(piece.y[i] - piece.y[i - 1]) <= SLOPE * (piece.p[i][0] - piece.p[i - 1][0]) + 1e-9);
  assert.deepEqual(aloft(straight(0, 100), ['tunnel', 'tunnel']), []);
});

test('the building the track runs through is a station, a house beside it is not', () => {
  const pieces = [{ p: straight(0, 1000) }];
  const box = (x: number, z: number, l: number, w: number): Pt[] => [[x - l / 2, z - w / 2], [x + l / 2, z - w / 2], [x + l / 2, z + w / 2], [x - l / 2, z + w / 2]];
  const hall = hallIn(box(400, 2, 110, 18), pieces)!;
  assert.ok(Math.abs(hall.p[0] - 400) < 2 && hall.p[1] === 0 && Math.abs(hall.length - 110) < 5);
  assert.equal(hallIn(box(400, 40, 110, 18), pieces), null);
  assert.equal(hallIn(box(400, 0, 20, 18), pieces), null, 'a kiosk under the viaduct');
});

test('every station of the viaduct has its hall on the track, and every station of the city a way in from the street', () => {
  const { metro, entrances } = JSON.parse(readFileSync(new URL('../../frontend/public/city/transport.json', import.meta.url), 'utf8')) as Transport;
  let high = 0;
  for (const { name, stops, raised = [], halls = [] } of metro) {
    for (let i = 0; i < halls.length; i += 4) {
      high++;
      assert.ok(raised.some(({ p }) => p.some((_, j) => j % 2 === 0 && Math.hypot(p[j] / 10 - halls[i], p[j + 1] / 10 - halls[i + 1]) < 30)), `${name}: hall ${i / 4}`);
      assert.ok(halls[i + 3] >= 60 && halls[i + 3] <= 140, `${name}: ${halls[i + 3]} m`);
    }
    for (const [station, x, z] of stops) {
      const near = Math.min(...Array.from({ length: entrances.length / 3 }, (_, i) => Math.hypot(entrances[i * 3] - x, entrances[i * 3 + 1] - z)));
      assert.ok(near < 260, `${station}: ${near.toFixed(0)} m to the nearest entrance`);
    }
  }
  assert.equal(high, 18, 'thirteen of the ring and five of the south; Technopark stands on the ground');
});
