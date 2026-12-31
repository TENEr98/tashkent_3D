import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Kind } from '../types.ts';
import { leafy, treeAt, walled } from './sight.ts';

const corner = [1000, -2000] as const;
const at = (x: number, y: number, z: number) => ({ x: 1000 + x, y, z: -2000 + z });
/** Thirty metres square and nine high, with a courtyard in the middle; and a tower part that begins at twenty metres. */
const yard = { p: [0, 0, 300, 0, 300, 300, 0, 300], o: [[100, 100, 200, 100, 200, 200, 100, 200]], h: 90, k: Kind.block };
const upper = { p: [500, 0, 600, 0, 600, 100, 500, 100], m: 200, h: 400, k: Kind.tower };
const hidden = (a: ReturnType<typeof at>, b: ReturnType<typeof at>) => walled([yard, upper], corner, a, b);

test('a house hides what is behind it, not what is beside, above or in its courtyard', () => {
  assert.equal(hidden(at(-10, 2, 15), at(40, 2, 15)), true, 'through it');
  assert.equal(hidden(at(-10, 2, -5), at(40, 2, -5)), false, 'along it');
  assert.equal(hidden(at(-10, 12, 15), at(40, 12, 15)), false, 'over the roof');
  assert.equal(hidden(at(-10, 30, 15), at(40, 2, 15)), true, 'down through the roof');
  assert.equal(hidden(at(11, 2, 15), at(19, 2, 15)), false, 'across the courtyard');
  assert.equal(hidden(at(15, 2, 15), at(15, 60, 15)), false, 'straight up out of the courtyard');
  assert.equal(hidden(at(5, 2, 15), at(5, 2, 15)), true, 'a camera inside the wall');
  assert.equal(hidden(at(5, 9.5, 15), at(5, 9.5, 15)), false, 'a camera on the roof');
});
test('one sees under what begins high above the ground, and not through it', () => {
  assert.equal(hidden(at(45, 2, 5), at(65, 2, 5)), false);
  assert.equal(hidden(at(45, 30, 5), at(65, 30, 5)), true);
});
test('a tree hides with its crown, not with its trunk', () => {
  const trees = [100, 100];
  const { height } = treeAt(100, 100);
  assert.equal(leafy(trees, corner, at(0, height * 0.6, 10), at(20, height * 0.6, 10)), true);
  assert.equal(leafy(trees, corner, at(0, 1, 10), at(20, 1, 10)), false, 'under it');
  assert.equal(leafy(trees, corner, at(0, height * 0.6, 16), at(20, height * 0.6, 16)), false, 'past it');
  assert.equal(leafy(trees, corner, at(0, height * 0.6, 10), at(5, height * 0.6, 10)), false, 'before it');
});
