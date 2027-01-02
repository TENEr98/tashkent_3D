import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CREDIT, fovOf, mmOf, photoSize, recolour, STYLES, svgColours, transparency, words } from './photo.ts';

const colours = (id: string) => STYLES.find(s => s[0] === id)![2]!;

test('the styles change the colours and keep the transparency', () => {
  const dot = new Uint8ClampedArray([200, 100, 50, 255]);
  recolour(dot, colours('bw'));
  assert.deepEqual([...dot], [124, 124, 124, 255]);
  const warm = new Uint8ClampedArray([128, 128, 128, 9]);
  recolour(warm, colours('warm'));
  assert.ok(warm[0] > warm[1] && warm[1] > warm[2] && warm[3] === 9);
  assert.equal(svgColours(colours('bw')).split(' ').length, 20);
});

test('over black and over white tell what is transparent', () => {
  const black = new Uint8ClampedArray([0, 0, 0, 255, 100, 100, 100, 255, 50, 50, 50, 255]);
  transparency(black, new Uint8ClampedArray([255, 255, 255, 255, 100, 100, 100, 255, 177, 177, 177, 255]));
  assert.deepEqual([...black], [0, 0, 0, 0, 100, 100, 100, 255, 100, 100, 100, 128]);
});

test('a photograph is big enough for a computer and shaped like the window', () => {
  for (const [w, h] of [[1400, 900], [1920, 1080], [3440, 1440], [1000, 900]]) {
    const [pw, ph] = photoSize(w, h, false);
    assert.ok(pw >= 2560 && ph >= 1440, `${pw}×${ph}`);
  }
  assert.deepEqual(photoSize(1920, 1080, false), [2560, 1440]);
  assert.deepEqual(photoSize(390, 844, true), [1183, 2560]);
});

test('the words of the card and the sources', () => {
  assert.equal(words('  Привет   из \n Ташкента '), 'Привет из Ташкента');
  assert.equal(words('я'.repeat(100)).length, 60);
  assert.match(CREDIT, /© OpenStreetMap contributors · Open-Meteo/);
  assert.equal(mmOf(fovOf(85)), 85);
  assert.equal(mmOf(45), 29);
});
