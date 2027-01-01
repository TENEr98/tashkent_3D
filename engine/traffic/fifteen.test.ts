import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fifteen, FIFTEEN } from './fifteen.ts';
import { Walkways } from './route.ts';

// A straight path of four pieces, 500 m each: junctions at 0, 500, 1000, 1500 and 2000 metres.
const line = () => new Walkways([0, 1, 2, 3].map(i => ({ p: [i * 5000, 0, (i + 1) * 5000, 0], f: 0 })));

test('a piece counts the kinds of places whose quarter of an hour reaches one of its ends', () => {
  assert.equal(FIFTEEN, 1125);
  const ways = line();
  const { pieces } = fifteen(ways, { shop: [{ x: 0, z: 0 }], clinic: [{ x: 2000, z: 0 }] }, { x: 1000, z: 0 }, 5000);
  const counts = pieces.map(p => p.kinds.length);
  // The shop reaches the junctions up to 1125 m (0 to 1000 m), the clinic those from 875 m: the middle pieces see both.
  assert.deepEqual(counts, [1, 2, 2, 1]);
  assert.deepEqual(pieces[0].kinds, ['shop']);
  assert.deepEqual(pieces[3].kinds, ['clinic']);
});

test('a place with nothing of its kind around gives no kind to any piece', () => {
  const { pieces, kinds } = fifteen(line(), { park: [] as { x: number; z: number }[], school: [{ x: 0, z: 0 }] }, { x: 0, z: 0 }, 5000);
  assert.deepEqual(kinds, ['park', 'school']);
  assert.ok(pieces.every(p => !p.kinds.includes('park')));
  assert.ok(pieces.some(p => p.kinds.includes('school')));
});
