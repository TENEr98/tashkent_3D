import * as THREE from 'three';

/** For fixed batches of cell geometry only. A long road or flat block can miss the
 * entire picture while its sphere still fills it. Check the actual vertex bounds
 * after the usual sphere test, in the view supplied by the renderer (including shadows).
 * Leave depth clipping to the existing test and the logarithmic depth shader. */
export function cellBounds<T extends THREE.Mesh>(mesh: T, x: number, z: number): T {
  const { geometry } = mesh;
  let bounds: THREE.Box3 | undefined;
  mesh.intersectsFrustum = view => {
    if (!view.intersectsObject(mesh)) return false;
    if (!(view instanceof THREE.Frustum)) return true;
    if (!bounds) {
      if (!geometry.boundingBox) {
        if (!geometry.getAttribute('position')?.array.length) return true;
        geometry.computeBoundingBox();
      }
      bounds = geometry.boundingBox!.clone().translate(new THREE.Vector3(x, 0, z)).expandByScalar(1);
    }
    const { min, max } = bounds;
    for (let i = 0; i < 4; i++) {
      const { normal: n, constant } = view.planes[i];
      const distance = n.x * (n.x < 0 ? min.x : max.x) + n.y * (n.y < 0 ? min.y : max.y) + n.z * (n.z < 0 ? min.z : max.z) + constant;
      if (distance < 0) return false;
    }
    return true;
  };
  return mesh;
}
