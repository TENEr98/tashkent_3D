import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BoxGeometry, type InstancedMesh, MeshBasicMaterial, Vector3 } from 'three';
import { Dressing } from './dressing.ts';
import { finish } from './kit.ts';

test('small things are drawn near the viewer, big ones from further away, and the height counts', () => {
  const model = (reach: number) => ({ make: () => new BoxGeometry(), reach });
  const dressing = new Dressing({ cup: model(0.1), shed: { ...model(3), leaves: () => new BoxGeometry() } }, () => 0, new MeshBasicMaterial(), new MeshBasicMaterial());
  const things = [['cup', 0], ['cup', 400], ['shed', 400]].map(([kind, x]) => ({ kind: String(kind), x: Number(x), z: 0, angle: 0 }));
  finish(dressing.prepare(things));
  dressing.add('0_0', things);
  const shown = (x: number, height: number) => {
    dressing.update(new Vector3(x, height, 0));
    return (dressing.group.children as InstancedMesh[]).filter(m => m.visible).map(m => m.count).join();
  };
  assert.equal(shown(0, 2), '1,1,1', 'a cup and a shed with its leaves');
  assert.equal(shown(390, 2), '1,1,1');
  assert.equal(shown(0, 300), '1,1', 'from high above only the shed');
  assert.equal(shown(0, 700), '');
  assert.equal(dressing.update(new Vector3(5, 700, 0)), false, 'nothing is picked anew within a few steps');
  dressing.remove('0_0');
  assert.equal(shown(0, 2), '');
});
