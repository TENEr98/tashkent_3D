import assert from 'node:assert/strict';
import { test } from 'node:test';
import { plain } from './plain.ts';

const run = (code: string) => (new Function(`return ${code}`)() as () => unknown)();
/** Says the same before and after, and the lists are gone. */
function same(body: string) {
  const code = `(() => { ${body} })`, after = plain(code);
  assert.ok(!/\]\s*=\s*\[/.test(after), after);
  assert.deepEqual(run(after), run(code), after);
  return after;
}

test('pairs of names become plain variables', () => {
  assert.equal(plain('const [x, z] = [a + 1, b(2)];'), 'const x = a + 1, z = b(2);');
  same('const [a, b] = [1, 2]; return a * 10 + b;');
  same('let r = 0; for (let [i, j] = [0, 10]; i < j; i++) r += j - i; return r;');
  same('const [a, b] = [[1, 2], x => { const [p, q] = [x, x * 2]; return p + q; }]; return [a, b(4)];');
});

test('everything is counted before anything is written', () => {
  same('let a = 1, b = 2; [a, b] = [b, a]; return [a, b];');
  same('const list = [5, 6, 7]; let i = 0, j = 2; [list[i], list[j]] = [list[j], list[i]]; return list;');
  same('let low = 9, high = -9; for (const v of [3, 4, 1]) [low, high] = [Math.min(low, v), Math.max(high, v)]; return [low, high];');
  same('let a = 1, b = 1; if (a) [a, b] = [a + b, a]; else [a, b] = [0, 0]; return [a, b];');
  // The index is moved by the first value and read by the place.
  same('const list = [0, 0, 0]; let i = 0; [list[i], list[i + 1]] = [++i, ++i]; return [list, i];');
  // One exchange inside another.
  same('let a = 1, b = 2, f; [a, f] = [b, () => { let p = 1, q = 2; [p, q] = [q, p]; return p * 10 + q; }]; return [a, f()];');
});

test('what means something else stays as it is', () => {
  for (const code of ['const [a, b] = list;', 'const [a, ...rest] = [1, 2, 3];', 'const [a = 5] = [undefined];', 'const [a, b] = [...list, 1];', 'const [a] = [1, 2];', 'const [, b] = [1, 2];', 'var a = 1; var [a, b] = [2, a];', 'x = ([a, b] = [b, a]);', 'for (const [a, b] of [[1, 2]]) f(a, b);', 'const { a } = { a: 1 };'])
    assert.equal(plain(code), code);
});

test('distances are plain roots', () => {
  const code = 'export const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) + Math.hypot(1, 2, Math.hypot(3, 4)) + Math.hypot(...a.all) + Math.hypot(5);', after = plain(code);
  assert.equal(after.match(/Math\.hypot/g)!.length, 2);
  const far = new Function(`${after.replace('export const far =', 'return')}`.replace(/;\nfunction/, ';\nfunction'))() as (a: object, b: object) => number;
  assert.ok(Math.abs(far({ x: 3, z: 0, all: [6, 8] }, { x: 0, z: 4 }) - (5 + Math.hypot(1, 2, 5) + 10 + 5)) < 1e-12);
});
