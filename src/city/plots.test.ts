import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Mesh } from 'three';
import { finish } from './kit.ts';
import { type Plot, Plots } from './plots.ts';

test('what is near is built, the nearest first, and what is left behind is taken away', () => {
  const plot = (x: number): Plot => ({ x, z: 0, far: 100, lamps: [], *build() { yield; return new Mesh(); } });
  const [here, there, away] = [plot(10), plot(60), plot(500)], log: string[] = [];
  const plots = new Plots((p, stands) => log.push(`${stands ? '+' : '-'}${p.x}`));
  plots.set('0_0', [away, there, here]);
  for (let next = plots.next(0, 0, 2); next; next = plots.next(0, 0, 2)) finish(plots.build(next.plot));
  assert.deepEqual(log, ['+10', '+60']);
  assert.equal(plots.next(0, 0, 2), null);
  assert.equal(plots.next(500, 0, 2, 1), null, 'something else is nearer');
  assert.deepEqual(log, ['+10', '+60', '-60', '-10']);
  assert.equal(plots.next(500, 0, 200), null, 'too high above it');
  const job = plots.build(away);
  job.next();
  plots.set('0_0', []);
  finish(job);
  assert.equal(plots.group.children.length, 0, 'its square has gone while it was being built');
});
