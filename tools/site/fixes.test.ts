import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fixesOf } from './fixes.ts';

test('only closed issues with a view are fixes, newest first, and no name is kept', () => {
  const fixes = fixesOf([
    { title: 'Яма у моста', body: 'Смотрите https://view-tashkent3d.uz/#4,25,94,40,355 — тут', closed_at: '2026-12-02T10:00:00Z', html_url: 'https://github.com/x/1', user: { login: 'someone' } } as never,
    { title: 'Без места', body: 'Просто текст', closed_at: '2026-12-05T10:00:00Z', html_url: 'https://github.com/x/2' },
    { title: 'Открытая', body: '#1,2,3,4,5', closed_at: null, html_url: 'https://github.com/x/3' },
    { title: 'Пулл-реквест', body: '#1,2,3,4,5', closed_at: '2026-12-06T10:00:00Z', html_url: 'https://github.com/x/4', pull_request: {} },
    { title: 'Светофор', body: '#-3405,-2839,-3315,40,-2749', closed_at: '2026-12-10T08:00:00Z', html_url: 'https://github.com/x/5' },
  ]);
  assert.deepEqual(fixes, [
    { date: '2026-12-10', what: 'Светофор', view: '-3405,-2839,-3315,40,-2749', issue: 'https://github.com/x/5' },
    { date: '2026-12-02', what: 'Яма у моста', view: '4,25,94,40,355', issue: 'https://github.com/x/1' },
  ]);
  assert.ok(!JSON.stringify(fixes).includes('someone'));
});
