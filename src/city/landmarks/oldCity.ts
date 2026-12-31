import { arcade, arch, columns, dome, facing, minaret, Model, pishtaq, steps, walls, type XZ } from './kit.ts';

// Mosques, madrasahs and mausoleums. Plans, axes and most heights are from OpenStreetMap, looks from photographs.

/** Four-sided wall with niches on every side; plan given by its half sizes. */
const hall = (m: Model, w: number, h: number, d: number, x: number, z: number, bay: number, options: Parameters<typeof arcade>[7] = {}) => {
  m.box(options.wall ?? 'brick', w - 1.6, h, d - 1.6, x, 0, z);
  const ring: XZ[] = [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]];
  walls(m, ring, length => {
    arcade(m, -length / 2, length / 2, 0, h, 0, bay, { deep: 0.7, ...options });
    m.box(options.wall ?? 'brick', length + 0.3, 0.45, 0.9, 0, h, -0.4);
    if ((options.wall ?? 'brick') === 'brick') m.box('tile', length, 0.5, 0.12, 0, h - 0.62, 0.02);
  });
};

export function barakKhan() {
  const m = new Model(-3399.2, -2842.5, facing(0.959, -0.282));
  // Cells round the yard, one storey, open to it.
  for (const [w, d, x, z] of [[44, 6, 0, 17.6], [6, 34, -19, -2], [6, 34, 19, -2], [44, 6, 0, -19]]) m.box('brick', w, 7, d, x, 0, z);
  arcade(m, -22, -9, 0, 7.4, 21.2, 4.3);
  arcade(m, 9, 22, 0, 7.4, 21.2, 4.3);
  m.within(0, 14.6, 180, () => arcade(m, -16, 16, 0, 7, 0.4, 4.6, { deep: 0.8 }));
  for (const s of [-1, 1]) {
    m.within(s * 16, -2, s * 90, () => arcade(m, -16, 16, 0, 7, 0.4, 4.6, { deep: 0.8 }));
    m.within(s * 22, -1, s * -90, () => arcade(m, -21, 21, 0, 7.2, 0.4, 5.2, { back: 'brick' }));
    dome(m, 'turquoise', 3.1, s * 15.6, 15.4, 6.6, 3.4);
  }
  pishtaq(m, 17.6, 18, 7.5, 0, 23.4, { wall: 'glazed' });
  // The big mausoleum at the back, under the blue dome it was named for.
  const [x, z] = m.local([-3429.5, -2831.5]);
  hall(m, 24, 11, 23, x, z, 6, { back: 'brick' });
  m.box('brick', 17, 3.5, 17, x, 11, z);
  dome(m, 'turquoise', 7.6, x, z, 14, 5.6);
  m.within(x, z, 0, () => pishtaq(m, 12, 16, 5, 0, 14.5));
  return m.build();
}

export function tillaSheikh() {
  const m = new Model(-3327.5, -2819.5, 166.1);
  hall(m, 36.5, 7, 14.2, 0, 0, 4.4, { wall: 'sand', share: 0.6 });
  for (const s of [-1, 1]) {
    m.cylinder('sand', 0.95, 1.2, 9, s * 17.6, 0, 6.6, 14);
    for (let i = 0; i < 6; i++) m.cylinder('sand', 0.12, 0.12, 1.5, s * 17.6 + Math.cos(i * 1.047) * 0.8, 9, 6.6 + Math.sin(i * 1.047) * 0.8, 6);
    dome(m, 'green', 0.95, s * 17.6, 6.6, 10.4, 0.25);
  }
  dome(m, 'green', 3.2, 0, 0, 7, 1.2, { wall: 'sand' });
  dome(m, 'green', 1.6, -11, 0, 7, 0.8, { wall: 'sand' });
  return m.build();
}

export function muyiMuborak() {
  const m = new Model(-3292.4, -2852.9, 176.8);
  hall(m, 26.2, 6.4, 18, 0, -1.5, 4.8, { back: 'lattice' });
  m.box('dark', 24, 6, 15.6, 0, 0.1, -1.5);
  for (const [w, h, x] of [[8.6, 7.8, 0], [6.6, 7, -9], [6.6, 7, 9]]) pishtaq(m, w, h, 4, x, 9.6, { door: x === 0 });
  const [x, z] = m.local([-3291.9, -2851.5]);
  dome(m, 'azure', 3.7, x, z, 6.4, 2, { ribs: 28 });
  return m.build();
}

/** The square between the buildings of the ensemble, paved from wall to wall. */
export function imamSquare() {
  const m = new Model(-3312, -2881, -16.7);
  const at = (p: XZ) => m.local(p);
  m.slab('slabs', ([[-3373, -2872], [-3365, -2836], [-3345, -2829], [-3307, -2838], [-3275, -2843], [-3252, -2850], [-3228, -2856], [-3250, -2935], [-3268, -2950], [-3392, -2913]] as XZ[]).map(at), 0, 0.06);
  // Flower beds with a stone rim, lamps along them.
  for (const [x, z] of [[-34, -22], [0, -22], [34, -22], [-20, 14], [20, 10]]) {
    m.box('marble', 17, 0.4, 7, x, 0, z);
    m.box('greenRoof', 16, 0.45, 6, x, 0, z);
    for (const s of [-1, 1]) {
      m.cylinder('bronze', 0.06, 0.1, 4, x + s * 9.6, 0, z, 8);
      m.cylinder('lamp', 0.24, 0.16, 0.5, x + s * 9.6, 4, z, 10);
    }
  }
  return m.build();
}

export function khastImam() {
  const m = new Model(-3214.1, -2898.4, facing(-0.95, 0.31));
  // Prayer hall and galleries round an open yard.
  const w = 76;
  m.box('brick', w, 10, 23, 0, 0, 14.6);
  for (const s of [-1, 1]) m.box('brick', 12, 10, 30, s * 32, 0, -11);
  m.box('brick', w, 10, 7, 0, 0, -23);
  for (const s of [-1, 1]) {
    arcade(m, s < 0 ? -38 : 12, s < 0 ? -12 : 38, 0, 10, 26.8, 6.4, { back: 'lattice' });
    m.within(s * 38.4, 0, s * -90, () => arcade(m, -26.5, 26.5, 0, 10, 0, 6.6, { back: 'lattice' }));
    m.within(s * 26, -11, s * 90, () => arcade(m, -15, 15, 0, 9.6, 0.4, 5));
  }
  m.within(0, -26.4, 180, () => arcade(m, -38, 38, 0, 10, 0.4, 6.4, { back: 'lattice' }));
  m.within(0, 3, 180, () => arcade(m, -26, 26, 0, 9.6, 0.5, 5.2));
  // The yard is paved, a belt of majolica runs under the cornice.
  m.box('slabs', 52, 0.08, 24, 0, 0, -9);
  walls(m, [[-38.4, -26.8], [38.4, -26.8], [38.4, 26.8], [-38.4, 26.8]], length => m.box('tile', length, 0.6, 0.14, 0, 9.2, 0.03));
  pishtaq(m, 23, 15.5, 8, 0, 29.4, { wall: 'glazed' });
  m.within(0, -27, 180, () => pishtaq(m, 15.8, 16, 5, 0, 0.8));
  for (const at of [[-3223, -2866.4], [-3237.2, -2919.3]] as XZ[]) {
    const [x, z] = m.local(at);
    pishtaq(m, 10.5, 12.4, 4, x, 28.6);
    dome(m, 'green', 6.1, x, z, 10, 4.6);
  }
  for (const at of [[-3164.4, -2863.1], [-3191.3, -2954.7]] as XZ[]) {
    // Plain brick with thin glazed belts and a flared lantern, 53 m.
    const [x, z] = m.local(at);
    m.cylinder('brick', 2.3, 3.6, 47, x, 0, z, 28);
    for (const y of [16, 38, 43.5]) m.cylinder('tile', 3.62 - y * 0.0277, 3.64 - y * 0.0277, 0.7, x, y, z, 28);
    m.turned('brick', [[2.3, 0], [2.5, 3.5], [3.4, 5], [3.4, 5.8], [0, 6]], x, 47, z, 28);
    for (let i = 0; i < 8; i++) m.box('dark', 0.9, 2.2, 0.9, x + Math.cos(i * 0.785) * 2, 47.6, z + Math.sin(i * 0.785) * 2);
  }
  return m.build();
}

export function kaffalShashi() {
  const m = new Model(-3480.5, -2977.7, 180);
  hall(m, 12, 9, 17, 0, -1.5, 4.4, { back: 'brick' });
  for (const s of [-1, 1]) m.box('brick', 3, 7, 10, s * 7.2, 0, -3);
  m.box('brick', 8.4, 2.2, 8.4, 0, 9, -2);
  dome(m, 'turquoise', 4.1, 0, -1.5, 11, 3.8);
  pishtaq(m, 11.8, 15, 4.5, 0, 10.6);
  return m.build();
}

export function kukeldash() {
  const m = new Model(-3636.1, -1340, -12.3);
  const [w, d] = [44.6, 62];
  // Two storeys of cells round the yard.
  for (const [bw, bd, x, z] of [[w, 8, 0, d / 2 - 4], [w, 7, 0, 3.5 - d / 2], [6.5, d - 14, 3.2 - w / 2, 0], [6.5, d - 14, w / 2 - 3.2, 0]]) m.box('oldBrick', bw - 1.4, 9, bd - 1.4, x, 0, z);
  const inside = (turn: number, x: number, z: number, length: number) => m.within(x, z, turn, () => {
    for (const y of [0, 4.6]) arcade(m, -length / 2, length / 2, y, 4.5, 0.6, 3.7, { wall: 'oldBrick', deep: 1.3 });
  });
  inside(180, 0, d / 2 - 8, w - 13);
  inside(0, 0, 7 - d / 2, w - 13);
  inside(-90, w / 2 - 6.5, 0, d - 15);
  inside(90, 6.5 - w / 2, 0, d - 15);
  walls(m, [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], (length, i) => {
    if (i !== 2) arcade(m, -length / 2, length / 2, 0, 9.3, 0.2, 5, { wall: 'oldBrick', back: 'oldBrick', deep: 0.5 });
  });
  // Open loggias on both sides of the great portal.
  for (const s of [-1, 1]) for (const [y, h] of [[0, 4.8], [4.8, 4.9]]) arcade(m, s < 0 ? -21.5 : 9.8, s < 0 ? -9.8 : 21.5, y, h, d / 2 + 0.6, 3.9, { wall: 'glazed', deep: 1.8 });
  const [px, pz] = m.local([-3628.7, -1310.3]);
  pishtaq(m, 19.6, 20, 9, px, pz + 1.4, { wall: 'glazed' });
  // Corner towers with lanterns.
  for (const at of [[-3651, -1305.8], [-3606.6, -1315.1]] as XZ[]) {
    const [x, z] = m.local(at);
    m.cylinder('glazed', 1.75, 2.3, 13.5, x, 0, z, 20);
    m.cylinder('frieze', 1.95, 1.95, 1, x, 12.2, z, 20);
    m.cylinder('dark', 1, 1, 2.6, x, 13.5, z, 12);
    for (let i = 0; i < 8; i++) m.cylinder('oldBrick', 0.22, 0.22, 2.6, x + Math.cos(i * 0.785) * 1.5, 13.5, z + Math.sin(i * 0.785) * 1.5, 6);
    m.cylinder('oldBrick', 2, 1.8, 0.5, x, 16.1, z, 20);
    dome(m, 'turquoise', 1.6, x, z, 16.6, 0.4);
  }
  // Mosque and lecture room behind the portal.
  for (const x of [px - 12.5, px + 12.5]) dome(m, 'green', 3, x, d / 2 - 4.5, 9, 2.4, { wall: 'white' });
  dome(m, 'green', 3.9, 0, 3.8 - d / 2, 9, 2.8, { wall: 'white' });
  m.within(0, 7 - d / 2, 0, () => pishtaq(m, 11, 13.5, 5, 0, 1.2, { wall: 'oldBrick' }));
  // The terrace over the road.
  const [tx, tz] = m.local([-3625.8, -1306.2]);
  m.box('oldBrick', 56, 2.6, 8, tx, 0, tz + 5);
  steps(m, 'paving', 12, 3, 12, px, tz + 10, 0.21, 0.35);
  return m.build();
}

export function khojaAhrar() {
  const m = new Model(-3558.5, -1372.7, facing(0.95, -0.316));
  hall(m, 49.9, 9.4, 26, 0, 0, 5.4, { back: 'lattice' });
  pishtaq(m, 13, 15, 5, 0, 15.2);
  for (const [at, r, drum] of [[[-3562.2, -1373.5], 7.7, 4], [[-3557.3, -1357], 5, 2.6], [[-3568.1, -1388.3], 5, 2.6]] as [XZ, number, number][]) {
    const [x, z] = m.local(at);
    dome(m, 'turquoise', r, x, z, 9.4, drum);
  }
  return m.build();
}

export function minor() {
  const m = new Model(-378, -2676, facing(0.72, -0.69));
  const [hx, hz] = m.local([-392.9, -2660.8]);
  const white = { wall: 'marble' as const, back: 'glass' as const };
  // The winter hall, a cube with cut corners under the dome.
  hall(m, 27, 13, 27, hx, hz, 6, white);
  m.box('marble', 21, 5, 21, hx, 13, hz);
  walls(m, [[hx - 10.5, hz - 10.5], [hx + 10.5, hz - 10.5], [hx + 10.5, hz + 10.5], [hx - 10.5, hz + 10.5]], l => arcade(m, -l / 2, l / 2, 13, 5, 0.4, 3, white));
  dome(m, 'turquoise', 9, hx, hz, 18, 6, { wall: 'marble', tall: 1.05 });
  // Galleries round the open yard in front of it.
  for (const s of [-1, 1]) {
    for (const z of [6, 40]) m.box('marble', 12, 7.4, 1, s * 16, 0, z);
    m.box('marble', 9, 0.8, 38, s * 22, 7, 22);
    m.within(s * 26.6, 22, s * -90, () => arcade(m, -19, 19, 0, 7.4, 0, 4.7, { wall: 'marble', back: 'marble' }));
    m.within(s * 17.6, 22, s * 90, () => columns(m, 'marble', -17, 17, 0, 9, 0.35, 7));
  }
  const [px, pz] = m.local([-347.3, -2705.3]);
  for (const s of [-1, 1]) arcade(m, s < 0 ? -26 : 8.2, s < 0 ? -8.2 : 26, 0, 8, pz + 0.6, 4.4, { wall: 'marble' });
  portal(m, 16.5, 21, 5, px, pz + 2.4, true);
  const [qx, qz] = m.local([-375.9, -2676.9]);
  portal(m, 16.6, 21, 6, qx, qz + 2.6, false);
  for (const at of [[-354, -2660.7], [-392.3, -2700.5]] as XZ[]) minaret(m, ...m.local(at), 40, 2.7, { wall: 'marble', cap: 'turquoise' });
  return m.build();
}
/** Portal of marble with blue-and-white majolica. */
function portal(m: Model, w: number, h: number, d: number, x: number, z: number, open: boolean) {
  const [span, tip, deep] = [w * 0.6, h * 0.76, open ? d : d * 0.7];
  m.panel('marble', [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]], deep, x, 0, z - deep, [arch(span, tip)]);
  m.panel('whiteTile', [[-span * 0.57, tip * 0.6], [span * 0.57, tip * 0.6], [span * 0.57, tip * 1.04], [-span * 0.57, tip * 1.04]], 0.12, x, 0, z, [arch(span, tip).map(([a, b]): XZ => [a, Math.max(b, tip * 0.601)])]);
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) m.box('whiteTile', w * 0.075, h * (i % 2 ? 0.07 : 0.2), 0.12, x + s * w * 0.42, h * (0.05 + i * 0.15 + (i % 2 ? 0.065 : 0)), z + 0.05);
  m.box('frieze', w * 0.66, h * 0.085, 0.14, x, tip * 1.09, z + 0.05);
  m.box('marble', w * 1.03, h * 0.03, d * 1.05, x, h, z - d / 2);
  if (open) return;
  m.box('whiteTile', w, h, d - deep, x, 0, z - d + (d - deep) / 2);
  m.box('wood', 3, 4.6, 0.2, x, 0, z - deep + 0.1);
}

export function islamicCivilization() {
  const m = new Model(-3287, -2648, -16.8);
  const plan = ([[-3374.5, -2682.2], [-3361.1, -2647.4], [-3370.6, -2641.7], [-3358, -2614.8], [-3350.6, -2612.7], [-3342.4, -2575.4], [-3305.4, -2586.6], [-3285, -2595.4], [-3259.9, -2601.2], [-3224.7, -2611.9], [-3198.8, -2620], [-3211.7, -2655.7], [-3207.4, -2657], [-3217.7, -2691.1], [-3230.5, -2725.7], [-3270.1, -2713.8], [-3304.3, -2708], [-3350.1, -2689.4]] as XZ[]).map(p => m.local(p));
  const inner = plan.map(([x, z]): XZ => [x * 0.985, z * 0.978]);
  m.slab('cream', inner, 0, 23);
  m.slab('roof', inner, 23, 0.2);
  // Two tall storeys: pointed windows below, a gallery above, a parapet.
  walls(m, plan, length => {
    m.box('marble', length, 2.6, 0.8, 0, 0, -0.2);
    arcade(m, -length / 2, length / 2, 2.6, 12, 0, 5.2, { wall: 'cream', back: 'glass', share: 0.6 });
    m.box('tile', length, 0.9, 0.2, 0, 14.6, 0);
    arcade(m, -length / 2, length / 2, 15.5, 8, 0, 2.6, { wall: 'cream', back: 'glass', share: 0.7 });
    m.box('marble', length + 0.6, 0.8, 1.2, 0, 23.5, -0.2);
  });
  // A 34-metre portal in the middle of every side.
  for (const [at, w, turn] of [[[-3270.6, -2594.1], 27, 0], [[-3304.8, -2709], 29, 180], [[-3368.5, -2645], 27, 90], [[-3206.5, -2656], 27, -90]] as [XZ, number, number][]) {
    const [x, z] = m.local(at);
    m.within(x, z, turn, () => {
      pishtaq(m, w, 34, 11, 0, 4, { wall: 'cream' });
      steps(m, 'marble', w * 0.8, 6, 9, 0, 8, 0.2, 0.5);
    });
  }
  // The great dome over the hall of the Koran.
  const [x, z] = m.local([-3283.5, -2647.8]);
  const eight = Array.from({ length: 8 }, (_, i): XZ => [x + Math.cos((i + 0.5) * 0.7854) * 29, z + Math.sin((i + 0.5) * 0.7854) * 29]);
  m.slab('cream', eight, 23, 9);
  walls(m, eight, length => arcade(m, -length / 2, length / 2, 23, 9, 0.5, 4, { wall: 'cream', back: 'glass' }));
  m.cylinder('cream', 17.5, 20, 4, x, 32, z, 48);
  dome(m, 'azure', 15.3, x, z, 35, 11, { wall: 'cream', ribs: 48, tall: 1.15 });
  for (let i = 0; i < 24; i++) m.box('glass', 1.6, 5, 0.3, x + Math.sin((i / 24) * Math.PI * 2) * 14.5, 36, z + Math.cos((i / 24) * Math.PI * 2) * 14.5);
  return m.build();
}

export function sheikhantaur() {
  const m = new Model(-1733.5, -1276.8, -15.1);
  hall(m, 13, 6.6, 8.4, 0, 0, 4, { back: 'brick' });
  const [x, z] = m.local([-1735.5, -1276.2]);
  m.box('brick', 7.6, 2, 7.4, x, 6.6, z);
  dome(m, 'green', 3.5, x, z, 8, 1.6);
  pishtaq(m, 6.4, 9, 2.4, x, 5.6);
  // Kaldirgoch-biy: a twelve-sided pyramid instead of a dome.
  const [kx, kz] = m.local([-1737.6, -1314.3]);
  hall(m, 9.4, 7, 8.9, kx, kz, 4.4, { back: 'brick' });
  m.cylinder('brick', 3.4, 3.7, 3, kx, 7, kz, 12);
  m.cylinder('turquoise', 0.12, 3.9, 6, kx, 10, kz, 12);
  pishtaq(m, 6, 9.4, 2.4, kx, kz + 5.6);
  return m.build();
}

const YUNUS: XZ = [-1711.4, -1350.5];
export function yunusKhan() {
  const m = new Model(-1865.4, -1300.3, 0);
  // A small khanaka with a tall portal and two thin turrets.
  hall(m, 15, 8.4, 9, 0, -2, 5, { wall: 'oldBrick', back: 'oldBrick' });
  pishtaq(m, 10, 12.5, 4.5, 0, 6.4, { wall: 'oldBrick', glazed: false });
  for (const s of [-1, 1]) m.cylinder('oldBrick', 0.55, 0.75, 13, s * 5.3, 0, 6, 14);
  dome(m, 'oldBrick', 4.6, 0, -2, 8.4, 1.4, { wall: 'oldBrick', tall: 0.8 });
  return m.build();
}


export function suzukOta() {
  const m = new Model(-4511, -755.9, -14);
  hall(m, 12.6, 6, 12.6, 0, 0, 4, { back: 'brick' });
  dome(m, 'turquoise', 4.4, 0, 0, 6, 2.6);
  pishtaq(m, 7, 8.4, 2.4, 0, 7.6);
  const [x, z] = m.local([-4507.2, -732.4]);
  hall(m, 13.6, 5.6, 9.6, x, z, 3.6, { back: 'lattice' });
  dome(m, 'turquoise', 3.1, x, z, 5.6, 1.8);
  // Low galleries with carved posts on both sides of the yard.
  for (const [cx, cz] of [[-4508.8, -743.2], [-4514.5, -767.4]] as XZ[]) {
    const [gx, gz] = m.local([cx, cz]);
    m.box('brick', 30, 4.2, 5, gx, 0, gz);
    m.box('timber', 33, 0.5, 8, gx, 4.4, gz + (cz < -760 ? 1.5 : -1.5));
    columns(m, 'timber', gx - 15.5, gx + 15.5, gz + (cz < -760 ? 5 : -5), 11, 0.16, 4.4);
  }
  return m.build();
}

export function zayniddin() {
  const m = new Model(-6383.3, -1400.2, facing(0.65, -0.76));
  hall(m, 15.5, 13, 17, 0, -1, 5, { wall: 'oldBrick', back: 'oldBrick' });
  m.cylinder('oldBrick', 5.6, 5.8, 3, 0, 13, -1.5, 24);
  dome(m, 'brick', 5.3, 0, -1.5, 15.4, 1.6, { wall: 'oldBrick', tall: 0.95 });
  pishtaq(m, 14.5, 17, 5, 0, 10.5, { wall: 'oldBrick', glazed: false });
  // Lanterns on the corners of the portal.
  for (const s of [-1, 1]) {
    m.cylinder('oldBrick', 1.2, 1.6, 16, s * 8, 0, 9.4, 16);
    m.cylinder('dark', 0.8, 0.8, 2.2, s * 8, 16, 9.4, 10);
    for (let i = 0; i < 8; i++) m.cylinder('oldBrick', 0.17, 0.17, 2.2, s * 8 + Math.cos(i * 0.785) * 1.1, 16, 9.4 + Math.sin(i * 0.785) * 1.1, 6);
    dome(m, 'turquoise', 1.25, s * 8, 9.4, 18.2, 0.4, { wall: 'oldBrick' });
  }
  const [x, z] = m.local([-6396.4, -1406.6]);
  m.cylinder('oldBrick', 5, 5.2, 4, x, 0, z, 10);
  dome(m, 'oldBrick', 3.7, x, z, 4, 0.6, { wall: 'oldBrick', tall: 0.8 });
  return m.build();
}

export function abulkasym() {
  const m = new Model(-3317.8, 520.5, -7.8);
  const [w, d] = [50, 41];
  for (const [bw, bd, x, z] of [[w, 7, 0, d / 2 - 3.5], [w, 7, 0, 3.5 - d / 2], [7, d - 13, 3.5 - w / 2, 0], [7, d - 13, w / 2 - 3.5, 0]]) m.box('brick', bw - 1.2, 8.4, bd - 1.2, x, 0, z);
  walls(m, [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], length => {
    for (const y of [0, 4.3]) arcade(m, -length / 2, length / 2, y, 4.2, 0.2, 4.2, { back: 'brick', deep: 0.7 });
  });
  for (const [turn, x, z, length] of [[180, 0, d / 2 - 7, w - 14], [0, 0, 7 - d / 2, w - 14], [-90, w / 2 - 7, 0, d - 14], [90, 7 - w / 2, 0, d - 14]]) m.within(x, z, turn, () => {
    for (const y of [0, 4.3]) arcade(m, -length / 2, length / 2, y, 4.2, 0.7, 3.8, { deep: 1.2 });
  });
  pishtaq(m, 14, 15, 7, 0, d / 2 + 1.4);
  for (const s of [-1, 1]) {
    m.cylinder('brick', 1.3, 1.7, 11, (s * w) / 2, 0, d / 2, 18);
    dome(m, 'turquoise', 1.3, (s * w) / 2, d / 2, 11, 0.6);
    dome(m, 'turquoise', 3.2, s * 12, d / 2 - 4, 8.4, 2);
  }
  return m.build();
}
