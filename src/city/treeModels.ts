import * as THREE from 'three';

/** One grown tree: branches as lines of x, y, z, radius, light of the sky; twigs with leaves on them. Metres. */
export interface Model {
  kind: number;
  height: number;
  radius: number;
  /** Where the crown begins. */
  clear: number;
  limbs: Float32Array[];
  twigs: { p: THREE.Vector3; way: THREE.Vector3; face: THREE.Vector3; size: number; fold: number; luck: number; sky: number }[];
}

/** Reads what scripts/models/trees.mjs has written. */
export function unpack(file: ArrayBuffer): Model[] {
  const length = new Uint32Array(file, 0, 1)[0];
  const head: [kind: number, height: number, radius: number, clear: number, limbs: number, twigs: number][] = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, length)));
  const body = new Int16Array(file, 4 + length);
  let at = 0;
  const byte = (v: number) => (v & 255) / 255;
  return head.map(([kind, height, radius, clear, limbCount, twigCount]) => {
    const limbs = Array.from({ length: limbCount }, () => {
      const line = new Float32Array(body[at++] * 5);
      for (let i = 0; i < line.length; i++) line[i] = body[at++] / [1000, 1000, 1000, 10_000, 255][i % 5];
      return line;
    });
    const twigs = Array.from({ length: twigCount }, () => {
      const [x, y, z, octa, turn, size, light] = body.subarray(at, (at += 7));
      const way = new THREE.Vector3(byte(octa >> 8) * 2 - 1, 0, byte(octa) * 2 - 1);
      way.y = 1 - Math.abs(way.x) - Math.abs(way.z);
      if (way.y < 0) way.set((1 - Math.abs(way.z)) * (way.x < 0 ? -1 : 1), way.y, (1 - Math.abs(way.x)) * (way.z < 0 ? -1 : 1));
      way.normalize();
      const side = new THREE.Vector3(way.z, 0, -way.x);
      if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
      return { p: new THREE.Vector3(x, y, z).divideScalar(1000), way, face: side.normalize().applyAxisAngle(way, byte(turn >> 8) * 2 * Math.PI), size: size / 1000, fold: byte(turn), luck: byte(light), sky: byte(light >> 8) };
    });
    return { kind, height, radius, clear, limbs, twigs };
  });
}

/** Sides of a branch by its radius. */
const sidesOf = (r: number, far: boolean) => (far ? (r > 0.2 ? 6 : r > 0.08 ? 4 : 3) : r > 0.2 ? 13 : r > 0.1 ? 8 : r > 0.05 ? 5 : r > 0.025 ? 4 : 3);
/** Metres of a trunk that one picture of bark covers. */
const BARK = 1.1;

/**
 * Tubes for the branches and folded kites for the twigs. `leaf`: layer of the picture, light of the sky, chance of the twig,
 * and how much this corner trembles in the wind.
 */
export function treeGeometry({ kind, height, clear, radius, limbs, twigs }: Model, far: boolean) {
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const leaf: number[] = [];
  const index: number[] = [];
  const [dir, u, v, n, p] = Array.from({ length: 5 }, () => new THREE.Vector3());
  limbs.forEach((line, number) => {
    const count = line.length / 5;
    const point = (i: number, to: THREE.Vector3) => to.fromArray(line, i * 5);
    const sides = sidesOf(line[3], far);
    const around = Math.max(1, Math.round((2 * Math.PI * line[3]) / BARK));
    const first = position.length / 3;
    u.set(1, 0, 0);
    let along = 0;
    for (let i = 0; i < count; i++) {
      point(Math.min(count - 1, i + 1), dir).sub(point(Math.max(0, i - 1), p)).normalize();
      // Carried along the branch, so that it does not twist.
      u.addScaledVector(dir, -u.dot(dir));
      if (u.lengthSq() < 1e-4) u.set(0, 0, 1).addScaledVector(dir, -dir.z);
      v.crossVectors(u.normalize(), dir);
      const [x, y, z, r, sky] = line.subarray(i * 5, i * 5 + 5);
      if (i) along += Math.hypot(x - line[i * 5 - 5], y - line[i * 5 - 4], z - line[i * 5 - 3]);
      for (let j = 0; j <= sides; j++) {
        const a = (j / sides) * 2 * Math.PI;
        n.copy(u).multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a));
        // Roots spread from the foot of the trunk.
        const wide = number ? r : r * (1 + Math.exp(-y / 0.35) * (0.28 + 0.2 * Math.cos(a * 5 + kind)));
        position.push(x + n.x * wide, y + n.y * wide - (number || i ? 0 : 0.15), z + n.z * wide);
        normal.push(n.x * 127, n.y * 127, n.z * 127, 0);
        uv.push((j / sides) * around, along / BARK);
        leaf.push(kind, sky * 255, 0, 0);
        if (!i || !j) continue;
        const k = first + i * (sides + 1) + j;
        index.push(k - sides - 2, k - 1, k - sides - 1, k - sides - 1, k - 1, k);
      }
    }
  });
  const middle = clear + (height - clear) * 0.42;
  for (const { p: foot, way, face, size, fold, luck, sky } of twigs) {
    const first = position.length / 3;
    v.crossVectors(face, way);
    // Lit as a part of the crown more than as a sheet of its own.
    n.set(foot.x / radius, (foot.y - middle) / (height - clear) + 0.12, foot.z / radius).addScaledVector(way, 0.25).normalize();
    n.multiplyScalar(0.7).addScaledVector(face, face.dot(n) < 0 ? -0.42 : 0.42).normalize();
    const [out, down] = [Math.cos(fold) * size * 0.5, Math.sin(fold) * size * 0.5];
    for (const [a, b, s, t] of [[0, 0, 0, 0], [0.5, 1, 1, 0], [1, 0, 1, 1], [0.5, -1, 0, 1]]) {
      p.copy(foot).addScaledVector(way, a * size).addScaledVector(v, b * out).addScaledVector(face, -Math.abs(b) * down);
      position.push(p.x, p.y, p.z);
      // Bent like a shallow dome, so that light changes over it.
      dir.copy(n).addScaledVector(v, b * 0.5).addScaledVector(way, (a - 0.4) * 0.8).normalize();
      normal.push(dir.x * 127, dir.y * 127, dir.z * 127, 0);
      uv.push(s, t);
      leaf.push(6 + kind, sky * 255, luck * 255, a * 255);
    }
    index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(normal), 4, true));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('leaf', new THREE.BufferAttribute(Uint8Array.from(leaf), 4));
  g.setIndex(index);
  return g;
}
