import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEVELS, NORMAL, parseGraphics } from './graphics.ts';

test('a choice comes back as it was stored, and a broken record leaves the city as usual', () => {
  for (const [name, quality] of LEVELS) assert.deepEqual(parseGraphics(JSON.stringify(quality)), quality, name);
  for (const broken of [null, '', '{', 'null', '7', '"far"', '[]']) assert.deepEqual(parseGraphics(broken), NORMAL, String(broken));
  assert.deepEqual(parseGraphics('{"shadows":false,"far":1000000,"people":"many"}'), { ...NORMAL, shadows: false });
});
