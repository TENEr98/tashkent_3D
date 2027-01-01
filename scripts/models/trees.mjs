// Grows the trees of Tashkent and writes public/models/trees-far.* (simple models, the first to load) and trees-near.* (full ones).
//
// The generator is EZ-Tree by Daniel Greenheck, MIT, https://github.com/dgreenheck/ez-tree. The site does not need it, so it is
// not among the dependencies of the project. In an empty folder <tools>:
//   npm install @dgreenheck/ez-tree@1.1.0 three@0.188.0 sharp@0.35.6
//   photos/bark/<name>_Diffuse.jpg, _Displacement.jpg, _AO.jpg   1K jpg from https://polyhaven.com/a/<name>, CC0
//   photos/leaf/<number>/   unpacked LeafSet<number>_1K-PNG.zip from https://ambientcg.com, CC0
// which ones is written in SPECIES below. Then: node scripts/models/trees.mjs <tools>
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { TREES } from '../../engine/ground/planting.ts';
import { treeGeometry, unpack } from '../../engine/ground/treeModels.ts';
import { dice, pictures } from './tree-tiles.mjs';

const TOOLS = path.resolve(process.argv[2] ?? '.');
const from = file => import(pathToFileURL(path.join(TOOLS, 'node_modules', file)).href);
// It loads its own pictures as soon as it is imported; nobody needs them here.
globalThis.document = { createElementNS: () => ({ addEventListener() {}, removeEventListener() {}, set src(_) {} }) };
const THREE = await from('three/build/three.module.js');
const { Tree } = await from('@dgreenheck/ez-tree/build/ez-tree.es.js');

const { PI, hypot, sqrt, min, max, round, floor } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v));

/**
 * Sizes are metres, for the three trees of a kind whose heights are in planting.ts: `girth` radius of the trunk at the ground,
 * `clear` how high the crown begins. `ez` are options of the generator in its own units, about 40 cm.
 * `crown`: radius of the crown at a height from 0 (its foot) to 1 (its top). `cards`: how many twigs the full model has.
 * `bark`: which photograph, and how it is changed. `leaf`: which photographed leaves (none: drawn), how many on a twig, how big they
 * are against it, and the twig itself. `mean`: how much light they throw back, red, green and blue, 0 to 1. `twig`: length of a twig with leaves. `flat`: twigs lie level (1) or stand at any angle (0). `droop`: they hang.
 */
export const SPECIES = {
  plane: {
    bark: ['japanese_sycamore', { crop: { left: 0, top: 512, width: 1024, height: 1024 }, contrast: 1.2, mean: [0.29, 0.285, 0.215] }],
    leaf: { seed: 1, count: 24, long: 0.31, wide: 0.3, mean: [0.13, 0.205, 0.055], fruit: 4, twig: { colour: [0.16, 0.13, 0.085], width: 0.012, sides: 6, spread: 0.8, reach: 0.62 } },
    girth: [0.46, 0.55, 0.38], clear: [4.2, 4.8, 3.6], seeds: [11, 24, 37], cards: 3100, twig: 1.25, flat: 0.45, droop: 0.25,
    crown: t => sqrt(max(0, 1 - ((t - 0.42) / 0.6) ** 2)) * (t < 0.42 ? 0.72 + 0.28 * (t / 0.42) : 1),
    ez: { levels: 3, length: [13, 20, 11, 5.5], radius: [1.25, 0.62, 0.6, 0.62], children: [5, 5, 5], angle: [0, 46, 46, 48], start: [0, 0.6, 0.2, 0.15], gnarliness: [0.04, 0.1, 0.13, 0.12], taper: [0.3, 0.6, 0.7, 0.8], sections: [8, 9, 6, 3], force: 0.012 },
    leaves: { count: 14, start: 0.05, angle: 50 },
  },
  poplar: {
    bark: ['tree_bark_03', { crop: { left: 260, top: 0, width: 512, height: 1024 }, mean: [0.165, 0.16, 0.13] }],
    leaf: { sets: [['004', 'up', [0, 1, 2, 5]]], seed: 2, count: 62, long: 0.19, wide: 0.26, mean: [0.08, 0.138, 0.044], twig: { colour: [0.2, 0.18, 0.13], width: 0.012, sides: 9, spread: 0.75, reach: 0.6 } },
    girth: [0.34, 0.4, 0.28], clear: [1.6, 1.9, 1.3], seeds: [5, 18, 63], cards: 2900, twig: 0.85, flat: 0, droop: -0.35,
    crown: t => min(1, 0.55 + t * 2.2) * (t > 0.45 ? 1 - ((t - 0.45) / 0.57) ** 2.2 : 1),
    ez: { levels: 2, length: [46, 13, 5], radius: [0.85, 0.34, 0.55], children: [44, 4], angle: [0, 30, 26], start: [0, 0.03, 0.25], gnarliness: [0.015, 0.05, 0.08], taper: [0.72, 0.75, 0.8], sections: [16, 6, 3], force: 0.02 },
    leaves: { count: 15, start: 0, angle: 34 },
  },
  elm: {
    bark: ['bark_willow_02', { mean: [0.19, 0.17, 0.14] }],
    leaf: { sets: [['005', 'up', [1, 2]]], seed: 3, count: 95, long: 0.145, wide: 0.3, mean: [0.088, 0.142, 0.054], twig: { colour: [0.13, 0.1, 0.075], width: 0.012, sides: 11, spread: 0.8, reach: 0.62 } },
    girth: [0.24, 0.29, 0.2], clear: [2.5, 2.8, 2.2], seeds: [7, 42, 29], cards: 3000, twig: 0.8, flat: 0.25, droop: 0, rough: 0.35,
    crown: t => sqrt(max(0, 1 - ((t - 0.47) / 0.53) ** 2)) ** 0.85,
    ez: { levels: 3, length: [7, 8, 6, 3.6], radius: [0.7, 0.5, 0.6, 0.65], children: [9, 6, 3], angle: [0, 66, 48, 45], start: [0, 0.7, 0.2, 0.2], gnarliness: [0.02, 0.09, 0.12, 0.15], taper: [0.2, 0.6, 0.7, 0.8], sections: [6, 6, 5, 3], force: 0.008 },
    leaves: { count: 14, start: 0.05, angle: 45 },
  },
  apricot: {
    bark: ['sakura_bark', { mean: [0.17, 0.125, 0.1] }],
    leaf: { sets: [['024', 'up', [0, 1, 2, 4]], ['023', 'right', [0, 2]]], seed: 4, count: 46, long: 0.19, wide: 0.36, mean: [0.125, 0.19, 0.055], blossom: true, twig: { colour: [0.15, 0.07, 0.045], width: 0.013, sides: 9, spread: 0.8, reach: 0.62 } },
    girth: [0.17, 0.2, 0.14], clear: [1.5, 1.6, 1.35], seeds: [3, 16, 51], cards: 2200, twig: 0.62, flat: 0.3, droop: 0.1,
    crown: t => sqrt(max(0, 1 - ((t - 0.4) / 0.62) ** 2)) * (t < 0.4 ? 0.62 + 0.38 * (t / 0.4) : 1),
    ez: { levels: 3, length: [4.2, 8, 5.4, 3.2], radius: [0.42, 0.62, 0.62, 0.62], children: [4, 4, 5], angle: [0, 50, 48, 46], start: [0, 0.72, 0.3, 0.15], gnarliness: [0.09, 0.14, 0.15, 0.16], taper: [0.2, 0.6, 0.7, 0.8], sections: [5, 7, 5, 3], force: 0.004 },
    leaves: { count: 14, start: 0.05, angle: 50 },
  },
  spruce: {
    bark: ['pine_bark', { mean: [0.165, 0.135, 0.115], calm: 0.25 }],
    leaf: { sets: [['019', 'left', null, 0]], seed: 5, count: 30, long: 0.36, wide: 0.1, open: 0.3, half: 0.42, mean: [0.06, 0.102, 0.068], evergreen: true, twig: { colour: [0.12, 0.08, 0.05], width: 0.014, sides: 15, spread: 0.62, reach: 0.5 } },
    girth: [0.19, 0.24, 0.15], clear: [0.35, 0.5, 0.25], seeds: [9, 21, 34], cards: 2900, twig: 0.95, flat: 0.8, droop: 0.22, evergreen: true,
    crown: t => max(0.04, (1 - t) ** 0.86) * (t < 0.06 ? 0.8 + t * 3.3 : 1),
    ez: { levels: 2, length: [32, 11, 5], radius: [0.6, 0.16, 0.5], children: [104, 4], angle: [0, 86, 48], start: [0, 0.01, 0.12], gnarliness: [0.01, 0.02, 0.04], taper: [0.9, 0.8, 0.8], sections: [14, 5, 2], force: -0.0012 },
    leaves: { count: 11, start: 0, angle: 38 },
  },
  maple: {
    bark: ['bark_brown_02', { mean: [0.195, 0.175, 0.145], calm: 0.45 }],
    leaf: { sets: [['010', 'up']], seed: 6, count: 34, long: 0.235, wide: 0.38, mean: [0.12, 0.19, 0.048], twig: { colour: [0.14, 0.1, 0.07], width: 0.012, sides: 8, spread: 0.8, reach: 0.62 } },
    girth: [0.23, 0.28, 0.19], clear: [2.7, 3.1, 2.4], seeds: [13, 8, 45], cards: 2500, twig: 0.92, flat: 0.4, droop: 0.2,
    crown: t => sqrt(max(0, 1 - ((t - 0.38) / 0.63) ** 2)) * (t < 0.38 ? 0.6 + 0.4 * (t / 0.38) : 1),
    ez: { levels: 3, length: [14, 11, 6.5, 4], radius: [0.6, 0.45, 0.6, 0.62], children: [8, 4, 4], angle: [0, 46, 46, 44], start: [0, 0.42, 0.25, 0.15], gnarliness: [0.03, 0.07, 0.1, 0.12], taper: [0.4, 0.6, 0.7, 0.8], sections: [8, 6, 5, 3], force: 0.01 },
    leaves: { count: 14, start: 0.05, angle: 48 },
  },
};

/** The generator without its meshes: keeps the branches as lines with a thickness, and the places of the leaves. */
class Skeleton extends Tree {
  limbs = [];
  tips = [];
  generateChildBranches(count, level, sections) {
    this.limbs.push({ level: level - 1, sections });
    const old = this.branchQueue.length;
    super.generateChildBranches(count, level, sections);
    const [foot, end] = [sections[0].origin, sections.at(-1).origin];
    for (const branch of this.branchQueue.slice(old)) {
      // Nothing in nature is of one length; the last twigs of a branch are the shortest.
      const along = branch.origin.distanceTo(foot) / max(0.01, end.distanceTo(foot));
      branch.length *= this.luck(1.15, 0.8) * (level > 1 ? 1.1 - 0.45 * along : 1);
    }
  }
  generateLeaves(sections) {
    this.limbs.push({ level: this.options.branch.levels, sections });
    super.generateLeaves(sections);
  }
  generateLeaf(origin, orientation) {
    this.tips.push({ at: origin.clone(), way: new THREE.Vector3(0, 1, 0).applyEuler(orientation) });
  }
  createBranchesGeometry() {}
  createLeavesGeometry() {}
}

const byLevel = list => Object.fromEntries(list.map((v, i) => [i, v]));

/** Points of a line that matter: what lies within `slack` of a straight piece is left out. */
function thin(line, slack) {
  if (line.length < 3) return line;
  const [a, b] = [line[0], line.at(-1)];
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const len2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1;
  let [worst, at] = [0, 0];
  for (let i = 1; i < line.length - 1; i++) {
    const p = line[i];
    const t = clamp(((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / len2);
    const off = hypot(p[0] - a[0] - d[0] * t, p[1] - a[1] - d[1] * t, p[2] - a[2] - d[2] * t) + Math.abs(p[3] - a[3] - (b[3] - a[3]) * t);
    if (off > worst) [worst, at] = [off, i];
  }
  return worst <= slack ? [a, b] : [...thin(line.slice(0, at + 1), slack).slice(0, -1), ...thin(line.slice(at), slack)];
}

/** One tree in metres: `limbs` are lines of [x, y, z, radius], `twigs` have a foot, a direction and a face. */
export function grow(name, n) {
  const kind = SPECIES[name];
  const { ez } = kind;
  const [H, R, girth, clear, seed] = [TREES[name].height[n], TREES[name].radius[n], kind.girth[n], kind.clear[n], kind.seeds[n]];
  const random = dice(seed * 1013);
  const tree = new Skeleton();
  tree.luck = random;
  const o = tree.options;
  Object.assign(o, { seed, type: kind.evergreen ? 'evergreen' : 'deciduous' });
  o.branch.levels = ez.levels;
  for (const key of ['length', 'radius', 'children', 'angle', 'start', 'gnarliness', 'taper', 'sections']) o.branch[key] = byLevel(ez[key]);
  o.branch.segments = byLevel([3, 3, 3, 3]);
  o.branch.twist = byLevel([0, 0, 0, 0]);
  o.branch.force.strength = ez.force;
  Object.assign(o.leaves, kind.leaves);
  tree.generate();

  // To the wanted size: heights and thickness first, then the crown is pressed into its outline, a little uneven.
  const trunk = tree.limbs[0].sections;
  const tops = tree.tips.map(t => t.at.y).sort((a, b) => a - b);
  const [low, high] = [tops[floor(tops.length * 0.01)], tops[floor(tops.length * 0.995)]];
  // Leaves are spread over the height the way the outline is wide, or a single leader would stick out of a round crown.
  const room = Array.from({ length: 41 }, () => 0);
  for (let i = 1; i <= 40; i++) room[i] = room[i - 1] + max(0.05, kind.crown((i - 0.5) / 40)) ** 1.6;
  const spread = y => {
    let [a, b] = [0, tops.length];
    while (a < b) { const m = (a + b) >> 1; if (tops[m] < y) a = m + 1; else b = m; }
    const share = (a / tops.length) * room[40];
    const i = max(1, room.findIndex(v => v >= share));
    return (i - 1 + (share - room[i - 1]) / (room[i] - room[i - 1])) / 40;
  };
  const foot = clear + kind.twig * 0.3;
  const lift = y => {
    if (y < low) return (y / low) * foot;
    const t = (y - low) / (high - low);
    return foot + (t > 1 ? 1 + (t - 1) * 0.1 : t * 0.45 + spread(y) * 0.55) * (H - foot - kind.twig * 0.35);
  };
  const thick = girth / trunk[0].radius;
  const phase = [random(6.28), random(6.28), random(6.28)];
  const rough = kind.rough ?? 1;
  const outline = (t, a) => R * kind.crown(clamp(t)) * (1 + rough * (0.07 * Math.sin(3 * a + phase[0] + t * 4) + 0.06 * Math.sin(5 * a + phase[1] - t * 7) + 0.05 * Math.sin(2 * a + phase[2] + t * 11)));
  const flat = (H / high) || 1;
  const place = p => [p.x * flat, lift(p.y), p.z * flat];
  const [ROWS, COLS] = [10, 14];
  const reach = Array.from({ length: ROWS * COLS }, () => []);
  const cellOf = (x, y, z) => [clamp((y - clear) / (H - clear)) * (ROWS - 1), ((Math.atan2(z, x) / (2 * PI) + 1) % 1) * COLS];
  for (const t of tree.tips) {
    const [x, y, z] = place(t.at);
    const [row, col] = cellOf(x, y, z);
    reach[round(row) * COLS + (floor(col) % COLS)].push(hypot(x, z));
  }
  const farthest = reach.map(list => { list.sort((a, b) => a - b); return list.length ? list[floor(list.length * 0.88)] : 0; });
  // Blurred, so that neighbouring branches are moved alike.
  const press = Array.from({ length: ROWS * COLS }, (_, i) => {
    const [row, col] = [floor(i / COLS), i % COLS];
    let [sum, weight] = [0, 0];
    for (let dr = -1; dr <= 1; dr++) for (let dc = -2; dc <= 2; dc++) {
      const r = row + dr;
      if (r < 0 || r >= ROWS) continue;
      const f = farthest[r * COLS + ((col + dc + COLS) % COLS)];
      if (!f) continue;
      const w = (dr ? 0.5 : 1) * [1, 0.6, 0.25][Math.abs(dc)];
      sum += f * w; weight += w;
    }
    return weight ? clamp((outline(row / (ROWS - 1), ((col + 0.5) / COLS) * 2 * PI) - kind.twig * 0.45) / (sum / weight), 0.3, 2.6) : 1;
  });
  const fit = (p, trunk) => {
    const [x, low, z] = place(p);
    // Single twigs do not hang down to the ground.
    const y = trunk ? low : max(low, clear * 0.85);
    if (y < clear * 0.5) return [x, y, z];
    const [row, col] = cellOf(x, y, z);
    const [r0, c0] = [min(ROWS - 2, floor(row)), floor(col - 0.5 + COLS) % COLS];
    const [fr, fc] = [row - r0, (col - 0.5 + COLS) % 1];
    const at = (r, c) => press[r * COLS + (c % COLS)];
    const k = (at(r0, c0) * (1 - fc) + at(r0, c0 + 1) * fc) * (1 - fr) + (at(r0 + 1, c0) * (1 - fc) + at(r0 + 1, c0 + 1) * fc) * fr;
    let s = 1 + (k - 1) * clamp((y - clear * 0.5) / (clear * 0.7));
    // What still sticks out is drawn in.
    const [r, edge] = [hypot(x, z) * s, max(kind.twig * 0.4, outline((y - clear) / (H - clear), Math.atan2(z, x)) - kind.twig * 0.4)];
    if (r > edge) s *= (edge + (r - edge) * 0.2) / r;
    return [x * s, y, z * s];
  };
  const limbs = tree.limbs.map(({ level, sections }) => ({ level, line: sections.map(s => [...fit(s.origin, !level), max(0.004, s.radius * thick)]) }));
  const twigs = [];
  for (const { at, way } of tree.tips) {
    const p = fit(at);
    twigs.push({ p, way });
  }
  // As many twigs as wanted, evenly thinned out.
  while (twigs.length > kind.cards) twigs.splice(floor(random(twigs.length)), 1);
  const middle = clear + (H - clear) * 0.45;
  for (const twig of twigs) {
    const out = new THREE.Vector3(twig.p[0] / R, (twig.p[1] - middle) / (H - clear), twig.p[2] / R);
    const way = twig.way.clone().multiplyScalar(0.8).addScaledVector(out, 0.55);
    way.y -= kind.droop + random(0.15, -0.15);
    way.normalize();
    // The skirt of a spruce touches the ground but does not go into it.
    if (twig.p[1] + way.y * kind.twig * 1.2 < 0.3) way.setY(max(way.y, (0.3 - twig.p[1]) / kind.twig / 1.2)).normalize();
    // The face of a twig looks up, more or less.
    const level = new THREE.Vector3(0, 1, 0).addScaledVector(way, -way.y).normalize();
    const face = level.applyAxisAngle(way, (random(1, -1) + random(1, -1)) * 0.5 * PI * (1 - kind.flat * 0.75));
    Object.assign(twig, { way, face, size: kind.twig * random(1.18, 0.78), luck: random(), fold: random(0.55, 0.1) });
  }
  return { name, H, R, girth, clear, limbs, twigs };
}

/** Share of the sky seen from a place in the crown, by the leaves met on the way out. */
function skylight({ H, R, twigs }) {
  const step = 0.55;
  const [nx, ny] = [Math.ceil((R * 2.4) / step), Math.ceil((H + 1) / step)];
  const leaves = new Float32Array(nx * nx * ny);
  const cell = (x, y, z) => { const [i, j, k] = [floor(x / step + nx / 2), floor(y / step), floor(z / step + nx / 2)]; return i < 0 || k < 0 || j < 0 || i >= nx || k >= nx || j >= ny ? -1 : (j * nx + k) * nx + i; };
  for (const { p, way, size } of twigs) for (const t of [0.3, 0.55, 0.8]) {
    const c = cell(p[0] + way.x * size * t, p[1] + way.y * size * t, p[2] + way.z * size * t);
    if (c >= 0) leaves[c] += (size * size * 0.5 * 0.5) / 3 / step ** 3;
  }
  const rays = [];
  for (let i = 0; i < 26; i++) { const y = 0.06 + (0.94 * (i + 0.5)) / 26; const a = i * 2.39996; const r = sqrt(1 - y * y); rays.push([r * Math.cos(a), y, r * Math.sin(a), 0.35 + y]); }
  return (x, y, z) => {
    let [seen, all] = [0, 0];
    for (const [dx, dy, dz, weight] of rays) {
      let depth = 0;
      for (let s = step * 0.7; s < 2 * H; s += step) {
        const [px, py, pz] = [x + dx * s, y + dy * s, z + dz * s];
        if (py > H || hypot(px, pz) > R * 1.2) break;
        const c = cell(px, py, pz);
        if (c >= 0) depth += leaves[c] * step * 0.5;
      }
      seen += Math.exp(-depth) * weight; all += weight;
    }
    return seen / all;
  };
}

/** The same tree for a distance: thin branches gone, neighbouring twigs joined into one bigger piece. */
function simplify(tree, count) {
  const kind = SPECIES[tree.name];
  const random = dice(count);
  const { twigs } = tree;
  const centre = t => [0, 1, 2].map(i => t.p[i] + [t.way.x, t.way.y, t.way.z][i] * t.size * 0.5);
  const middles = twigs.map(centre);
  // Seeds as far from each other as they can be.
  const seeds = [floor(random(twigs.length))];
  const gap = middles.map(m => hypot(...m.map((v, i) => v - middles[seeds[0]][i])));
  while (seeds.length < count) {
    const next = gap.indexOf(max(...gap));
    seeds.push(next);
    middles.forEach((m, i) => { gap[i] = min(gap[i], hypot(...m.map((v, k) => v - middles[next][k]))); });
  }
  const groups = seeds.map(() => []);
  middles.forEach((m, i) => {
    let [best, at] = [Infinity, 0];
    seeds.forEach((s, k) => { const d = hypot(...m.map((v, j) => v - middles[s][j])); if (d < best) [best, at] = [d, k]; });
    groups[at].push(i);
  });
  const joined = groups.filter(g => g.length).map(group => {
    const mean = [0, 1, 2].map(i => group.reduce((s, g) => s + middles[g][i], 0) / group.length);
    const way = group.reduce((s, g) => s.add(twigs[g].way), new THREE.Vector3()).normalize();
    const size = kind.twig * clamp(1.25 + 0.42 * sqrt(group.length), 1.5, 2.6);
    const face = twigs[group[0]].face.clone();
    face.addScaledVector(way, -face.dot(way)).normalize();
    // It ends where the farthest of its twigs did, so the outline stays.
    const along = p => p[0] * way.x + p[1] * way.y + p[2] * way.z;
    const end = max(...group.map(g => along(twigs[g].p) + twigs[g].way.dot(way) * twigs[g].size * 0.92));
    const back = end - along(mean) - size;
    const p = mean.map((v, i) => v + [way.x, way.y, way.z][i] * back);
    p[1] += max(0, 0.45 - min(p[1], p[1] + way.y * size));
    return { p, way, face, size, luck: random(), fold: random(0.6, 0.2) };
  });
  return { ...tree, twigs: joined, limbs: tree.limbs.filter(l => l.line[0][3] > tree.girth * 0.07 || l.level < 2) };
}

export function family(name, n) {
  const full = grow(name, n);
  const sky = skylight(full);
  const [near, far] = [full, simplify(full, { plane: 620, poplar: 620, elm: 460, apricot: 320, spruce: 480, maple: 460 }[name])];
  for (const { line } of full.limbs) for (const p of line) p.push(sky(p[0], p[1], p[2]));
  return Object.fromEntries([['near', near, 0.012, 11_900], ['far', far, 0.05, 2700]].map(([key, tree, slack, most]) => {
    for (const t of tree.twigs) t.sky = sky(t.p[0] + t.way.x * t.size * 0.55, t.p[1] + t.way.y * t.size * 0.55, t.p[2] + t.way.z * t.size * 0.55);
    // Branches are drawn with fewer and fewer points until the tree is light enough.
    for (;; slack *= 1.12) {
      const lighter = { ...tree, limbs: tree.limbs.map(({ level, line }) => ({ level, line: thin(line, slack * (level ? 1 : 0.6)) })) };
      const { buffer, byteOffset, byteLength } = pack([lighter]);
      if (treeGeometry(unpack(buffer.slice(byteOffset, byteOffset + byteLength))[0], key === 'far').index.count / 3 <= most) return [key, lighter];
    }
  }));
}

/** Two bytes for a direction. */
function octa({ x, y, z }) {
  const s = Math.abs(x) + Math.abs(y) + Math.abs(z);
  let [u, v] = [x / s, z / s];
  if (y < 0) [u, v] = [(1 - Math.abs(v)) * (u < 0 ? -1 : 1), (1 - Math.abs(u)) * (v < 0 ? -1 : 1)];
  return (round((u * 0.5 + 0.5) * 255) << 8) | round((v * 0.5 + 0.5) * 255);
}

/** The layout is read by `unpack` in src/city/treeModels.ts. Millimetres and bytes, all of it in 16-bit numbers. */
export function pack(trees) {
  const kinds = Object.keys(SPECIES);
  const body = [];
  const head = trees.map(t => {
    for (const { line } of t.limbs) {
      body.push(line.length);
      for (const [x, y, z, r, sky] of line) body.push(round(x * 1000), round(y * 1000), round(z * 1000), round(r * 10000), round(sky * 255));
    }
    for (const { p, way, face, size, luck, fold, sky } of t.twigs) {
      const side = new THREE.Vector3(way.z, 0, -way.x);
      if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
      side.normalize();
      const turn = (Math.atan2(face.dot(new THREE.Vector3().crossVectors(way, side)), face.dot(side)) / (2 * PI) + 1) % 1;
      body.push(...p.map(v => round(v * 1000)), octa(way), (floor(turn * 255.99) << 8) | round(clamp(fold) * 255), round(size * 1000), (round(sky * 255) << 8) | floor(luck * 255.99));
    }
    return [kinds.indexOf(t.name), round(t.H * 100) / 100, round(t.R * 100) / 100, t.clear, t.limbs.length, t.twigs.length];
  });
  let text = JSON.stringify(head);
  text += ' '.repeat((4 - (Buffer.byteLength(text) % 4)) % 4);
  const length = Buffer.alloc(4);
  length.writeUInt32LE(text.length);
  return Buffer.concat([length, Buffer.from(text), Buffer.from(Int16Array.from(body, v => (v > 32767 ? v - 65536 : v)).buffer)]);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = process.argv[3] ?? fileURLToPath(new URL('../../public/models/', import.meta.url));
  const grown = Object.keys(SPECIES).flatMap(name => [0, 1, 2].map(n => family(name, n)));
  const [near, far] = await pictures(path.join(TOOLS, 'photos'), Object.values(SPECIES), 512, 128);
  for (const [name, data] of [['near.bin', pack(grown.map(g => g.near))], ['far.bin', pack(grown.map(g => g.far))], ['near.webp', near], ['far.webp', far]]) {
    writeFileSync(path.join(out, `trees-${name}`), data);
    console.log(`trees-${name}`, Math.round(data.length / 1024), 'KB');
  }
}
