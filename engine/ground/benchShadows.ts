/** Contact shadows are only drawn when the target is near and the object is near it. */
export const CONTACT_VIEW = 420;
export const CONTACT_RADIUS = 170;
const STEP = 100;

/** Keep benches in file order: they share a limited shadow buffer with pedestrians.
 *  Include enough on all sides for the target to move STEP metres before the next search.
 *  The caller still tests the exact radius and the camera frustum every frame. */
export function benchShadows(benches: number[]) {
  const near: number[] = [];
  let lastX = Infinity, lastZ = Infinity;
  return ({ x, z, distance }: { x: number; z: number; distance: number }) => {
    if (distance >= CONTACT_VIEW) return;
    if (Math.abs(x - lastX) > STEP || Math.abs(z - lastZ) > STEP) {
      lastX = x;
      lastZ = z;
      near.length = 0;
      for (let i = 0; i < benches.length; i += 4) {
        if (Math.abs(benches[i] - x) > CONTACT_RADIUS + STEP || Math.abs(benches[i + 1] - z) > CONTACT_RADIUS + STEP) continue;
        near.push(benches[i], benches[i + 1], (benches[i + 2] * Math.PI) / 180);
      }
    }
    return near;
  };
}
