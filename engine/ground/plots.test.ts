import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Mesh, Vector3 } from 'three';
import { finish } from './kit.ts';
import { type Plot, Plots } from './plots.ts';

test('what is near is built, the nearest first, and what is left behind is taken away', () => {
  const plot = (x: number): Plot => ({ x, z: 0, far: 100, lamps: [], *build() { yield; return new Mesh(); } });
  const [here, there, away] = [plot(10), plot(60), plot(500)], log: string[] = [];
  const plots = new Plots((p, stands) => log.push(`${stands ? '+' : '-'}${p.x}`));
  plots.set('0_0', [away, there, here]);
  for (let next = plots.next(new Vector3(0, 2, 0)); next; next = plots.next(new Vector3(0, 2, 0))) finish(plots.build(next));
  assert.deepEqual(log, ['+10', '+60']);
  assert.equal(plots.next(new Vector3(0, 2, 0)), null);
  assert.equal(plots.next(new Vector3(500, 2, 0), 1), null, 'something else is nearer');
  assert.deepEqual(log, ['+10', '+60', '-10', '-60']);
  assert.equal(plots.next(new Vector3(500, 200, 0)), null, 'too high above it');
  const job = plots.build(away);
  job.next();
  plots.set('0_0', []);
  finish(job);
  assert.equal(plots.group.children.length, 0, 'its square has gone while it was being built');
});
