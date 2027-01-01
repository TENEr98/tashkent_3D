import type { Object3D } from 'three';

/** Call after placing an object that will not move locally. Keep world updates enabled
 *  so the first frame, a moving parent and any moving children still work as usual. */
export function stationary<T extends Object3D>(object: T): T {
  object.updateMatrix();
  object.matrixAutoUpdate = false;
  return object;
}
