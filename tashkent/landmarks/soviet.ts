import * as THREE from 'three';
import { arcade, arch, columns, facing, Model, steps, walls, type XZ } from './kit.ts';

const ringOf = (r: number, n: number, turn = 0): XZ[] => Array.from({ length: n }, (_, i): XZ => [Math.cos((i / n) * Math.PI * 2 + turn) * r, Math.sin((i / n) * Math.PI * 2 + turn) * r]);

export function tvTower() {
  const m = new Model(428.3, -3811.6);
  // The trunk is a lattice tube, wide at the bottom, with belts all the way up.
  const tube = (r0: number, r1: number, y0: number, y1: number, n: number, belt: number) => {
    m.cylinder('mast', r1 * 0.62, r0 * 0.62, y1 - y0, 0, y0, 0, 8);
    const levels = Math.round((y1 - y0) / belt);
    const at = (i: number, l: number): [number, number, number] => {
      const r = r0 + ((r1 - r0) * l) / levels;
      const a = (i / n) * Math.PI * 2;
      return [Math.cos(a) * r, y0 + ((y1 - y0) * l) / levels, Math.sin(a) * r];
    };
    for (let i = 0; i < n; i++) m.bar('mast', at(i, 0), at(i, levels), r0 * 0.085, r1 * 0.085, 6);
    for (let l = 0; l < levels; l++) for (let i = 0; i < n; i++) {
      m.bar('mast', at(i, l), at(i + 1, l), r0 * 0.04, r0 * 0.04, 4);
      m.bar('mast', at(i, l), at(i + 1, l + 1), r0 * 0.035, r0 * 0.035, 4);
    }
  };
  tube(6.6, 5.9, 0, 200, 9, 6);
  tube(2.1, 1.9, 222, 262, 6, 4);
  tube(1.4, 1.1, 262, 318, 4, 3.5);
  m.cylinder('mast', 0.2, 0.75, 52, 0, 318, 0, 8);
  m.cylinder('mast', 0.05, 0.2, 5, 0, 370, 0, 6);
  for (const y of [241, 262, 279, 299, 318, 340]) m.cylinder('lamp', 2.4 - (y - 241) / 60, 2.4 - (y - 241) / 60, 0.8, 0, y, 0, 12);
  // Three inclined struts from the ground to a height of 95 m.
  for (const [x, z] of [[-40.2, -19], [-11.4, 41.8], [39.8, -19.2]]) {
    const top: XZ = [x * 0.13, z * 0.13];
    const n = 16;
    for (let i = 0; i < n; i++) {
      const [a, b] = [i / n, (i + 1) / n];
      const point = (t: number): [number, number, number] => [x + (top[0] - x) * t, t * 96, z + (top[1] - z) * t];
      m.bar('mast', point(a), point(b), 1 + a * 3.2, 1 + b * 3.2, 8);
    }
    m.cylinder('concrete', 2.6, 3.4, 5, x, 0, z, 8);
  }
  // Pods: the viewing deck at 100 m, the revolving restaurant above it, and the upper deck at 220 m.
  const pod = (y: number, r: number) => {
    m.turned('mast', [[6, 0], [r * 0.8, 3], [r, 5], [r, 6]], 0, y, 0, 32);
    m.cylinder('glass', r * 0.98, r * 0.94, 3.4, 0, y + 6, 0, 32);
    m.turned('white', [[r, 0], [r * 1.02, 1], [r * 0.9, 1.6], [r * 0.84, 1.6]], 0, y + 9.4, 0, 32);
    m.cylinder('glass', r * 0.83, r * 0.86, 3.4, 0, y + 11, 0, 32);
    m.turned('mast', [[r * 0.86, 0], [r * 0.86, 1], [r * 0.5, 3.4], [3, 5]], 0, y + 14.4, 0, 32);
    for (let i = 0; i < 24; i++) m.within(0, 0, i * 15, () => m.box('white', 0.35, 4, 0.5, 0, y + 5.8, r));
    m.cylinder('blueLamp', r * 1.03, r * 1.03, 0.4, 0, y + 9.6, 0, 32);
  };
  pod(94, 13.3);
  pod(201, 11.2);
  // Three-cornered base hall.
  const base: XZ[] = [[-53, -26], [-19, 51], [-7, 53], [6.6, 34], [47, -22.5], [44, -28], [-45.7, -36]];
  m.slab('redGranite', base, 0, 1.6);
  const hall = base.map(([x, z]): XZ => [x * 0.62, z * 0.62]);
  m.slab('concrete', hall, 1.6, 6.4);
  walls(m, hall, length => m.box('glass', length - 1, 4.4, 0.3, 0, 2.4, 0.1));
  m.slab('white', base.map(([x, z]): XZ => [x * 0.66, z * 0.66]), 8, 0.8);
  return m.build();
}

export function circus() {
  const m = new Model(-3072.5, -1447.2, facing(0.3, 0.95));
  steps(m, 'paving', 64, 64, 6);
  m.cylinder('glass', 27, 27, 6, 0, 1, 0, 48);
  // The gallery leans out over the glazed ground floor behind a concrete screen.
  m.turned('white', [[26.8, 5.6], [34, 7.2], [34.4, 8]], 0, 0, 0, 48);
  m.turned('screen', [[33.6, 8], [31.8, 14.6]], 0, 0, 0, 48);
  m.turned('white', [[34.6, 7.4], [34.6, 8.4], [33.6, 8.6]], 0, 0, 0, 48);
  // Scalloped rim, then the shallow roof in sectors.
  for (let i = 0; i < 48; i++) m.within(0, 0, i * 7.5, () => m.panel('white', arch(3.9, 2.6, 0.9, true), 0.5, 0, 14.2, 32));
  const roof: XZ[] = Array.from({ length: 13 }, (_, i): XZ => [32.6 - i * 2.3, 15.2 + 9.4 * Math.sin((i / 12) * 1.25)]);
  m.turned('sky', roof, 0, 0, 0, 48);
  for (let i = 0; i < 24; i++) m.within(0, 0, i * 15 + 7.5, () => {
    for (let k = 0; k < 12; k += 2) m.bar('blueWall', [0, roof[k][1] + 0.2, roof[k][0]], [0, roof[k + 2][1] + 0.2, roof[k + 2][0]], 0.3, 0.3, 4);
  });
  // Blue buttresses come down over the gallery to the ground.
  for (let i = 0; i < 16; i++) m.within(0, 0, i * 22.5 + 11.25, () => {
    const side: XZ[] = [[31.5, 16.6], [33.4, 15.6], [36.4, 8], [36, 0], [33.2, 0], [34.2, 7.6], [31.6, 14]];
    for (const [a, b] of [[0, 1], [1, 2], [2, 3]]) m.bar('sky', [0, side[a][1], side[a][0] - 0.4], [0, side[b][1], side[b][0] - 0.4], 0.95, 0.95, 4);
  });
  // The turret with the name.
  m.cylinder('white', 6.4, 5, 1, 0, 24, 0, 32);
  m.cylinder('sky', 5.6, 5.6, 3, 0, 25, 0, 32);
  m.cylinder('white', 6.4, 6.4, 0.5, 0, 28, 0, 32);
  for (const turn of [0, 90, 180, 270]) m.within(0, 0, turn, () => m.sign('SIRK', 8.5, 2.4, 0, 26.5, 6, '#ffd257'));
  m.box('dark', 12, 7, 0.6, 0, 7.2, 34.6);
  // Stables and rehearsal yard behind.
  m.box('white', 26, 6, 24, 0, 0, -46);
  m.box('white', 66, 7, 13, 0, 0, -68);
  m.box('windows', 65, 4.2, 13.2, 0, 1.6, -68);
  return m.build();
}

export function hotelUzbekistan() {
  const m = new Model(255, 5);
  // An open book: the concave side looks at the square.
  const west: XZ[] = [[-21.8, -38.1], [-8.1, -7.7], [-7.2, -4.7], [-6.5, -1.5], [-6.2, 1.6], [-6.3, 6.4], [-15.1, 40]];
  const east: XZ[] = [[3.2, 44.8], [13, 8.7], [9.1, -10], [-3.8, -39.6], [-6.3, -45.1]];
  const plan = [...west, ...east];
  m.slab('concrete', plan.map(([x, z]): XZ => [x * 0.97, z * 0.985]), 0, 61.5);
  walls(m, plan, (length, i) => {
    const wide = i < 6 || (i > 6 && i < 10);
    m.box(wide ? 'loggias' : 'white', length, 47.5, 0.5, 0, 9.5, 0);
    m.box('glass', length, 5, 0.3, 0, 2, 0);
    m.box('white', length + 0.3, 1, 1.4, 0, 8.2, 0.3);
    m.box('redGranite', length, 1.4, 0.4, 0, 57, 0.1);
    m.box('glass', length, 2.2, 0.2, 0, 58.6, 0.1);
    m.box('white', length + 0.5, 1.1, 1.6, 0, 60.8, 0.4);
    if (!wide) return;
    // Real ribs, so that the wall has depth when one walks along it.
    const n = Math.round(length / 2.75);
    for (let k = 0; k <= n; k++) m.box('white', 0.3, 48, 0.9, -length / 2 + (k * length) / n, 9.3, 0.4);
    for (let f = 0; f <= 14; f++) m.box('white', length, 0.28, 0.8, 0, 9.4 + f * 3.39, 0.35);
  });
  m.within(-15.5, -22, 65.7, () => m.sign('HOTEL', 15, 4.2, 3, 64, 1.2, '#c2872c'));
  m.within(-10.7, 23, 104.7, () => m.sign('UZBEKISTAN', 29, 4.2, -2, 64, 1.2, '#c2872c'));
  // Canopy, and the low wing on the avenue side.
  m.box('white', 9, 0.7, 26, -13, 6, 1);
  for (const z of [-8, 1, 10]) m.cylinder('white', 0.4, 0.4, 6, -16.5, 0, z, 10);
  m.box('white', 14, 7, 20, 15, 0, 1);
  m.box('glass', 14.3, 4, 18, 15, 1.6, 1);
  return m.build();
}

export function friendshipPalace() {
  const m = new Model(-3206, 309, 4.3);
  // Terrace with stairs on every side, the hall over it wrapped in a tall concrete lattice.
  steps(m, 'paving', 126, 142, 14, 0, 0, 0.21, 0.55);
  m.box('glass', 88, 5, 98, 0, 2.9, 2);
  m.box('concrete', 94, 14.6, 103, 0, 6, 2);
  m.within(0, 2, 0, () => {
    const [w, d] = [97, 106];
    walls(m, [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], length => {
      m.box('bigScreen', length, 11, 0.6, 0, 8, 0);
      const n = Math.round(length / 4.2);
      for (let i = 0; i <= n; i++) {
        const x = -length / 2 + (i * length) / n;
        m.box('ochre', 0.75, 17.6, 1.5, x, 2.9, 0.9);
        // Brackets open like stalactites under the cornice.
        for (let k = 0; k < 3; k++) if (i < n) m.box('ochre', 1.2 + k * 1.3, 0.8, 1.2 + k * 0.5, x + length / n / 2, 17 + k * 0.8, 0.6 + k * 0.25);
      }
      m.box('ochre', length + 5, 2, 4.4, 0, 19.4, 0.6);
      m.box('marble', length + 5.6, 0.5, 4.8, 0, 21.4, 0.6);
      m.box('ochre', length, 1.6, 3, 0, 6.4, 0.5);
    });
  });
  m.box('concrete', 64, 6.4, 71, 0, 20.6, 4);
  walls(m, [[-32, -31.5], [32, -31.5], [32, 39.5], [-32, 39.5]], length => {
    m.box('bigScreen', length, 4.6, 0.6, 0, 21.4, 0.2);
    m.box('ochre', length + 2, 1.1, 1.6, 0, 26.4, 0.2);
  });
  return m.build();
}

export function historyMuseum() {
  const m = new Model(-866.8, -13.4, -71.6);
  steps(m, 'granite', 54, 47, 14, 0, 0, 0.27, 0.45);
  m.box('dark', 34, 4.6, 30, 0, 3.8, 0);
  m.box('glass', 34.4, 3.6, 30.4, 0, 4, 0);
  // The white cube hangs over the entrance; its walls are a marble lattice.
  m.box('dark', 44, 12.6, 40, 0, 8.2, 0);
  walls(m, [[-22.75, -20.6], [22.75, -20.6], [22.75, 20.6], [-22.75, 20.6]], length => {
    m.box('screen', length, 10.4, 0.5, 0, 9.4, 0);
    const n = Math.round(length / 5);
    for (let i = 0; i <= n; i++) m.box('white', 0.5, 12.6, 1.3, -length / 2 + (i * length) / n, 8.2, 0.4);
    for (const y of [8, 20.2]) m.box('white', length + 1.4, 1.3, 1.8, 0, y, 0.3);
  });
  m.box('white', 17.5, 3, 17.5, 0, 21, 0);
  m.box('glass', 16, 1.2, 16, 0, 23.4, 0);
  return m.build();
}

export function navoiTheatre() {
  const m = new Model(-684, 242.6, facing(-0.956, -0.293));
  // Along z: foyer with three great arches, auditorium, stage, dressing rooms.
  m.box('ochre', 42, 14.4, 15, 0, 0, 30);
  m.box('ochre', 33, 16.5, 22, 0, 0, 13);
  m.box('ochre', 25, 22, 17, 0, 0, -6);
  m.box('ochre', 40, 11.5, 37, 0, 0, -10);
  m.box('ochre', 30, 9, 20, 0, 0, -38);
  for (const [w, d, y, z] of [[43.4, 16.4, 14.4, 30], [34, 23, 16.5, 13], [26, 18, 22, -6], [41, 38, 11.5, -10], [31, 21, 9, -38]]) m.box('cream', w, 0.8, d, 0, y, z);
  m.gable('greenRoof', 24, 2.6, 16, 0, 22.8, -6);
  // Front: three deep arches between paired columns, a balcony and a parapet with four little turrets.
  const front = 41.5;
  m.panel('ochre', [[-23, 0], [23, 0], [23, 15], [-23, 15]], 4, 0, 1.4, front - 4, [-10.4, 0, 10.4].map(x => arch(6.4, 10.6, 7.4, true).map(([a, b]): XZ => [a + x, b + 0.02])));
  m.box('ochre', 46, 15, 0.4, 0, 1.4, front - 4.1);
  for (const x of [-10.4, 0, 10.4]) {
    m.box('wood', 4.6, 4.8, 0.3, x, 1.4, front - 3.7);
    m.box('glass', 5.4, 3.4, 0.2, x, 7.4, front - 3.8);
    m.panel('cream', arch(7.6, 11.3, 7.5, true), 0.35, x, 1.4, front, [arch(6.4, 10.6, 7.4, true)]);
    m.box('cream', 5.8, 0.9, 1.2, x, 6.4, front - 3.3);
  }
  for (const x of [-15.6, -5.2, 5.2, 15.6]) {
    for (const s of [-0.75, 0.75]) columns(m, 'cream', x + s, x + s, front + 0.9, 1, 0.5, 11.6, 1.4);
    m.box('cream', 3.4, 1.2, 2.4, x, 13, front + 0.6);
    // Turret with four openings.
    m.box('cream', 2.3, 1.6, 2.3, x, 17.6, front - 1.4);
    m.cylinder('cream', 0.65, 0.65, 1.5, x, 19.2, front - 1.4, 10);
    m.cylinder('cream', 0.2, 1, 0.8, x, 20.7, front - 1.4, 10);
  }
  m.box('cream', 48, 1.1, 5.6, 0, 16.4, front - 2);
  m.box('ochre', 46, 1, 4.6, 0, 17.4, front - 2);
  for (const s of [-1, 1]) {
    // Niches on the plain ends, then open loggias along both sides.
    m.panel('cream', arch(3, 5.4), 0.2, s * 19.6, 3.4, front, [arch(2.3, 4.7)]);
    m.within(s * 20, -10, s * -90, () => {
      arcade(m, -18, 18, 0, 7.4, 3.6, 4.9, { wall: 'ochre', back: 'glass', deep: 3.4 });
      m.box('cream', 37, 0.7, 4.8, 0, 7.4, 1.9);
      for (let i = 0; i < 8; i++) m.box('glass', 1.6, 2.4, 0.2, -16 + i * 4.6, 8.6, 0.05);
    });
    m.within(s * 21, 30, s * -90, () => { for (let i = 0; i < 3; i++) m.panel('glass', arch(2.6, 6, 4.6, true), 0.15, -5 + i * 5, 4, 0); });
  }
  steps(m, 'redGranite', 48, 6, 8, 0, front + 2, 0.175, 0.5);
  return m.build();
}

export function chimes() {
  const m = new Model(4.6, 198.2, 10);
  m.box('ochre', 9, 4.4, 8.4, 0, 0, 0);
  m.box('cream', 9.8, 0.6, 9.2, 0, 4.4, 0);
  m.box('ochre', 5, 15, 5, 0, 5, 0);
  for (const s of [-1, 1]) for (const t of [-1, 1]) m.box('cream', 0.8, 15, 0.8, s * 2.4, 5, t * 2.4);
  m.box('cream', 6.4, 0.7, 6.4, 0, 20, 0);
  for (const turn of [0, 90, 180, 270]) m.within(0, 0, turn, () => {
    m.panel('dark', arch(1.7, 7, 5.6), 0.12, 0, 5.6, 2.5);
    // The dial with twelve marks and two hands at five to twelve.
    m.add('white', disc(1.75, 0.2, 16.7, 2.62));
    m.add('gold', disc(1.95, 0.12, 16.7, 2.6));
    for (let i = 0; i < 12; i++) m.box('dark', 0.12, 0.34, 0.06, Math.sin((i * Math.PI) / 6) * 1.45, 16.53 + Math.cos((i * Math.PI) / 6) * 1.45, 2.76);
    m.bar('dark', [0, 16.7, 2.8], [-0.62, 17.8, 2.8], 0.06, 0.04, 4);
    m.bar('dark', [0, 16.7, 2.82], [-0.08, 17.6, 2.82], 0.09, 0.06, 4);
    // Open bell storey.
    m.panel('cream', [[-2.7, 0], [2.7, 0], [2.7, 4.6], [-2.7, 4.6]], 0.6, 0, 20.7, 2.1, [arch(2.6, 3.9, 2.4)]);
  });
  m.box('ochre', 6.6, 0.9, 6.6, 0, 25.3, 0);
  for (let i = -3; i <= 3; i++) for (const s of [-1, 1]) {
    m.box('cream', 0.45, 0.8, 0.4, i * 0.98, 26.2, s * 3);
    m.box('cream', 0.4, 0.8, 0.45, s * 3, 26.2, i * 0.98);
  }
  m.cylinder('greenRoof', 0.2, 2.5, 2.4, 0, 26.2, 0, 8);
  m.cylinder('gold', 0.05, 0.12, 2.2, 0, 28.6, 0, 6);
  // The low shop beside it.
  m.box('ochre', 19, 5, 12.4, 13, 0, 1);
  m.box('cream', 19.8, 0.6, 13.2, 13, 5, 1);
  m.within(13, 7.2, 0, () => arcade(m, -9, 9, 0, 4.6, 0.5, 3.6, { wall: 'ochre', back: 'glass', deep: 0.6 }));
  return m.build();
}
const disc = (r: number, thick: number, y: number, z: number) => new THREE.CylinderGeometry(r, r, thick, 32).rotateX(Math.PI / 2).translate(0, y, z);

export function artMuseum() {
  const m = new Model(-156.7, 962.5, facing(0.768, -0.64));
  m.box('concrete', 40, 20, 40, 0, 0, 0);
  walls(m, [[-21, -21], [21, -21], [21, 21], [-21, 21]], length => {
    // Tall anodised panes between pale fins under a row of blind arches.
    m.box('glass', length, 13, 0.3, 0, 3.6, 0);
    const n = 8;
    for (let i = 0; i <= n; i++) m.box('cream', 0.5, 14, 1, -length / 2 + (i * length) / n, 3.4, 0.4);
    arcade(m, -length / 2, length / 2, 17, 3.4, 0.7, length / n, { wall: 'cream', back: 'glass', deep: 0.7, round: true, share: 0.8 });
    m.box('cream', length + 1.6, 0.6, 1.8, 0, 20.4, 0.2);
  });
  // Low front of grey stone with the way in.
  m.box('concrete', 56, 6, 14, 0, 0, 30);
  m.box('dark', 16, 4, 0.4, 0, 0, 37.1);
  m.box('concrete', 19, 2.4, 4, 0, 4.2, 38);
  m.sign('O‘ZBEKISTON DAVLAT SAN‘AT MUZEYI', 17, 1.3, 0, 5.4, 40.1);
  return m.build();
}

export function youthPalace() {
  const m = new Model(-579.9, -426.7, 18.4);
  const plan = ([[-605.5, -466.8], [-586.3, -465.3], [-565.4, -460.2], [-553.3, -454.3], [-536, -442.7], [-551.9, -394], [-574.8, -395.3], [-584.1, -391], [-601.4, -400], [-601.5, -403.9], [-622.1, -417.2]] as XZ[]).map(p => m.local(p));
  m.slab('concrete', plan.map(([x, z]): XZ => [x * 0.97, z * 0.97]), 0, 14.6);
  walls(m, plan, length => {
    m.box('glass', length, 4.4, 0.2, 0, 0.5, 0);
    m.box('glass', length, 6.6, 0.3, 0, 6.2, 0.2);
    m.box('white', length + 0.6, 1.2, 1.6, 0, 5, 0.4);
    m.box('white', length + 0.8, 1.6, 2, 0, 13, 0.4);
    const n = Math.max(1, Math.round(length / 3));
    for (let i = 0; i <= n; i++) m.box('white', 0.35, 8, 1.3, -length / 2 + (i * length) / n, 5, 0.6);
  });
  m.box('white', 27.7, 4.6, 26.7, 0, 14.6, 0);
  m.box('glass', 28, 2, 27, 0, 16, 0);
  return m.build();
}

export function chorsu() {
  const m = new Model(-3728.7, -1709.8);
  const [r, foot, high] = [44.6, 6, 15];
  m.cylinder('paving', r + 3, r + 3.4, 0.5, 0, 0, 0, 64);
  // Gate arches all round under a heavy ring.
  const n = 32;
  m.cylinder('glass', r - 3, r - 3, foot, 0, 0, 0, 64);
  for (let i = 0; i < n; i++) m.within(0, 0, (i * 360) / n, () => {
    const w = (2 * Math.PI * (r - 1)) / n;
    m.panel('concrete', [[-w / 2, 0], [w / 2, 0], [w / 2, foot], [-w / 2, foot]], 1.4, 0, 0, r - 2, [arch(w * 0.7, foot * 0.86)]);
    m.box(i % 8 ? 'concrete' : 'tile', 1.5, foot + 1.6, 2, w / 2, 0, r - 1);
  });
  m.turned('concrete', [[r - 2, foot], [r + 1, foot], [r + 1.4, foot + 1.4], [r - 0.4, foot + 1.8]], 0, 0, 0, 64);
  // The shell in belts of blue and green tiles with ornament, held by ribs, a crown of small arches on top.
  const at = (t: number): XZ => [(r - 0.6) * Math.cos(t * Math.PI * 0.46), foot + 1.6 + high * Math.sin(t * Math.PI * 0.46) / Math.sin(Math.PI * 0.46)];
  const belts = ['turquoise', 'tile', 'azure', 'turquoise', 'tile', 'turquoise', 'azure'] as const;
  const cuts = [0, 0.2, 0.28, 0.48, 0.66, 0.73, 0.9, 1];
  belts.forEach((look, i) => m.turned(look, Array.from({ length: 5 }, (_, k) => at(cuts[i] + ((cuts[i + 1] - cuts[i]) * k) / 4)), 0, 0, 0, 64));
  for (let i = 0; i < n; i++) m.within(0, 0, (i * 360) / n, () => {
    for (let k = 0; k < 10; k++) {
      const [a, b] = [at(k / 10), at((k + 1) / 10)];
      m.bar('white', [0, a[1] + 0.1, a[0]], [0, b[1] + 0.1, b[0]], 0.34 - k * 0.018, 0.32 - k * 0.018, 5);
    }
  });
  const top = at(1);
  m.cylinder('white', top[0] + 0.4, top[0] + 0.6, 1, 0, top[1] - 0.2, 0, 40);
  for (let i = 0; i < 16; i++) m.within(0, 0, i * 22.5, () => m.panel('white', arch(1.7, 2, 0.8), 0.4, 0, top[1] + 0.8, top[0] - 0.4, [arch(1, 1.4, 0.6)]));
  m.cylinder('glass', top[0] - 0.8, top[0] - 0.6, 1.8, 0, top[1] + 0.8, 0, 24);
  m.turned('azure', [[top[0] + 0.6, 0], [top[0] * 0.8, 1.3], [top[0] * 0.4, 2.3], [0, 2.7]], 0, top[1] + 2.6, 0, 40);
  return m.build();
}

/** Shares of a straight line z = c that lie inside an outline, as pairs from and to. */
export function spans(ring: XZ[], c: number) {
  const cuts: number[] = [];
  ring.forEach(([ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length];
    if (az > c !== bz > c) cuts.push(ax + ((c - az) / (bz - az)) * (bx - ax));
  });
  cuts.sort((a, b) => a - b);
  return Array.from({ length: cuts.length / 2 }, (_, i): [number, number] => [cuts[i * 2], cuts[i * 2 + 1]]);
}

/** Rows of ridged canopies on posts with counters under them, where the map has one flat roof. */
export function chorsuRows() {
  const m = new Model(-3687, -1700, 75);
  const roof = ([[-3665, -1724], [-3658, -1695], [-3674, -1674], [-3691, -1652], [-3702, -1646], [-3730, -1633], [-3727, -1625], [-3739, -1608], [-3753, -1582], [-3752, -1574], [-3745, -1568], [-3737, -1570], [-3730, -1579], [-3720, -1577], [-3711, -1588], [-3693, -1598], [-3682, -1596], [-3675, -1605], [-3659, -1610], [-3645, -1631], [-3660, -1641], [-3646, -1661], [-3630, -1650], [-3613, -1674], [-3620, -1706], [-3642, -1788], [-3655, -1843], [-3669, -1833], [-3671, -1807], [-3669, -1795], [-3662, -1771], [-3677, -1767]] as XZ[]).map(p => m.local(p));
  const row = 7.5;
  const goods = ['redRoof', 'gold', 'turf', 'cream', 'timber', 'white'] as const;
  m.slab('slabs', roof, 0, 0.05);
  const [low, high] = [Math.min(...roof.map(p => p[1])), Math.max(...roof.map(p => p[1]))];
  let k = 0;
  for (let z = low + row / 2; z < high; z += row, k++) for (const [a, b] of spans(roof, z)) {
    const length = b - a;
    if (length < 6) continue;
    m.gable(k % 3 ? 'turquoise' : 'blueRoof', length, 1.5, row - 0.5, (a + b) / 2, 3.9, z);
    const n = Math.max(2, Math.round(length / 7));
    for (let i = 0; i <= n; i++) for (const s of [-1, 1]) m.cylinder('white', 0.07, 0.07, 3.9, a + 0.4 + ((length - 0.8) * i) / n, 0, z + s * (row / 2 - 0.5), 6);
    for (let i = 0; i < n; i++) {
      const x = a + ((i + 0.5) * length) / n;
      m.box('white', length / n - 1.4, 0.85, 1.6, x, 0, z);
      for (let g = 0; g < 4; g++) m.box(goods[(i * 5 + g + k * 3) % goods.length], (length / n - 1.8) / 4 - 0.1, 0.24, 1.3, x + (g - 1.5) * ((length / n - 1.8) / 4), 0.85, z);
    }
  }
  return m.build();
}
