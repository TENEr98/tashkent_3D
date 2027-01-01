import * as THREE from 'three';

/** Half the width of a visitor's shoulders, and the highest step taken without a stair, metres. */
const SHOULDERS = 0.28;
const STEP = 0.45;
/** Side of the squares in which the triangles of a floor are looked up. */
const CELL = 2;

/**
 * What one walks on in a station that comes as a model: a plain floor that is not seen, where halls and stairs may lie one above another,
 * and the things that stand on it.
 */
export class Floor {
  readonly box = new THREE.Box3();
  private cells = new Map<string, number[]>();
  private p: ArrayLike<number>;
  private posts: THREE.Box3[];

  /** `walk` has no index; `posts` are as wide as the things themselves. */
  constructor(walk: THREE.BufferGeometry, posts: THREE.Box3[] = []) {
    const position = walk.getAttribute('position') as THREE.BufferAttribute;
    this.p = position.array;
    this.posts = posts;
    this.box.setFromBufferAttribute(position);
    for (let i = 0; i < position.count; i += 3) {
      const at = (k: number) => [0, 1, 2].map(n => this.p[(i + n) * 3 + k]);
      const [x0, x1, z0, z1] = [0, 2].flatMap(k => [Math.min(...at(k)), Math.max(...at(k))]).map(v => Math.floor(v / CELL));
      for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
        const key = `${x},${z}`;
        this.cells.set(key, [...(this.cells.get(key) ?? []), i * 3]);
      }
    }
  }

  /** Every floor there, from the lowest up. */
  levels(x: number, z: number) {
    const { p } = this, found: number[] = [];
    for (const i of this.cells.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? []) {
      const [ax, az, bx, bz, cx, cz] = [p[i], p[i + 2], p[i + 3] - p[i], p[i + 5] - p[i + 2], p[i + 6] - p[i], p[i + 8] - p[i + 2]];
      const area = bx * cz - cx * bz;
      if (Math.abs(area) < 1e-9) continue;
      const s = ((x - ax) * cz - cx * (z - az)) / area, t = (bx * (z - az) - (x - ax) * bz) / area;
      if (s < -1e-6 || t < -1e-6 || s + t > 1 + 1e-6) continue;
      const y = p[i + 1] + s * (p[i + 4] - p[i + 1]) + t * (p[i + 7] - p[i + 1]);
      if (!found.some(f => Math.abs(f - y) < 0.01)) found.push(y);
    }
    return found.sort((a, b) => a - b);
  }
  /** The floor under somebody whose feet are at height `y`; null where there is none or it is too high to step on. */
  under(x: number, z: number, y: number) {
    return this.levels(x, z).findLast(f => f <= y + STEP && f > y - 1.2) ?? null;
  }
  /** Is there something in the way of somebody who stands there? */
  blocked(x: number, z: number, y: number) {
    return this.posts.some(({ min, max }) => x > min.x - SHOULDERS && x < max.x + SHOULDERS && z > min.z - SHOULDERS && z < max.z + SHOULDERS && y < max.y - 0.05 && y + 1.8 > min.y);
  }
  /** The same as `under` for somebody with shoulders: nobody stands over an edge or inside a column. */
  stand(x: number, z: number, y: number) {
    const here = this.under(x, z, y);
    if (here === null || this.blocked(x, z, here)) return null;
    for (const [dx, dz] of [[SHOULDERS, 0], [-SHOULDERS, 0], [0, SHOULDERS], [0, -SHOULDERS]]) if (this.under(x + dx, z + dz, here) === null) return null;
    return here;
  }
}
