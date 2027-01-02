// The way in the shade and the round walk on the real city.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { before, test } from 'node:test';
import { Walkways } from '../../engine/traffic/route.ts';
import { Shade, shadedWay } from '../../engine/traffic/shade.ts';
import { stroll, type Thing } from '../../engine/traffic/stroll.ts';
import { open } from '../../engine/city.ts';
import { sunVector } from '../../engine/sky/sun.ts';
import { tashkent } from '../../frontend/tashkent/index.ts';
import { cellsAround, thingsOf } from '../../frontend/src/shared/lib/around.ts';
import { pace } from '../pace.ts';

const read = (file: string) => JSON.parse(readFileSync(new URL(`../../frontend/public/city/${file}.json`, import.meta.url), 'utf8'));
let ways: Walkways;
before(() => {
  open(tashkent);
  ways = new Walkways(read('walk'));
  ways.find({ x: 0, z: 0 }, { x: 100, z: 100 }, 'feet');
});
const overview = read('overview'), index = read('index');
const around = (x: number, z: number, reach: number) => cellsAround(index.cells, x, z, reach).map(key => [key, read(key)] as const).flatMap(([key, cell]): [string, object][] => [[key, cell], [key, overview[key] ?? {}]]);

const HOMES = [{ x: -3600, z: -1650 }, { x: 300, z: -5500 }, { x: -7950, z: 3540 }];

test('two kilometres in the shade: no less of it than on the ordinary way, not much longer, found in two seconds', () => {
  const slower = pace();
  for (const from of HOMES) {
    const to = { x: from.x + 1400, z: from.z + 1200 };
    const cells = around(from.x + 700, from.z + 600, 1300);
    const start = process.cpuUsage();
    const found = shadedWay(ways, new Shade(cells, sunVector('2026-07-15', 16)), from, to)!;
    const { user, system } = process.cpuUsage(start);
    assert.ok((user + system) / 1e6 < 2 * slower, `${(user + system) / 1e6} s, the core is ${slower.toFixed(1)} times slower than usual`);
    assert.ok(found.cool.shade >= found.short.shade, `${found.cool.shade} < ${found.short.shade}`);
    assert.ok(found.cool.length <= found.short.length * 1.3, `${found.cool.length} for ${found.short.length}`);
  }
});

test('a walk of half an hour and of an hour comes back, takes so long to a tenth and is no sunnier than the others', () => {
  for (const from of HOMES) for (const minutes of [30, 60]) {
    const cells = around(from.x, from.z, minutes * 30);
    const things: Thing[] = thingsOf(cells, read('transport'), from);
    const ring = stroll(ways, new Shade(cells, sunVector('2026-07-15', 16)), from, minutes, things)!;
    const wanted = (minutes * 4500) / 60;
    assert.ok(Math.abs(ring.length - wanted) <= wanted * 0.1, `${minutes} min: ${ring.length} m`);
    assert.ok(ring.shade >= ring.mean - 1e-9, `${ring.shade} < ${ring.mean}`);
    const p = ring.points;
    assert.ok(Math.hypot(p[0] - p.at(-2)!, p[1] - p.at(-1)!) < 0.1, 'back where it began');
  }
});
