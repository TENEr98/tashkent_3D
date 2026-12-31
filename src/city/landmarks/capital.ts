import * as THREE from 'three';
import { arcade, arch, columns, dome, facing, Model, steps, walls, type XZ } from './kit.ts';
import type { Look } from './looks.ts';

export function timuridMuseum() {
  const m = new Model(-59.8, -254, facing(-0.55, 0.83));
  m.cylinder('granite', 36.6, 36.8, 2.2, 0, 0, 0, 64);
  m.cylinder('paving', 36.2, 36.2, 0.1, 0, 2.2, 0, 64);
  // Round hall with pointed majolica arches, a ring of slender columns in front of it.
  m.cylinder('white', 26.5, 26.5, 7.6, 0, 2.2, 0, 64);
  const n = 20;
  for (let i = 0; i < n; i++) m.within(0, 0, (i * 360) / n, () => {
    m.panel('tile', arch(5.6, 6.6), 0.2, 0, 2.3, 26.4);
    m.panel(i % 5 ? 'glass' : 'wood', arch(4, 5.4), 0.3, 0, 2.3, 26.4);
  });
  for (let i = 0; i < n; i++) m.within(0, 0, ((i + 0.5) * 360) / n, () => {
    m.cylinder('white', 0.34, 0.5, 5, 0, 2.2, 32.2, 12);
    m.cylinder('white', 0.62, 0.62, 0.5, 0, 2.2, 32.2, 12);
    // The capital opens like a flower and carries the eaves.
    for (const s of [-1.6, -0.8, 0, 0.8, 1.6]) m.bar('white', [0, 7, 32.2], [s, 9.3, 32.2 + 0.9 - Math.abs(s) * 0.3], 0.18, 0.24, 6);
    m.bar('white', [0, 7, 32.2], [0, 9.3, 30.2], 0.18, 0.24, 6);
  });
  m.turned('white', [[26, 9], [33.4, 9.2], [35.4, 11.6], [35.4, 13], [34.6, 13.1], [34.4, 12]], 0, 0, 0, 64);
  m.cylinder('tile', 35.5, 35.5, 0.7, 0, 11.7, 0, 64);
  m.cylinder('roof', 34.4, 34.4, 0.3, 0, 12, 0, 64);
  for (let i = 0; i < 40; i++) m.within(0, 0, i * 9, () => m.panel('white', [[-1.3, 0], [1.3, 0], [1.3, 0.8], [0.5, 1.3], [0, 2.1], [-0.5, 1.3], [-1.3, 0.8]], 0.4, 0, 13, 34.8));
  m.cylinder('white', 15.4, 16, 2.6, 0, 12, 0, 48);
  dome(m, 'green', 14.6, 0, 0, 14, 0.6, { ribs: 36, wall: 'white', tall: 0.66 });
  steps(m, 'granite', 17, 8, 12, 0, 36, 0.185, 0.5);
  return m.build();
}

/** A classical wall: base, tall windows between pilasters, cornice. */
export function classical(m: Model, ring: XZ[], h: number, bay: number, { wall = 'white' as Look, floors = 2, base = 1.6, column = 'white' as Look, glass = 'glass' as Look } = {}) {
  walls(m, ring, length => {
    if (length < 2.5) return;
    const n = Math.max(1, Math.round(length / bay));
    const storey = (h - base - 2.2) / floors;
    m.box('granite', length + 0.4, base, 0.6, 0, 0, 0);
    for (let i = 0; i < n; i++) {
      const x = -length / 2 + ((i + 0.5) * length) / n;
      for (let f = 0; f < floors; f++) {
        const y = base + 0.6 + f * storey;
        m.box(glass, (length / n) * 0.46, storey * 0.66, 0.16, x, y, 0.02);
        m.box(column, (length / n) * 0.6, 0.22, 0.5, x, y + storey * 0.7, 0.1);
        m.box(column, (length / n) * 0.56, 0.16, 0.4, x, y - 0.2, 0.1);
      }
    }
    for (let i = 0; i <= n; i++) m.box(column, Math.min(0.95, bay * 0.2), h - base - 1.5, 0.55, -length / 2 + (i * length) / n, base, 0.1);
    m.box(wall, length + 1.4, 0.8, 1.4, 0, h - 1.5, 0.1);
    m.box(wall, length + 0.6, 0.9, 0.7, 0, h - 0.7, 0);
  });
  m.slab(wall, ring, 0, h - 0.4);
}
const rect = (w: number, d: number, x = 0, z = 0): XZ[] => [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]];

export function senate() {
  const m = new Model(-624.4, 408, facing(0.297, -0.955));
  classical(m, rect(146, 15.7), 17.6, 4.6, { floors: 3, base: 3 });
  for (const s of [-1, 0, 1]) m.box('redRoof', 34, 0.6, 12, s * 48, 17.4, 0);
  // Portico with an arched pediment under a red barrel roof.
  classical(m, rect(26, 15, 0, 4), 18, 4.4, { floors: 3, base: 3 });
  columns(m, 'marble', -11, 11, 14.6, 6, 0.85, 13, 3);
  m.box('granite', 27, 3, 6, 0, 0, 13);
  m.box('white', 27, 2.4, 6.4, 0, 16, 12.8);
  const bow: XZ[] = [[-13.6, 0], [13.6, 0], [13.6, 0.8], ...Array.from({ length: 11 }, (_, i): XZ => [Math.cos((i / 10) * Math.PI) * 9, 0.8 + Math.sin((i / 10) * Math.PI) * 4.2]), [-13.6, 0.8]];
  m.panel('white', bow, 6, 0, 18.4, 10);
  m.add('redRoof', new THREE.CylinderGeometry(9.2, 9.2, 16, 24, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).scale(1, 0.47, 1).translate(0, 19.2, 2));
  m.add('gold', new THREE.CylinderGeometry(1.5, 1.5, 0.3, 24).rotateX(Math.PI / 2).translate(0, 21, 16.1));
  m.cylinder('white', 0.12, 0.16, 8, 0, 23, 6, 8);
  // The older wings behind.
  const [x, z] = m.local([-616.7, 468.4]);
  m.within(x, z, 0, () => classical(m, rect(104, 64, 0, 0), 11.6, 5, { floors: 2 }));
  m.box('white', 54, 3, 52, x, 11.6, z);
  steps(m, 'marble', 22, 5, 12, 0, 18.5, 0.24, 0.4);
  return m.build();
}

/** A bird with raised wings; `s` metres from bill to tail. */
function stork(m: Model, x: number, y: number, z: number, s: number, turn: number, spread: number, look: Look = 'steel') {
  m.within(x, z, turn, () => {
    m.add(look, new THREE.SphereGeometry(0.14, 10, 8).scale(1.7, 1, 1).scale(s, s, s).translate(0, 0, 0));
    m.bar(look, [s * 0.2, 0.02 * s, 0], [s * 0.38, s * 0.26, 0], s * 0.045, s * 0.03, 6);
    m.add(look, new THREE.SphereGeometry(0.045 * s, 8, 6).translate(s * 0.4, s * 0.28, 0));
    m.bar(look, [s * 0.43, s * 0.28, 0], [s * 0.62, s * 0.2, 0], s * 0.02, 0.01, 4);
    m.bar(look, [-s * 0.2, 0, 0], [-s * 0.46, -s * 0.12, 0], s * 0.05, s * 0.01, 5);
    // Each wing is a flat fan of feathers, raised by `spread`.
    const wing: XZ[] = [[0.16, 0.05], [0.3, 0.42], [0.26, 0.74], [0.16, 0.95], [0.12, 0.76], [0.02, 0.9], [0, 0.68], [-0.1, 0.78], [-0.1, 0.56], [-0.2, 0.6], [-0.16, 0.3], [-0.14, 0.05]];
    for (const side of [-1, 1]) m.add(look, new THREE.ExtrudeGeometry(new THREE.Shape(wing.map(([a, b]) => new THREE.Vector2(a * s, b * s))), { depth: s * 0.03, bevelEnabled: false }).translate(0, 0, -s * 0.015).rotateX((side * (Math.PI / 2 - Math.min(1.1, spread * 0.75)))));
  }, y);
}

export function ezgulikArch() {
  const m = new Model(-886, -490, 0);
  // Two curved colonnades and the raised middle; every column stands where the map has it.
  const line: XZ[] = [[-920.4, -423], [-917, -432.4], [-902.8, -456.7], [-898.1, -464.9], [-893.4, -473.1], [-889.2, -480.9], [-886.6, -485.6], [-884, -491.6], [-882, -498], [-880.2, -507.1], [-878.9, -516.1], [-877.2, -525.4], [-872.6, -552], [-869, -561.8]];
  const at = line.map(p => m.local(p));
  const beam = (a: XZ, b: XZ, y: number, h: number, wide: number, look: Look) => {
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    m.within((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (Math.atan2(dz, dx) * 180) / Math.PI, () => m.box(look, Math.hypot(dx, dz) + 0.6, h, wide, 0, y, 0));
  };
  for (let i = 0; i + 1 < at.length; i++) {
    const middle = i >= 5 && i <= 7;
    const y = middle ? 13.8 : 11.8;
    beam(at[i], at[i + 1], y, 1.5, 3, 'white');
    beam(at[i], at[i + 1], y + 1.5, 0.35, 3.8, 'steel');
    beam(at[i], at[i + 1], y - 0.25, 0.25, 3.4, 'steel');
  }
  const posts = [...at];
  for (const [i, j] of [[1, 2], [11, 12], [11, 12]] as const) posts.push([(at[i][0] + at[j][0]) / 2, (at[i][1] + at[j][1]) / 2]);
  posts.forEach(([x, z], i) => {
    if (i === 6 || i === 7) return;
    const h = i === 5 || i === 8 ? 13.8 : 11.8;
    m.box('granite', 2.4, 0.8, 2.4, x, 0, z);
    m.cylinder('white', 0.72, 0.9, h - 1.8, x, 0.8, z, 16);
    m.cylinder('white', 1.4, 0.74, 1, x, h - 1, z, 16);
  });
  // Brackets with a lattice under the raised part, the silver globe and the two storks over it.
  for (const [i, j] of [[5, 6], [8, 7]] as const) beam(at[i], [at[i][0] * 0.6 + at[j][0] * 0.4, at[i][1] * 0.6 + at[j][1] * 0.4], 12.4, 1.4, 2.6, 'lattice');
  const [cx, cz] = [(at[6][0] + at[7][0]) / 2, (at[6][1] + at[7][1]) / 2];
  m.add('steel', new THREE.SphereGeometry(1.35, 24, 16).translate(cx, 17, cz));
  stork(m, cx + 0.6, 20.2, cz + 1.2, 4.4, 60, 1.2);
  stork(m, cx - 0.6, 22.2, cz - 1.2, 4.4, 240, 1.2);
  m.bar('steel', [cx, 17.8, cz], [cx + 0.6, 20, cz + 1.2], 0.2, 0.1, 6);
  m.bar('steel', [cx, 17.8, cz], [cx - 0.6, 22, cz - 1.2], 0.2, 0.1, 6);
  for (const i of [2, 4, 9, 11]) stork(m, at[i][0], 14.9, at[i][1], 1.9, 60 + i * 40, 0.4);
  // Granite steps on both sides.
  m.within(...m.local([-884.6, -490]), -66, () => {
    m.box('redGranite', 26, 0.35, 9, 0, 0, 0);
    m.box('redGranite', 24, 0.35, 7.4, 0, 0.35, 0);
  });
  return m.build();
}

/** Standing or sitting bronze figure in a long robe, `s` times human size, looking along +z. */
export function figure(m: Model, look: Look, x: number, y: number, z: number, s: number, { turn = 0, seated = false, robe = true, left = [-0.5, -0.9, 0.3], right = [0.5, -0.9, 0.3], lean = 0, scarf = false }: { turn?: number; seated?: boolean; robe?: boolean; left?: number[]; right?: number[]; lean?: number; scarf?: boolean } = {}) {
  m.within(x, z, turn, () => {
    const hip = seated ? 0.55 : 0.92;
    const top: [number, number, number] = [0, (hip + 0.58) * s, lean * s];
    if (robe && !seated) m.turned(look, [[0.34, 0], [0.3, 0.5], [0.23, 1], [0.27, 1.3], [0.12, 1.5]].map(([r, h]): XZ => [r * s, h * s]), 0, 0, 0, 14);
    else {
      m.bar(look, [0, hip * s, 0], top, 0.2 * s, 0.25 * s, 10);
      for (const side of [-1, 1]) {
        const knee: [number, number, number] = seated ? [side * 0.18 * s, 0.56 * s, 0.5 * s] : [side * 0.2 * s, 0.48 * s, 0.08 * s * side];
        m.bar(look, [side * 0.11 * s, hip * s, 0], knee, 0.13 * s, 0.1 * s, 8);
        m.bar(look, knee, [knee[0] * 1.1, 0, knee[2] + (seated ? 0.05 : -0.1 * side) * s], 0.1 * s, 0.07 * s, 8);
      }
      if (seated && robe) m.add(look, new THREE.SphereGeometry(0.42 * s, 12, 8).scale(1, 0.7, 1.1).translate(0, 0.32 * s, 0.22 * s));
    }
    m.bar(look, [-0.24 * s, top[1] - 0.04 * s, top[2]], [0.24 * s, top[1] - 0.04 * s, top[2]], 0.1 * s, 0.1 * s, 8);
    for (const [side, [ax, ay, az]] of [[-1, left], [1, right]] as const) {
      const shoulder: [number, number, number] = [side * 0.25 * s, top[1] - 0.04 * s, top[2]];
      const hand: [number, number, number] = [shoulder[0] + ax * 0.62 * s, shoulder[1] + ay * 0.62 * s, shoulder[2] + az * 0.62 * s];
      m.bar(look, shoulder, hand, 0.085 * s, 0.05 * s, 8);
    }
    m.bar(look, top, [0, top[1] + 0.14 * s, top[2] + 0.02 * s], 0.07 * s, 0.07 * s, 8);
    m.add(look, new THREE.SphereGeometry(0.125 * s, 14, 10).scale(0.88, 1.12, 1).translate(0, top[1] + 0.24 * s, top[2] + 0.03 * s));
    if (scarf) m.add(look, new THREE.SphereGeometry(0.17 * s, 12, 10, 0, Math.PI * 2, 0, 2).translate(0, top[1] + 0.22 * s, top[2] - 0.02 * s));
  }, y);
}

export function independenceGlobe() {
  const m = new Model(-1079, -559.5, facing(190, 70));
  steps(m, 'redGranite', 11, 11, 6);
  m.box('redGranite', 5.4, 1, 5.4, 0, 1.1, 0);
  m.within(0, 0, 45, () => m.cylinder('redGranite', 2.4, 2.9, 9, 0, 2.1, 0, 4));
  m.cylinder('redGranite', 2, 1.5, 0.8, 0, 11, 0, 24);
  m.add('gold', new THREE.SphereGeometry(2.6, 36, 24).translate(0, 14.2, 0));
  m.cylinder('gold', 2.66, 2.66, 0.12, 0, 14.1, 0, 40);
  for (let i = 0; i < 6; i++) m.add('bronze', new THREE.TorusGeometry(2.62, 0.05, 5, 48).rotateY((i * Math.PI) / 6).translate(0, 14.2, 0));
  // Outline of the country on the globe, raised.
  m.add('bronze', new THREE.SphereGeometry(2.68, 10, 6, 1.2, 0.75, 1.1, 0.35).translate(0, 14.2, 0));
  m.box('gold', 1.3, 1.3, 0.2, 0, 8.6, 1.9);
  // Mother with a child in her arms.
  figure(m, 'bronze', 0, 2.1, 2.7, 2, { seated: true, left: [0.35, -0.6, 0.7], right: [-0.35, -0.6, 0.7], scarf: true });
  m.bar('bronze', [-0.5, 3.6, 3.7], [0.5, 3.8, 3.7], 0.28, 0.2, 10);
  m.add('bronze', new THREE.SphereGeometry(0.25, 10, 8).translate(0.7, 4, 3.7));
  return m.build();
}

export function mourningMother() {
  const m = new Model(-843.5, -760.2, facing(-11, -2));
  steps(m, 'basalt', 9, 7, 3);
  m.box('basalt', 3.2, 1.7, 3, 0, 0.5, -0.4);
  figure(m, 'bronze', 0, 0.9, 0, 2.6, { seated: true, left: [0.25, -0.8, 0.6], right: [-0.2, -0.8, 0.6], lean: 0.12, scarf: true });
  // Eternal flame in a star of black stone.
  m.cylinder('basalt', 2.8, 3, 0.35, 0, 0, 11, 8);
  m.cylinder('gold', 0.5, 0.8, 0.25, 0, 0.35, 11, 10);
  m.turned('lamp', [[0.1, 0], [0.32, 0.4], [0.22, 0.9], [0, 1.6]], 0, 0.5, 11, 10);
  // Two carved galleries with the books of names.
  for (const [x, z] of [[-876.4, -803], [-896.2, -750.6]] as XZ[]) {
    const [lx, lz] = m.local([x, z]);
    m.within(lx, lz, 19.5 - facing(-11, -2) + (z > -780 ? 180 : 0), () => {
      m.box('paving', 61, 0.5, 8, 0, 0, 0);
      m.box('sand', 60, 4.6, 1, 0, 0.5, -2.8);
      for (let i = 0; i < 14; i++) {
        m.panel('gold', arch(1.8, 2.6), 0.1, -27.5 + i * 4.23, 1.4, -2.28);
        m.panel('marble', arch(2.3, 3), 0.06, -27.5 + i * 4.23, 1.2, -2.3);
      }
      columns(m, 'timber', -29.4, 29.4, 2.9, 15, 0.2, 4.6, 0.5);
      m.box('timber', 61.4, 0.6, 7.6, 0, 5.1, 0);
      m.box('timber', 62.4, 0.25, 9, 0, 5.7, 0);
      m.gable('greenRoof', 62, 1.6, 8.8, 0, 5.95, 0);
    });
  }
  return m.build();
}

export function courage() {
  const m = new Model(-607.5, -1377, facing(0.2, 0.98));
  m.slab('paving', Array.from({ length: 32 }, (_, i): XZ => [Math.cos((i / 16) * Math.PI) * 21, Math.sin((i / 16) * Math.PI) * 21]), 0, 0.12);
  // The black cube split by the crack: the clock on one half, the date on the other.
  m.within(0, 12, 32, () => {
    m.panel('basalt', [[-1.6, 0], [-0.15, 0], [0.12, 1], [-0.2, 1.8], [0.1, 2.6], [-1.6, 2.6]], 3.2, 0, 0.1, -1.6);
    m.panel('basalt', [[0.1, 0], [1.6, 0], [1.6, 2.4], [0.35, 2.6], [0.05, 1.8], [0.37, 1]], 3.2, 0.05, 0.1, -1.6);
    for (let i = 0; i < 12; i++) m.box('steel', 0.06, 0.2, 0.05, -0.75 + Math.sin((i * Math.PI) / 6) * 0.62, 1.36 + Math.cos((i * Math.PI) / 6) * 0.62, 1.63);
    m.bar('steel', [-0.75, 1.46, 1.66], [-0.46, 1.16, 1.66], 0.04, 0.03, 4);
    m.bar('steel', [-0.75, 1.46, 1.66], [-0.42, 1.9, 1.66], 0.03, 0.02, 4);
  });
  // The crack runs through the paving to the foot of the figures.
  const crack: XZ[] = [[0, 10], [0.5, 8.2], [-0.4, 6.6], [0.4, 4.8], [-0.2, 2.6]];
  for (let i = 0; i + 1 < crack.length; i++) m.bar('dark', [crack[i][0], 0.1, crack[i][1]], [crack[i + 1][0], 0.1, crack[i + 1][1]], 0.12, 0.18, 4);
  m.box('redGranite', 9, 0.6, 7, 0, 0, -1);
  m.panel('bronze', [[-4, 0], [3.6, 0], [2.4, 1.2], [0.4, 1.9], [-2.4, 1.1]], 4, 0, 0.6, -3);
  // A man steps forward and shields a woman with a child.
  figure(m, 'bronze', 0.9, 1.8, 0, 3.4, { robe: false, left: [-0.75, 0.5, 0.5], right: [0.55, -0.5, -0.3], lean: 0.08 });
  figure(m, 'bronze', -0.9, 1.9, -0.7, 3.1, { left: [-0.9, 0.25, 0.4], right: [0.2, -0.3, 0.8], lean: 0.04, scarf: true });
  figure(m, 'bronze', -0.3, 4.4, 0.3, 1.5, { turn: 160 });
  // Granite walls with bronze reliefs of the builders.
  for (let i = 0; i < 8; i++) m.within(0, 0, 122 + i * 16.6, () => {
    m.box('redGranite', 5, 2.6, 0.9, 0, 0, 20);
    m.box('bronze', 4.2, 1.7, 0.16, 0, 0.6, 19.5);
    for (let k = -2; k <= 2; k++) figure(m, 'bronze', k * 0.85, 0.6, 19.4, 0.85, { turn: 180, left: [0.3, -0.7, 0.4], right: [0.4, 0.4 * (k % 2), 0.4] });
  });
  return m.build();
}

export function parliament() {
  const m = new Model(-3425.3, 647.4);
  steps(m, 'marble', 88, 88, 5);
  m.box('white', 67, 15.2, 66, 0, 0.8, 0);
  walls(m, rect(68, 67), length => arcade(m, -length / 2, length / 2, 0.9, 14.6, 0, 7.4, { wall: 'white', back: 'glass', deep: 0.8, share: 0.7 }));
  // Thirty-six tall columns carry the wide roof; pointed arches run between them.
  walls(m, rect(81.6, 81), length => {
    const n = 9;
    for (let i = 0; i < n; i++) {
      const x = -length / 2 + (i * length) / n;
      m.cylinder('marble', 0.95, 1.2, 14.4, x, 0.9, 0, 16);
      m.cylinder('marble', 2.1, 0.95, 1.5, x, 14.6, 0, 16);
      m.panel('white', [[0, 0], [length / n, 0], [length / n, 4.4], [0, 4.4]], 0.7, x, 11.8, -0.35, [arch(length / n - 2.4, 3.6, 0.2).map(([a, b]): XZ => [a + length / n / 2, b + 0.01])]);
    }
  });
  m.box('white', 88, 1.2, 88, 0, 16.1, 0);
  walls(m, rect(87, 87), length => {
    m.box('frieze', length, 1.25, 0.2, 0, 17.3, 0);
    for (let i = 0; i < 30; i++) m.panel('white', arch(2.4, 1.9), 0.4, -length / 2 + (i + 0.5) * (length / 30), 18.5, -0.2);
  });
  m.box('white', 86.6, 1.4, 86.6, 0, 17.2, 0);
  m.cylinder('white', 19, 20, 4, 0, 18.4, 0, 56);
  dome(m, 'azure', 18, 0, 0, 20, 3.4, { wall: 'white', ribs: 40, tall: 0.62 });
  return m.build();
}

export function forumsPalace() {
  const m = new Model(240.8, 206.8, 37.4);
  // Local axes follow the long sides; the front looks at the square.
  const ring = ([[222, 137.6], [169.2, 206.7], [259.6, 275.5], [278, 251.4], [312.3, 206.5], [270.8, 174.9]] as XZ[]).map(p => m.local(p));
  const inner = ring.map(([x, z]): XZ => [x * 0.9, z * 0.88]);
  steps(m, 'marble', 122, 96, 10, 0, 0, 0.2, 0.5);
  m.slab('white', inner, 2, 34);
  walls(m, inner, length => {
    const n = Math.max(2, Math.round(length / 6.4));
    for (let i = 0; i < n; i++) {
      const x = -length / 2 + ((i + 0.5) * length) / n;
      m.panel('glass', arch(3.7, 21, 18.6, true), 0.2, x, 4, 0.02);
      m.box('glass', 3, 3.6, 0.2, x, 28, 0.1);
    }
  });
  walls(m, ring, length => {
    const n = Math.max(2, Math.round(length / 6.4));
    for (let i = 0; i <= n; i++) {
      const x = -length / 2 + (i * length) / n;
      m.box('marble', 2.6, 1.2, 2.6, x, 2, -1);
      m.cylinder('marble', 0.92, 1.15, 27.6, x, 3.2, -1, 18);
      m.cylinder('gold', 1.5, 0.92, 1.8, x, 30.8, -1, 18);
    }
    m.box('white', length + 1.6, 2.6, 5, 0, 32.6, -2);
    m.box('gold', length + 1.8, 0.4, 5.3, 0, 33.6, -2);
    m.box('white', length + 3, 1.2, 6.4, 0, 35.2, -2);
  });
  m.slab('white', ring.map(([x, z]): XZ => [x * 0.99, z * 0.985]), 36, 1.6);
  const [x, z] = m.local([233.4, 201.6]);
  m.cylinder('white', 30, 31.5, 4, x, 37.6, z, 64);
  for (let i = 0; i < 32; i++) m.within(x, z, i * 11.25, () => m.box('glass', 3.6, 2.6, 0.4, 0, 38.2, 30.6));
  m.turned('sky', Array.from({ length: 12 }, (_, i): XZ => [30 * Math.cos((i / 11) * Math.PI * 0.5), 8.6 * Math.sin((i / 11) * Math.PI * 0.5)]), x, 41.4, z, 64);
  m.add('sky', new THREE.SphereGeometry(1.6, 20, 14).translate(x, 51, z));
  stork(m, x + 0.8, 53.6, z, 4.6, 30, 1.1);
  stork(m, x - 0.8, 54.6, z, 4.6, 210, 1.1);
  return m.build();
}

/** Half-round porch of tall columns with a carved attic; the front of the conservatory and of the drama theatre. */
function rotunda(m: Model, r: number, h: number, n: number, x: number, z: number, wall: Look, y = 0) {
  const spread = 156;
  m.within(x, z, 0, () => {
    m.cylinder('granite', r + 1.2, r + 1.4, y || 1.4, 0, 0, 0, 48);
    m.cylinder('glass', r * 0.76, r * 0.76, h * 0.74, 0, y, 0, 40);
    for (let i = 0; i < n; i++) m.within(0, 0, -spread / 2 + (i * spread) / (n - 1), () => {
      m.box(wall, 2, 1, 2, 0, y, r - 1);
      m.cylinder(wall, 0.72, 0.9, h * 0.68, 0, y + 1, r - 1, 16);
      m.cylinder(wall, 1.3, 0.72, 1, 0, y + h * 0.68, r - 1, 16);
      if (i < n - 1) m.within(0, 0, spread / (n - 1) / 2, () => m.panel(wall, [[-r * 0.2, 0], [r * 0.2, 0], [r * 0.2, 2.6], [-r * 0.2, 2.6]], 0.6, 0, y + h * 0.68, (r - 1) * 0.985, [arch(r * 0.27, 2.2, 0.2, true).map(([a, b]): XZ => [a, b + 0.01])]));
    });
    m.cylinder(wall, r, r, h * 0.1, 0, y + h * 0.74 + 0.6, 0, 56);
    m.turned(wall, [[r, 0], [r + 1, 0.8], [r + 1, 1.4], [r, 1.5]], 0, y + h * 0.84 + 0.5, 0, 56);
    m.cylinder(wall, r * 0.98, r * 0.98, h * 0.14, 0, y + h * 0.86, 0, 56);
    for (let i = 0; i < 40; i++) m.within(0, 0, i * 9, () => m.panel('screen', arch(r * 0.12, h * 0.1), 0.15, 0, y + h * 0.87, r * 0.97));
    m.cylinder(wall, r + 0.6, r + 0.6, 0.6, 0, y + h, 0, 56);
  });
}

export function conservatory() {
  const m = new Model(-2084, -315, facing(-0.996, 0.09));
  const at = (p: XZ) => m.local(p);
  const south = ([[-2089, -399.4], [-2048.8, -395.7], [-2054.4, -335.3], [-2095.6, -338.6]] as XZ[]).map(at);
  const north = ([[-2099.2, -301.7], [-2061.8, -293.5], [-2067.5, -231.8], [-2104.2, -235.2]] as XZ[]).map(at);
  for (const wing of [south, north]) classical(m, wing, 17, 4.6, { wall: 'cream', column: 'cream', floors: 3 });
  const [x, z] = at([-2030, -311]);
  m.box('cream', 46, 15, 46, x, 0, z);
  m.cylinder('cream', 29, 29, 14, x, 0, z - 24, 48);
  for (let i = -9; i <= 9; i++) m.within(x, z - 24, 180 + i * 10, () => m.panel('glass', arch(3.2, 9, 7, true), 0.2, 0, 2, 28.95));
  m.within(...at([-2093, -318]), 0, () => m.box('cream', 34, 17, 12, 0, 0, -3));
  rotunda(m, 14.6, 18, 8, ...at([-2094, -318]), 'cream', 2);
  steps(m, 'granite', 38, 6, 10, ...at([-2110, -319.5]), 0.2, 0.5);
  return m.build();
}

export function dramaTheatre() {
  const m = new Model(-2880, -1228, facing(-0.09, 1));
  const [x, z] = m.local([-2876, -1262]);
  classical(m, rect(46, 58, x, z), 15.6, 5, { floors: 3 });
  m.box('white', 23, 6, 34, x, 15.5, z - 6);
  m.box('white', 38, 13, 24, x, 0, z - 36);
  m.box('white', 50, 15.4, 14, 0, 0, -8);
  rotunda(m, 22, 17, 11, 0, -4, 'white', 2.4);
  steps(m, 'granite', 26, 7, 13, 0, 19, 0.18, 0.5);
  return m.build();
}

export function turkiston() {
  const m = new Model(-856.6, -1035.3, facing(-0.29, 0.957));
  m.box('granite', 82, 1.6, 48, 0, 0, 0);
  m.box('glass', 71, 5, 38, 0, 1.6, 0);
  // Heavy white attic moulded into rows of pointed honeycombs, on piers.
  walls(m, rect(76, 42), length => {
    m.box('white', length, 9, 1.2, 0, 6.2, -0.6);
    const n = Math.round(length / 3.6);
    for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) {
      const x = -length / 2 + ((i + 0.5) * length) / n;
      m.panel('white', arch(3.1, 4), 0.5, x, 6.5 + k * 4.2, 0, [arch(2.2, 3.1)]);
    }
    for (let i = 0; i <= n; i += 2) m.box('white', 0.8, 5, 1.2, -length / 2 + (i * length) / n, 1.6, -0.6);
    m.box('white', length + 1, 0.8, 1.8, 0, 15, -0.3);
  });
  m.box('white', 74, 8.4, 40, 0, 6.6, 0);
  m.box('white', 32, 6, 20, 0, 15, -14);
  for (let i = -3; i <= 3; i++) m.panel('screen', arch(3.6, 4), 0.2, i * 4.4, 15.6, -4);
  m.box('white', 38.5, 18, 23, ...([0, 0, -48] as const));
  m.box('white', 60, 11, 44, 0, 0, -42);
  steps(m, 'granite', 40, 6, 8, 0, 24, 0.2, 0.5);
  return m.build();
}

export function congressHall() {
  const m = new Model(-2569, -165, 4.8);
  const ring = ([[-2615.1, -250.3], [-2624.3, -244.5], [-2635.8, -106.5], [-2631.2, -99.5], [-2614, -95.8], [-2599.4, -87], [-2575.6, -81], [-2553.6, -83], [-2541.3, -88.1], [-2521.5, -88.4], [-2515, -95.7], [-2501.6, -231], [-2507.3, -240]] as XZ[]).map(p => m.local(p));
  m.slab('marble', ring.map(([x, z]): XZ => [x * 1.04, z * 1.03]), 0, 1);
  m.slab('concrete', ring.map(([x, z]): XZ => [x * 0.94, z * 0.95]), 1, 14);
  // Glass wall behind a colonnade of fins, under a thin wide roof.
  walls(m, ring.map(([x, z]): XZ => [x * 0.96, z * 0.965]), length => m.box('glass', length + 0.4, 12.6, 0.3, 0, 1, 0));
  walls(m, ring, length => {
    const n = Math.max(1, Math.round(length / 4));
    for (let i = 0; i < n; i++) m.box('white', 0.7, 13.6, 1.9, -length / 2 + ((i + 0.5) * length) / n, 1, -1);
    m.box('lamp', length, 0.18, 0.3, 0, 14.4, 0.6);
  });
  m.slab('white', ring.map(([x, z]): XZ => [x * 1.025, z * 1.02]), 14.6, 1.6);
  m.box('white', 92, 4, 78, 4, 16.2, -2);
  return m.build();
}

export function oqsaroy() {
  const m = new Model(-1661.4, 347.3, 49.1);
  const wings = ([[-1695, 323.4], [-1676.5, 307.5], [-1655.8, 329.4], [-1643.1, 344.1], [-1623.2, 367.1], [-1641.7, 383.1], [-1663.2, 360.2], [-1679.3, 341.5]] as XZ[]).map(p => m.local(p));
  classical(m, wings, 15, 4.4, { floors: 2 });
  // The round hall under a many-sided pointed roof, columns round it.
  const [x, z] = m.local([-1668.1, 353]);
  m.cylinder('white', 13, 13, 13, x, 1, z, 32);
  for (let i = 0; i < 16; i++) m.within(x, z, i * 22.5, () => {
    m.panel('glass', arch(3, 8.6), 0.2, 0, 2, 12.9);
    m.cylinder('marble', 0.55, 0.7, 11, 0, 1, 15.6, 14);
  });
  m.cylinder('white', 17, 16.4, 2.6, x, 12, z, 48);
  m.cylinder('white', 9.2, 9.4, 4, x, 14.6, z, 8);
  m.cylinder('azure', 0.3, 10, 9, x, 18.6, z, 8);
  m.cylinder('gold', 0.05, 0.2, 2.6, x, 27.6, z, 6);
  return m.build();
}

/** Memorial rotunda at the Bozsu canal: eight columns under a ribbed blue dome. */
export function victimsMemorial() {
  const m = new Model(703.3, -4050.1);
  steps(m, 'marble', 14, 14, 5);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.39;
    m.cylinder('marble', 0.5, 0.58, 7.6, Math.cos(a) * 5.2, 0.9, Math.sin(a) * 5.2, 18);
    m.cylinder('marble', 1.1, 0.55, 1.2, Math.cos(a) * 5.2, 8, Math.sin(a) * 5.2, 12);
  }
  m.turned('marble', [[4.4, 9.2], [6.6, 9.2], [7, 10.4], [7, 11.4], [5.8, 11.6]], 0, 0, 0, 40);
  for (let i = 0; i < 32; i++) m.within(0, 0, i * 11.25, () => m.panel('marble', arch(1.1, 1.3), 0.2, 0, 10, 6.9));
  dome(m, 'sky', 5.7, 0, 0, 11.3, 0.4, { ribs: 36, wall: 'marble', tall: 1.05 });
  m.box('basalt', 2.6, 0.6, 1.4, 0, 0.9, 0);
  return m.build();
}

export function residence() {
  const m = new Model(-1184.2, -330.9, facing(0.94, 0.345));
  const outline = ([[-1219.5, -317], [-1222.6, -331.7], [-1216.4, -350], [-1203.5, -360.3], [-1185.6, -361.5], [-1155.4, -443], [-1165.4, -446.7], [-1178.9, -410.2], [-1214.7, -413.7], [-1216.6, -424.1], [-1196.6, -478.2], [-1127.4, -452.7], [-1159.6, -366.2], [-1165.4, -340.4], [-1157.5, -337.3], [-1168.6, -307.3], [-1176.4, -310.2], [-1185, -287], [-1221.2, -201.9], [-1273.2, -221.1], [-1259.5, -264.2], [-1245.1, -258.9], [-1254.6, -233.2], [-1235.5, -226.1], [-1205.4, -307.5]] as XZ[]).map(p => m.local(p));
  classical(m, outline, 12, 4.8, { floors: 2 });
  classical(m, rect(83, 27), 17.6, 5, { floors: 3 });
  // Portico of four columns.
  const [x, z] = m.local([-1166.5, -323]);
  m.box('white', 32, 6.4, 13, x, 14.4, z - 3);
  columns(m, 'marble', x - 13.5, x + 13.5, z + 1.6, 4, 1, 14.4);
  m.gable('white', 32.6, 3, 14, x, 20.8, z - 3);
  steps(m, 'marble', 28, 5, 6, x, z + 5);
  m.cylinder('steel', 0.08, 0.12, 9, x, 23, z - 3, 6);
  return m.build();
}

/** Rotunda over the statue of the poet in the national park. */
export function navoiMonument() {
  const m = new Model(-3215.9, 845.1, facing(0.2, 0.98));
  steps(m, 'marble', 15, 15, 8);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.39;
    m.cylinder('marble', 0.55, 0.64, 7, Math.cos(a) * 5.7, 1.4, Math.sin(a) * 5.7, 16);
    m.cylinder('marble', 1.1, 0.6, 1, Math.cos(a) * 5.7, 7.6, Math.sin(a) * 5.7, 14);
  }
  m.turned('marble', [[4.6, 8.4], [6.9, 8.4], [7.2, 9.6], [7.2, 10.6], [6, 10.8]], 0, 0, 0, 40);
  m.cylinder('frieze', 7.25, 7.25, 0.7, 0, 9.7, 0, 40);
  dome(m, 'azure', 5.8, 0, 0, 10.6, 1.6, { ribs: 32, wall: 'marble' });
  m.cylinder('redGranite', 1.2, 1.4, 1.5, 0, 1.4, 0, 20);
  figure(m, 'bronze', 0, 2.9, 0, 2, { left: [-0.15, -0.95, 0.2], right: [0.3, -0.75, 0.55] });
  m.cylinder('bronze', 0.3, 0.27, 0.36, 0, 6.35, 0.05, 16);
  return m.build();
}
