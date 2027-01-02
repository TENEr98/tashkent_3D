import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { type Cell, cellKey, cellOrigin, type Mark } from '../../engine/types.ts';

const city = new URL('../../frontend/public/city/', import.meta.url);
const read = (name: string) => JSON.parse(readFileSync(new URL(`${name}.json`, city), 'utf8'));

test('no main road is left in the dark, bridges included', () => {
  const marks: Record<string, Mark[]> = read('marks');
  const lamps = new Map<string, number[][]>();
  /** Lamps of a square in metres of the city. */
  const around = (key: string) => {
    if (!lamps.has(key)) {
      const [ox, oz] = cellOrigin(key);
      const cell: Partial<Cell> = existsSync(new URL(`${key}.json`, city)) ? read(key) : {};
      const spots = (list: number[] = [], step: number) => Array.from({ length: list.length / step }, (_, i) => [ox + list[i * step] / 10, oz + list[i * step + 1] / 10]);
      lamps.set(key, [...spots(cell.lamps, 3), ...spots(cell.bridgeLamps, 4)]);
    }
    return lamps.get(key)!;
  };
  // Mustaqillik beside the bridge over the canal, the ring road, a flyover, the centre and the south.
  for (const key of ['1_-1', '7_0', '-3_3', '0_0', '-5_5']) {
    const [ox, oz] = cellOrigin(key);
    let [length, dark] = [0, 0];
    for (const { p, y } of marks[key] ?? []) for (let i = 2; i < p.length; i += 2) {
      if (y && Math.min(y[i / 2 - 1], y[i / 2]) < -3) continue; // underpasses have lights of their own
      const [ax, az, bx, bz] = [ox + p[i - 2] / 10, oz + p[i - 1] / 10, ox + p[i] / 10, oz + p[i + 1] / 10];
      const size = Math.hypot(bx - ax, bz - az);
      for (let s = 0; s < size; s += 15) {
        const [x, z] = [ax + ((bx - ax) * s) / size, az + ((bz - az) * s) / size];
        length += 15;
        const near = new Set([-50, 50].flatMap(dx => [-50, 50].map(dz => cellKey(x + dx, z + dz))));
        if (![...near].some(k => around(k).some(([lx, lz]) => Math.hypot(lx - x, lz - z) < 50))) dark += 15;
      }
    }
    assert.ok(dark <= length * 0.01, `${key}: ${dark} of ${length} metres without a lamp`);
  }
});
