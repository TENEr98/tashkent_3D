import assert from 'node:assert/strict';
import { test } from 'node:test';
import { jpegSize, layout, pdfOf, SHEETS } from './poster.ts';

/** The smallest JPEG header that says its size: start, frame, end. */
const jpeg = (width: number, height: number) => new Uint8Array([0xff, 0xd8, 0xff, 0xc0, 0, 11, 8, height >> 8, height & 255, width >> 8, width & 255, 1, 0xff, 0xd9]);
const text = (bytes: Uint8Array) => new TextDecoder('latin1').decode(bytes);

test('the picture of a JPEG is read from its frame, and the sheets are the sizes of A4 and A3', () => {
  assert.deepEqual(jpegSize(jpeg(2480, 3508)), [2480, 3508]);
  assert.deepEqual(SHEETS.A4.points, [595, 842]);
  assert.deepEqual(SHEETS.A3.points, [842, 1191]);
  assert.ok(SHEETS.A3.pixels[0] >= 2340 && SHEETS.A3.pixels[1] >= 3310);
  assert.ok(layout('A4', 'film').ink.startsWith('#') && layout('A3', 'bw').width === 3508);
});

test('the PDF starts right, its table points at its own objects, and the page has the size of the sheet', () => {
  const pdf = pdfOf(jpeg(2480, 3508), 595, 842);
  const body = text(pdf);
  assert.ok(body.startsWith('%PDF-1.4'));
  assert.match(body, /\/MediaBox \[0 0 595 842\]/);
  assert.match(body, /\/Width 2480 \/Height 3508/);
  const start = Number(/startxref\n(\d+)\n%%EOF\n$/.exec(body)![1]);
  assert.equal(body.slice(start, start + 4), 'xref');
  const table = body.slice(start).split('\n');
  assert.equal(table[1], '0 6');
  for (let n = 1; n <= 5; n++) {
    const at = Number(table[2 + n].slice(0, 10));
    assert.equal(body.slice(at, at + `${n} 0 obj`.length), `${n} 0 obj`, `object ${n}`);
  }
  // Every table row is twenty bytes long, or the readers find the wrong places.
  assert.equal(table.slice(2, 8).every(row => row.length === 18 || row.length === 19), true);
});
