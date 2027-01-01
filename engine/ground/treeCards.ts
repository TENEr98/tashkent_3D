import * as THREE from 'three';
import type { Grove } from './planting.ts';

/** CARD_PLACE tests each midpoint against the four sides with a margin of one tree height
 * in camera space. Normalising a side plane can only shrink that margin. Keep a further
 * metre for float roundoff and leave the near and far planes to the shader. */
export function treeCards(card: THREE.InstancedBufferGeometry, { spots, looks }: Grove, x: number, z: number, shapes: THREE.Vector3[]) {
  const world = spots.slice();
  const box = new THREE.Box3();
  const point = new THREE.Vector3();
  for (let i = 0; i < world.length; i += 4) {
    world[i] += x;
    world[i + 1] += z;
    const h = shapes[looks[i + 1]].y * world[i + 3];
    box.expandByPoint(point.set(world[i] - h, -h / 2, world[i + 1] - h));
    box.expandByPoint(point.set(world[i] + h, 1.5 * h, world[i + 1] + h));
  }
  box.expandByScalar(1);
  card.setAttribute('spot', new THREE.InstancedBufferAttribute(world, 4));
  card.setAttribute('look', new THREE.InstancedBufferAttribute(looks, 4, true));
  card.instanceCount = looks.length / 4;
  return ({ planes }: THREE.Frustum) => {
    for (let i = 0; i < 4; i++) {
      const { normal } = planes[i];
      point.set(normal.x < 0 ? box.min.x : box.max.x, normal.y < 0 ? box.min.y : box.max.y, normal.z < 0 ? box.min.z : box.max.z);
      if (planes[i].distanceToPoint(point) < 0) return false;
    }
    return true;
  };
}
