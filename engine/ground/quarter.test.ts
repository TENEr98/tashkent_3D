import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type * as THREE from 'three';
import { BARE, type Cell } from '../types.ts';
import { handOver } from './handOver.ts';
import { Masons, packed, unpacked } from './masons.ts';
import { lanes, quarter, trims } from './quarter.ts';

const cell: Cell = { ...BARE, ...JSON.parse(readFileSync(new URL('../../frontend/public/city/0_0.json', import.meta.url), 'utf8')) };
const { marks } = JSON.parse(readFileSync(new URL('../../frontend/public/city/far/0_0.json', import.meta.url), 'utf8'));
const numbers = (g: THREE.BufferGeometry) => Object.fromEntries([...Object.entries(g.attributes), ['index', g.index] as const].filter(([, a]) => a).map(([name, a]) => [name, Array.from({ length: a!.count * a!.itemSize }, (_, i) => a!.getComponent(Math.floor(i / a!.itemSize), i % a!.itemSize))]));

test('a square is the same whether it is built here or comes from another thread', async () => {
  const parts = quarter(structuredClone(cell), structuredClone(cell.buildings)), sent = quarter(cell, cell.buildings).map(part => structuredClone(packed(part, []))).map(unpacked);
  assert.ok(parts.length > 15, `${parts.length} parts`);
  assert.deepEqual(sent.map(p => [p.look, p.order, !!p.solid]), parts.map(p => [p.look, p.order, !!p.solid]));
  parts.forEach((part, i) => {
    handOver(part.geometry, { seams: part.houses?.starts });
    assert.deepEqual(numbers(sent[i].geometry), numbers(part.geometry), part.look);
    assert.deepEqual(sent[i].geometry.boundingBox, part.geometry.boundingBox);
    assert.deepEqual(sent[i].houses, part.houses);
  });
  // Where there are no threads the work is done on the spot.
  const alone = await new Masons(4, []).quarter(cell, cell.buildings);
  assert.deepEqual(alone.map(p => p.look), parts.map(p => p.look));
});
test('every house given stands in one of the walls, and the walls know where it begins', () => {
  const houses = cell.buildings.slice(0, 60), walls = quarter(cell, houses).filter(p => p.houses);
  assert.deepEqual(walls.flatMap(p => p.houses!.which).sort((a, b) => a - b), houses.map((_, i) => i));
  for (const { geometry, houses: { starts, which } = { starts: [], which: [] } } of walls) {
    assert.equal(starts.length, which.length);
    assert.ok(starts.every((s, i) => s >= (starts[i - 1] ?? 0) && s <= geometry.getAttribute('position').count));
  }
});
test('looks without pictures travel without places on them, lane lines lie on the ground and on bridges', () => {
  const [part] = quarter(cell, cell.buildings).filter(p => p.look === 'concrete');
  assert.ok(!packed(part, ['concrete']).numbers.some(n => n.name === 'uv'));
  const lines = (Object.values(marks) as Cell['boards'][]).flatMap(list => lanes(list as never));
  assert.ok(lines.length > 4 && lines.every(p => (p.look === 'paint' || p.look === 'dashes') && (p.order === -9 || p.order === 1)));
});
test('what hangs on houses comes with the ground at their feet and the light of their doors', async () => {
  const [trim, foot] = await new Masons(0, []).trims(cell.buildings.slice(0, 80), cell.buildings);
  assert.deepEqual([trim.look, trim.solid, foot.look], ['trim', true, 'foot']);
  assert.ok(foot.lights!.length > 30 && foot.lights!.length % 3 === 0);
  assert.equal(trims(cell.buildings).length, 1);
});
