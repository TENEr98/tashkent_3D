import assert from 'node:assert/strict';
import { test } from 'node:test';
import { embedCode } from './embed.ts';

test('the code is one frame, and a view with quotes or brackets does not break it', () => {
  const code = embedCode('https://view-tashkent3d.uz', '1,2,3,4,5"><script>alert(1)</script>', 600, 400);
  assert.equal(code.split('<iframe').length, 2);
  assert.ok(!code.includes('<script'));
  assert.ok(code.startsWith('<iframe src="https://view-tashkent3d.uz/?embed#1,2,3,4,5&quot;&gt;&lt;script&gt;'));
  assert.match(code, / width="600" height="400" title="[^"]+" loading="lazy" allow="fullscreen"><\/iframe>$/);
});

test('a plain view is written as it is', () => {
  assert.equal(
    embedCode('https://view-tashkent3d.uz', '-3405,-2839,-3315,40,-2749', 600, 400),
    '<iframe src="https://view-tashkent3d.uz/?embed#-3405,-2839,-3315,40,-2749" width="600" height="400" title="Живой Ташкент: трёхмерная модель города" loading="lazy" allow="fullscreen"></iframe>',
  );
});
