import * as THREE from 'three';
import { classical } from './capital.ts';
import { arcade, arch, columns, facing, Model, steps, walls, type XZ } from './kit.ts';
import type { Look } from './looks.ts';

// Churches, stations and a few houses of their own kind.

const rect = (w: number, d: number, x = 0, z = 0): XZ[] => [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]];

const spire = (m: Model, look: Look, r: number, h: number, x: number, y: number, z: number) => m.cylinder(look, 0.03, r, h, x, y, z, 4);
const cross = (m: Model, h: number, x: number, y: number, z: number, orthodox = false) => {
  m.box('gold', h * 0.07, h, h * 0.07, x, y, z);
  m.box('gold', h * 0.52, h * 0.07, h * 0.07, x, y + h * 0.62, z);
  if (orthodox) m.box('gold', h * 0.26, h * 0.06, h * 0.07, x, y + h * 0.8, z);
};
/** Narrow lancet with a pale frame. */
const lancet = (m: Model, w: number, h: number, x: number, y: number, z: number) => {
  m.panel('sand', arch(w * 1.45, h * 1.12, h * 0.72), 0.16, x, y - h * 0.03, z);
  m.panel('glass', arch(w, h, h * 0.7), 0.22, x, y, z);
};

export function sacredHeart() {
  const m = new Model(1358.5, 648.4, 177.7);
  // Terrace with the lower church inside and two flights of stairs to the doors.
  m.box('sand', 46, 3, 40, 0, 0, -2);
  m.box('ochre', 47, 0.35, 41, 0, 3, -2);
  m.panel('ochre', [[-6, 0], [6, 0], [6, 3.4], [-6, 3.4]], 1.2, 0, 0, 19, [arch(6, 2.8, 1.2, true)]);
  for (const s of [-1, 1]) for (let i = 0; i < 12; i++) m.box('sand', 6, 0.27 * (12 - i), 0.65, s * 7.6, 0, 18.6 + i * 0.65);
  // Nave, aisles, transept.
  const brick: Look = 'sand';
  m.box(brick, 9.4, 15, 30, 0, 3, -1);
  m.within(0, -1, 90, () => m.gable('redRoof', 30, 5, 10), 18);
  m.box(brick, 18.6, 10, 26, 0, 3, -1);
  m.box(brick, 29, 9, 10.5, 0, 3, -7);
  for (const s of [-1, 1]) {
    m.within(s * 9.35, 0, s * -90, () => { for (let i = 0; i < 5; i++) lancet(m, 1.3, 5, -9 + i * 4.8, 5.4, 0); });
    m.within(s * 4.75, 0, s * -90, () => { for (let i = 0; i < 6; i++) lancet(m, 0.9, 2.6, -11 + i * 4.4, 13.6, 0); });
    for (let i = 0; i < 6; i++) {
      m.box(brick, 1.4, 9, 0.9, s * 9.8, 3, -12.6 + i * 4.8);
      spire(m, brick, 0.7, 2.4, s * 9.8, 12, -12.6 + i * 4.8);
      m.bar(brick, [s * 9.6, 11.4, -12.6 + i * 4.8], [s * 4.8, 15.6, -12.6 + i * 4.8], 0.28, 0.24, 6);
    }
  }
  // The front: three portals, a rose, stepped gables with pinnacles.
  const z = 17;
  m.box(brick, 19.4, 15, 5, 0, 3, z - 2.6);
  m.panel(brick, [[-4.8, 0], [4.8, 0], [4.8, 3], [0, 9], [-4.8, 3]], 5, 0, 17.6, z - 5.1);
  m.panel('ochre', arch(5.2, 6.2, 3), 0.5, 0, 3, z, [arch(3.6, 5, 2.6)]);
  m.box('wood', 3.6, 3.6, 0.1, 0, 3, z);
  for (const s of [-1, 1]) {
    m.panel('ochre', arch(3.2, 4.6, 2.4), 0.3, s * 6.7, 3, z, [arch(2.1, 3.7, 2)]);
    m.box('wood', 2.1, 2.7, 0.08, s * 6.7, 3, z);
    lancet(m, 1, 3.4, s * 6.2, 9, z);
    lancet(m, 1, 3.4, s * 7.9, 9, z);
    lancet(m, 1, 2.6, s * 6.9, 14, z);
    // Corner turrets.
    m.box(brick, 3.9, 21, 3.8, s * 7.9, 3, z - 2.4);
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      m.box(brick, 0.55, 2, 0.55, s * 7.9 + a * 1.6, 24, z - 2.4 + b * 1.55);
      spire(m, brick, 0.42, 1.6, s * 7.9 + a * 1.6, 26, z - 2.4 + b * 1.55);
    }
    for (const k of [0, 1]) m.box(brick, 0.9, 16, 1.2, s * (4.7 + k * 5), 3, z + 0.2);
  }
  const rose = (r: number, look: Look, deep: number) => m.add(look, new THREE.CylinderGeometry(r, r, deep, 28).rotateX(Math.PI / 2).translate(0, 14.4, z + 0.1));
  rose(2.4, 'ochre', 0.4);
  rose(2, 'glass', 0.5);
  for (let i = 0; i < 8; i++) m.bar('ochre', [0, 14.4, z + 0.4], [Math.cos(i * 0.785) * 2, 14.4 + Math.sin(i * 0.785) * 2, z + 0.4], 0.09, 0.09, 4);
  // Tower with an open lantern.
  m.box(brick, 7.2, 25, 5, 0, 3, z - 2.7);
  for (const s of [-1, 1]) lancet(m, 1.1, 3.6, s * 1.5, 22.6, z - 0.15);
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    m.box(brick, 0.9, 6.6, 0.9, a * 1.55, 28, z - 2.7 + b * 1.55);
    m.box(brick, 0.8, 3, 0.8, a * 3.1, 28, z - 2.7 + b * 2);
    spire(m, brick, 0.65, 2.2, a * 3.1, 31, z - 2.7 + b * 2);
    spire(m, brick, 0.6, 2, a * 1.55, 35.4, z - 2.7 + b * 1.55);
  }
  m.box(brick, 4.2, 0.8, 4.2, 0, 34.6, z - 2.7);
  spire(m, brick, 1.7, 3.6, 0, 35.4, z - 2.7);
  cross(m, 2.8, 0, 38.6, z - 2.7);
  return m.build();
}

export function lutheranChurch() {
  const m = new Model(1061, 57, facing(-1, -0.07));
  m.box('sand', 11.7, 8, 21, 0, 0, 0);
  m.within(0, 0, 90, () => m.gable('redRoof', 21.6, 4.6, 12.6, 0, 8, 0));
  for (const s of [-1, 1]) m.within(s * 5.86, 0, s * -90, () => {
    for (let i = 0; i < 4; i++) {
      lancet(m, 1.2, 4, -7.6 + i * 5, 2.4, 0);
      m.box('ochre', 0.8, 7, 0.7, -10 + i * 5, 0, 0.1);
    }
    m.box('ochre', 21, 0.5, 0.5, 0, 7.5, 0.1);
  });
  // Tower over the door.
  m.box('sand', 5.6, 15.4, 5.6, 0, 0, 10.4);
  m.panel('ochre', arch(3, 5.4, 2.8), 0.4, 0, 0, 13.2, [arch(1.9, 4.4, 2.4)]);
  m.panel('wood', arch(1.9, 4.4, 2.4), 0.1, 0, 0, 13.2);
  for (const y of [6.4, 10.4, 14.9]) m.box('ochre', 6.1, 0.5, 6.1, 0, y, 10.4);
  for (const turn of [0, 90, 180, 270]) m.within(0, 10.4, turn, () => { for (const x of [-1.4, 0, 1.4]) lancet(m, 0.8, 2.6, x, 11.4, 2.8); });
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    m.box('sand', 0.8, 1.2, 0.8, a * 2.5, 15.4, 10.4 + b * 2.5);
    spire(m, 'redRoof', 0.6, 1.2, a * 2.5, 16.6, 10.4 + b * 2.5);
  }
  m.cylinder('redRoof', 0.04, 3.6, 6, 0, 15.4, 10.4, 4);
  cross(m, 1.8, 0, 21.2, 10.4);
  return m.build();
}

export function assumptionCathedral() {
  const m = new Model(-69.1, 2290.1, 28.2);
  const onion = (r: number, x: number, y: number, z: number, neck = 1.2) => {
    m.cylinder('white', r * 0.72, r * 0.72, neck, x, y, z, 16);
    m.turned('gold', [[0.72, 0], [0.98, 0.22], [1.06, 0.5], [0.92, 0.86], [0.56, 1.25], [0.2, 1.6], [0.05, 1.95]].map(([a, b]): XZ => [a * r, b * r]), x, y + neck, z, 20);
    cross(m, r * 1.1, x, y + neck + r * 1.85, z, true);
  };
  // Blue walls, white trim; the altar is at +x (east).
  const facade = (ring: XZ[], h: number, bay: number) => walls(m, ring, length => {
    m.box('white', length + 0.5, 0.6, 0.5, 0, h - 0.6, 0.1);
    m.box('concrete', length + 0.3, 1, 0.3, 0, 0, 0.05);
    const n = Math.max(1, Math.round(length / bay));
    for (let i = 0; i < n; i++) {
      const x = -length / 2 + ((i + 0.5) * length) / n;
      m.panel('white', arch(2.1, 4.2, 3.2, true), 0.16, x, 1.9, 0);
      m.panel('glass', arch(1.3, 3.5, 2.8, true), 0.22, x, 2.2, 0);
    }
    for (let i = 0; i <= n; i++) m.box('white', 0.5, h, 0.4, -length / 2 + (i * length) / n, 0, 0.05);
  });
  for (const [w, d, h, x, z] of [[36, 14.7, 10, 0, 0], [16, 26, 8.4, 8, 0], [12, 18, 7, 21, 0]] as const) {
    m.box('blueWall', w, h, d, x, 0, z);
    facade(rect(w, d, x, z), h, 4);
    m.box('greenRoof', w + 0.8, 0.4, d + 0.8, x, h, z);
  }
  m.cylinder('blueWall', 6.6, 6.6, 7.4, 26, 0, 0, 24);
  m.gable('greenRoof', 36, 2.6, 14, 0, 10.2, 0);
  // Dome on a drum with windows, two smaller ones beside it.
  const [cx, cz] = m.local([-61.2, 2293.9]);
  m.cylinder('blueWall', 4, 4, 5, cx, 10, cz, 24);
  for (let i = 0; i < 8; i++) m.within(cx, cz, i * 45, () => m.panel('white', arch(1.6, 3.4, 2.6, true), 0.2, 0, 10.9, 3.95));
  for (let i = 0; i < 8; i++) m.within(cx, cz, i * 45, () => m.panel('glass', arch(1, 2.9, 2.3, true), 0.3, 0, 11.1, 3.95));
  m.cylinder('white', 4.3, 4.3, 0.5, cx, 15, cz, 24);
  onion(3.4, cx, 15.4, cz, 0.6);
  for (const at of [[-66.4, 2302.5], [-57.8, 2285]] as XZ[]) {
    const [x, z] = m.local(at);
    m.cylinder('blueWall', 1.7, 1.7, 3, x, 9.5, z, 16);
    onion(1.7, x, 12.4, z, 0.5);
  }
  // Bell tower in five storeys at the west end.
  const [tx, tz] = m.local([-90.4, 2278.3]);
  const tier = (w: number, d: number, y: number, h: number) => {
    m.box('blueWall', w, h, d, tx, y, tz);
    walls(m, rect(w, d, tx, tz), length => {
      m.box('white', length + 0.6, 0.55, 0.6, 0, y + h - 0.5, 0.1);
      m.panel('white', arch(Math.min(3.4, length * 0.5), h * 0.74, h * 0.52, true), 0.14, 0, y + 0.4, 0);
      m.panel('dark', arch(Math.min(2.5, length * 0.36), h * 0.66, h * 0.48, true), 0.2, 0, y + 0.4, 0);
      for (const s of [-1, 1]) m.box('white', 0.6, h, 0.5, (s * (length - 0.6)) / 2, y, 0.05);
    });
  };
  tier(12.8, 14.7, 0, 12.6);
  tier(9, 10.6, 12.6, 7.4);
  tier(6.4, 8, 20, 4.4);
  m.cylinder('blueWall', 2.7, 2.7, 4.6, tx, 24.4, tz, 16);
  for (let i = 0; i < 8; i++) m.within(tx, tz, i * 45, () => m.panel('white', arch(1.1, 3.2, 2.4, true), 0.2, 0, 24.8, 2.6));
  m.turned('gold', [[3, 0], [2.4, 1], [1.3, 2], [1, 3]], tx, 29, tz, 20);
  onion(1.5, tx, 31.6, tz, 0.7);
  steps(m, 'concrete', 6, 5, 5, tx - 9, tz);
  return m.build();
}

export function northStation() {
  const m = new Model(600, 2230, 139.3 - 180);
  // Local -z looks at the town, +z at the tracks.
  const town = ([[568.7, 2195.1], [604.8, 2170], [617.3, 2162.1], [650.2, 2182.4], [689.1, 2149.1], [739.4, 2124.9], [746.9, 2133.6], [550.8, 2301.8], [493.6, 2350.9], [457.1, 2363.4], [449.1, 2354.3], [533.9, 2281.7], [558.7, 2260.5], [536.6, 2234.8]] as XZ[]).map(p => m.local(p));
  m.slab('cream', town.map(([x, z]): XZ => [x, z]), 0, 13.4);
  m.slab('roof', town, 13.4, 0.2);
  walls(m, town, length => {
    if (length < 6) return;
    arcade(m, -length / 2, length / 2, 0, 9.6, 0.8, 6.2, { wall: 'cream', back: 'glass', share: 0.66, deep: 0.8 });
    const n = Math.max(1, Math.round(length / 6.2));
    for (let i = 0; i < n; i++) for (const s of [-0.9, 0.9]) m.panel('glass', arch(1.2, 2.3, 1.7, true), 0.2, -length / 2 + ((i + 0.5) * length) / n + s, 10.2, 0);
    m.box('white', length + 1.4, 0.8, 1.6, 0, 9.5, 0.4);
    m.box('white', length + 1.4, 1, 1.5, 0, 13.2, 0.2);
  });
  // Middle part: a tall portal with the clock and a hall over the roof.
  const [cx, cz] = m.local([634, 2166]);
  m.within(cx, cz, 180, () => {
    m.panel('cream', [[-20, 0], [20, 0], [20, 19], [-20, 19]], 7, 0, 0, -3, [-12.2, 0, 12.2].map(x => arch(9, 14.6).map(([a, b]): XZ => [a + x, b + 0.02])));
    m.box('glass', 39, 18, 0.4, 0, 0, -2.6);
    m.box('white', 42, 1.2, 9, 0, 19, 0.5);
    for (const s of [-18.6, -6.1, 6.1, 18.6]) m.box('white', 1.4, 19, 1, s, 0, 4.2);
    m.sign('TOSHKENT', 24, 3, 0, 21.8, 4.6, '#2d64b0');
    m.add('white', new THREE.CylinderGeometry(1.5, 1.5, 0.4, 28).rotateX(Math.PI / 2).translate(0, 17, 4.2));
    steps(m, 'granite', 40, 5, 5, 0, 6);
  });
  // Roof over the first platform.
  const [px, pz] = m.local([668.9, 2221.8]);
  m.box('roof', 330, 0.5, 9, px - 20, 5.4, pz);
  columns(m, 'steel', px - 180, px + 140, pz, 33, 0.22, 5.4);
  return m.build();
}

export function southStation() {
  const m = new Model(-4473.1, 5793.7, -32.6 + 180);
  classical(m, rect(116, 18), 13, 4.8, { floors: 2, wall: 'white' });
  // Three pointed gates in the middle, towers at the ends.
  m.panel('white', [[-23, 0], [23, 0], [23, 17], [-23, 17]], 6, 0, 0, 8, [-14, 0, 14].map(x => arch(9.4, 13.6).map(([a, b]): XZ => [a + x, b + 0.02])));
  m.box('glass', 45, 16, 0.4, 0, 0, 9);
  m.box('tile', 44, 1.2, 0.3, 0, 14.6, 14);
  m.box('white', 48, 1.1, 8, 0, 17, 11);
  for (const s of [-1, 1]) {
    m.box('white', 11, 15.6, 20, s * 53, 0, 0);
    m.panel('glass', arch(6, 11), 0.2, s * 53, 1.4, 10);
    m.cylinder('azure', 0.2, 6.2, 4, s * 53, 15.6, 0, 8);
  }
  m.sign('TOSHKENT JANUBIY', 30, 2.4, 0, 19.4, 12, '#2d64b0');
  steps(m, 'granite', 46, 5, 6, 0, 16);
  return m.build();
}

export function airport() {
  const m = new Model(-1120.7, 5437.2, facing(-0.55, -0.835));
  // Departures hall behind a white colonnade.
  m.box('glass', 122, 13, 40, 0, 0, -28);
  m.box('white', 128, 1.6, 48, 0, 13, -27);
  m.box('white', 40, 5, 30, 0, 14.6, -28);
  const n = 11;
  m.panel('white', [[-63, 0], [63, 0], [63, 16], [-63, 16]], 3, 0, 0, 5, Array.from({ length: n }, (_, i) => arch(8.6, 13.4, 8.6, true).map(([a, b]): XZ => [a - 57 + (i * 114) / (n - 1), b + 0.02])));
  m.box('white', 128, 1.2, 17, 0, 15.6, 0);
  m.box('concrete', 122, 0.9, 27, 0, 5, 22);
  columns(m, 'white', -56, 56, 33, 9, 0.6, 5);
  m.sign('TOSHKENT', 40, 5, 0, 20.4, -6, '#2d64b0');
  // Arrivals, gates and jet bridges towards the field.
  m.box('white', 100, 9, 60, 10, 0, -84);
  m.box('glass', 100.6, 4, 60.6, 10, 3, -84);
  // Control tower.
  const [x, z] = m.local([-1087.6, 5637.8]);
  m.cylinder('white', 3, 4, 34, x, 0, z, 8);
  m.cylinder('white', 6.4, 3.2, 4, x, 34, z, 12);
  m.cylinder('glass', 6.8, 5.8, 4, x, 38, z, 12);
  m.cylinder('white', 6.4, 7, 1, x, 42, z, 12);
  m.cylinder('steel', 0.1, 0.2, 9, x, 43, z, 6);
  return m.build();
}

export function appliedArts() {
  const m = new Model(-1681.7, 1148.5, 55.4);
  // Merchant's house round a yard, with a painted veranda.
  const [w, d] = [58, 37];
  for (const [bw, bd, x, z] of [[w, 8, 0, d / 2 - 4], [w, 8, 0, 4 - d / 2], [14, 22, 7 - w / 2, 0], [14, 22, w / 2 - 7, 0]] as const) {
    m.box('brick', bw, 6.4, bd, x, 0, z);
    m.box('greenRoof', bw + 0.8, 0.3, bd + 0.8, x, 6.4, z);
  }
  walls(m, rect(w, d), length => arcade(m, -length / 2, length / 2, 0, 6.2, 0.4, 4.4, { back: 'lattice', deep: 0.5 }));
  m.within(0, 8 - d / 2, 0, () => {
    m.box('tile', 29, 5.4, 0.2, 0, 0.4, 0.1);
    columns(m, 'timber', -14, 14, 4.4, 7, 0.2, 5.6, 0.4);
    m.box('timber', 30, 0.5, 5.4, 0, 6, 2.2);
    for (const x of [-7, 7]) m.box('wood', 1.8, 3.4, 0.2, x, 0.4, 0.3);
  });
  pointedGate(m, 0, d / 2 + 1.4);
  return m.build();
}
const pointedGate = (m: Model, x: number, z: number) => {
  m.panel('brick', [[-3.4, 0], [3.4, 0], [3.4, 8], [-3.4, 8]], 1.6, x, 0, z - 1.6, [arch(3.6, 6)]);
  m.panel('tile', [[-1.9, 3.8], [1.9, 3.8], [1.9, 6.4], [-1.9, 6.4]], 0.1, x, 0, z, [arch(3.61, 6).map(([a, b]): XZ => [a, Math.max(b, 3.81)])]);
  m.box('wood', 3.4, 3.4, 0.2, x, 0, z - 1.2);
};

export function romanovPalace() {
  const m = new Model(-764.6, -327, 21);
  // Yellow-brick villa: high basement, tall storey, corner pavilions with tent roofs.
  const plan = ([[-786.2, -324.8], [-780.2, -340.2], [-771.6, -340.8], [-759.9, -333.9], [-751.4, -328.2], [-743.7, -326], [-749.6, -311], [-764.9, -316.9], [-772, -319.4]] as XZ[]).map(p => m.local(p));
  m.slab('ochre', plan, 0, 6.4);
  walls(m, plan, length => {
    m.box('redBrick', length + 0.2, 1.5, 0.3, 0, 0, 0);
    const n = Math.max(1, Math.round(length / 2.6));
    for (let i = 0; i < n; i++) {
      const x = -length / 2 + ((i + 0.5) * length) / n;
      m.panel('redBrick', arch(1.7, 3.8, 3, true), 0.14, x, 2, 0);
      m.panel('glass', arch(1.1, 3.2, 2.6, true), 0.2, x, 2.2, 0);
    }
    m.box('redBrick', length + 0.5, 0.35, 0.5, 0, 5.3, 0.1);
    m.box('cream', length + 0.8, 0.5, 0.8, 0, 6.2, 0.1);
  });
  for (const at of [[-780.7, -327.6], [-751.9, -316.1], [-778.3, -341.9], [-744.1, -328.5]] as XZ[]) {
    const [x, z] = m.local(at);
    m.box('ochre', 5, 7.6, 5, x, 0, z);
    walls(m, rect(5, 5, x, z), () => m.panel('glass', arch(1.8, 4, 3, true), 0.15, 0, 2, 0));
    m.box('cream', 5.7, 0.5, 5.7, x, 7.6, z);
    m.cylinder('greenRoof', 0.6, 3.9, 3.4, x, 8, z, 4);
    m.cylinder('steel', 0.03, 0.12, 1.6, x, 11.4, z, 6);
  }
  const [x, z] = m.local([-767.2, -321.4]);
  m.box('ochre', 7, 10.6, 6.6, x, 0, z);
  walls(m, rect(7, 6.6, x, z), () => { for (const s of [-1.6, 1.6]) m.panel('glass', arch(1.4, 2.6, 2, true), 0.15, s, 7.2, 0); });
  m.box('cream', 7.8, 0.6, 7.4, x, 10.6, z);
  m.cylinder('greenRoof', 1.2, 5, 3.6, x, 11.2, z, 4);
  steps(m, 'marble', 4, 3, 6, x, z + 5.4);
  return m.build();
}

export function magicCastle() {
  const m = new Model(-3029.4, 912.1, facing(1, -0.2));
  const tower = (x: number, z: number, r: number, h: number, cone: number, wall: Look = 'white') => {
    m.cylinder(wall, r, r * 1.05, h, x, 0, z, 20);
    m.cylinder('white', r * 1.25, r, r * 0.5, x, h, z, 20);
    for (let i = 0; i < 10; i++) m.box('white', r * 0.3, r * 0.35, r * 0.3, x + Math.cos(i * 0.628) * r * 1.15, h + r * 0.5, z + Math.sin(i * 0.628) * r * 1.15);
    m.cylinder(wall, r * 0.8, r * 0.8, r * 0.9, x, h + r * 0.5, z, 20);
    m.cylinder('blueRoof', 0.03, r * 1.08, cone, x, h + r * 1.4, z, 20);
    m.cylinder('gold', 0.03, 0.1, 1.4, x, h + r * 1.4 + cone, z, 6);
    for (let k = 0; k < 4; k++) for (let y = 4; y < h - 2; y += 5) m.within(x, z, k * 90, () => m.panel('glass', arch(r * 0.4, 2, 1.4), 0.15, 0, y, r * 0.98));
  };
  // The curved main building with battlements.
  for (const [w, h, d, x, z] of [[58, 10, 18, 0, -6], [30, 15, 16, 0, -5], [16, 20, 12, 0, -5]] as const) {
    m.box('cream', w, h, d, x, 0, z);
    walls(m, rect(w, d, x, z), length => {
      m.box('white', length + 0.8, 0.7, 0.8, 0, h - 0.4, 0.1);
      for (let i = 0; i < Math.round(length / 1.8); i++) m.box('white', 0.9, 1, 0.5, -length / 2 + 0.9 + i * 1.8, h, -0.2);
      for (let i = 0; i < Math.round(length / 4); i++) m.panel('glass', arch(1.6, 3.6, 2.4), 0.15, -length / 2 + 2 + i * 4, h - 6.4, 0);
    });
  }
  m.within(0, -5, 0, () => m.gable('blueRoof', 16, 8, 12, 0, 20, 0));
  m.panel('cream', [[-6, 0], [6, 0], [6, 11], [-6, 11]], 3, 0, 0, 3, [arch(6, 8.4)]);
  m.box('wood', 6, 8, 0.2, 0, 0, 3.2);
  for (const [x, z, r, h, cone] of [[-30, 1, 3.4, 13, 8], [30, 1, 3.4, 13, 8], [-15, 3, 2.6, 19, 8], [15, 3, 2.6, 19, 8], [-8, 1, 2, 25, 9], [8, 1, 2, 25, 9], [0, -9, 3, 31, 12], [-5, -10, 1.4, 27, 7], [6, -9, 1.5, 24, 7], [-26, -14, 2.4, 14, 7], [26, -14, 2.4, 14, 7]]) tower(x, z, r, h, cone);
  return m.build();
}
