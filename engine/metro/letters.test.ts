import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { words } from './letters.ts';

test('every station can be written on its wall, in both alphabets', () => {
  const { metro } = JSON.parse(readFileSync(new URL('../../frontend/public/city/transport.json', import.meta.url), 'utf8')) as { metro: { stops: [string][] }[] };
  for (const [name] of metro.flatMap(l => l.stops)) assert.ok(words(name.toUpperCase().replaceAll('Ё', 'Е'), { high: 0.3 }).long > 0.5, name);
  for (const name of ['КОСМОНАВТЛАР', "O'ZBEKISTON", 'ЎЗБЕКИСТОН', 'ҒАФУР ҒУЛОМ', 'ХАЛҚЛАР ДЎСТЛИГИ', 'ҲАМИД ОЛИМЖОН', 'QIPCHOQ', 'MASHINASOZLAR']) {
    const { shape, long } = words(name, { high: 0.3, pitch: 0.5 }), p = shape.getAttribute('position');
    assert.ok(Math.abs(long - 0.5 * ([...name].length - 1)) < 1e-9);
    for (let i = 0; i < p.count; i++) assert.ok(p.getY(i) > -0.08 && p.getY(i) < 0.46 && Math.abs(p.getX(i)) < long / 2 + 0.35, `${name}: ${p.getX(i)}, ${p.getY(i)}`);
  }
});
