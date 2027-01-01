import assert from 'node:assert/strict';
import { test } from 'node:test';
import { along, type Field, pages, pieces } from './mosaic.ts';

const size = 120, red: Field['tones'] = [[200, 0, 0]], blue: Field['tones'] = [[0, 0, 200]], sheet = { low: [0, 0] as [number, number], high: [0.12, 0.12] as [number, number], dense: 1000, mortar: [0, 255, 0] as [number, number, number] };
/** Two fields side by side, the seam in the middle. */
const plan = Uint8Array.from({ length: size * size }, (_, i) => (i % size < size / 2 ? 1 : 2));

test('no piece reaches over an edge, mortar lies between the fields', () => {
  const { colours } = pieces(plan, size, size, [{ tones: red, pieces: 0.02 }, { tones: blue, pieces: 0.02 }], sheet), at = (x: number, y: number) => [0, 1, 2].map(k => colours[(y * size + x) * 4 + k]);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) assert.ok(at(x, y)[x < size / 2 ? 2 : 0] < 3, `чужой цвет в ${x}, ${y}`);
    assert.ok(at(size / 2, y)[1] > 180, `нет раствора на границе в строке ${y}`);
  }
});

test('pieces lean, differ and carry the mark of their field; a field too small for a tile is one piece', () => {
  const dot = Uint8Array.from({ length: size * size }, (_, i) => (Math.hypot((i % size) - 60, Math.floor(i / size) - 60) < 9 ? 2 : 1)), { colours, slopes } = pieces(dot, size, size, [{ tones: red, pieces: 0.02 }, { tones: blue, pieces: 0.09, mark: 1 }], sheet);
  assert.ok(colours[(60 * size + 60) * 4 + 2] > 120, 'середина пуста');
  assert.equal(slopes.data[((size - 1 - 60) * size + 60) * 4 + 2], 255);
  assert.ok(new Set(Array.from({ length: size }, (_, x) => slopes.data[x * 4])).size > 3, 'кусочки лежат ровно');
});

test('along: pieces keep to their ribbon', () => {
  for (const [x, y] of along([[0, 0], [1, 0]], 0.05, { rows: 2, wide: 0.1 })) assert.ok(x >= 0 && x <= 1 && Math.abs(Math.abs(y) - 0.025) < 1e-9);
});

test('pages: one sheet for both, a new one when a page is asked for again', () => {
  let laid = 0;
  const page = pages(() => ({ colours: {} as OffscreenCanvas, slopes: { data: new Uint8Array(4).fill(++laid), width: 1, height: 1 } }));
  for (const visit of [1, 2, 3]) {
    page('colours');
    const { data } = page('slopes');
    assert.equal(data[0], visit);
    // So it goes to the hall, and is gone from here.
    structuredClone(data, { transfer: [data.buffer] });
  }
});
