import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Block, sunMinutes } from './shade.ts';
import { open } from '../../engine/city.ts';
import { tashkent } from '../../tashkent/index.ts';

open(tashkent);

const tower = (x: number, z: number, height: number): Block => ({ ring: [[x - 20, z - 10], [x + 20, z - 10], [x + 20, z + 10], [x - 20, z + 10]], height });
const window = { x: 0, y: 5, z: 0 };

test('an open window gets the whole day, longer in June than in December', () => {
  const [june, december] = [sunMinutes(window, '2026-06-21', []), sunMinutes(window, '2026-12-21', [])];
  assert.ok(june > 14 * 60 && june < 15 * 60, String(june));
  assert.ok(december > 8.3 * 60 && december < 9.3 * 60, String(december));
});

test('a tower to the south takes winter sun, one to the north takes none, a low one far away takes little', () => {
  const open = sunMinutes(window, '2026-12-21', []);
  assert.ok(sunMinutes(window, '2026-12-21', [tower(0, 40, 60)]) < open - 90);
  assert.equal(sunMinutes(window, '2026-12-21', [tower(0, -40, 60)]), open);
  assert.ok(sunMinutes(window, '2026-06-21', [tower(0, 200, 12)]) >= sunMinutes(window, '2026-06-21', []) - 10);
});
