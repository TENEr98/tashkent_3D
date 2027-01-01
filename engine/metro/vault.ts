import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { facing, net, toward } from './kit.ts';

// Vaults of oriental halls: pointed arches, and a dome that stands on folded sails over a square. Metres; the middle of the square is x = 0, z = 0.

export type Place = [x: number, y: number, z: number];

/** A pointed arch drawn with two arcs a side: half its opening, its height over the foot, the radius of the lower arc and how far that one goes, radians. */
export interface Pointed { half: number; rise: number; r: number; turn: number }
function arcs({ half, rise, r, turn }: Pointed) {
  const cx = half - r, [c, s] = [Math.cos(turn), Math.sin(turn)], [x1, y1] = [cx + r * c, r * s], dy = rise - y1;
  // The upper arc goes on from the lower one without a corner and meets the apex.
  const R = (x1 * x1 + dy * dy) / (2 * (x1 * c - dy * s));
  return { cx, r, turn, R, ux: x1 - R * c, uy: y1 - R * s };
}
/** How high the line runs that lies `out` metres outside of the opening, so far aside. */
export function height(arch: Pointed, out: number, aside: number) {
  const { cx, r, turn, R, ux, uy } = arcs(arch);
  return aside > cx + (r + out) * Math.cos(turn) ? Math.sqrt(Math.max(0, (r + out) ** 2 - (aside - cx) ** 2)) : uy + Math.sqrt((R + out) ** 2 - (aside - ux) ** 2);
}
/** The place on the opening that lies square to a place on the line outside of it. */
function within(arch: Pointed, out: number, aside: number) {
  const { cx, r, turn, R, ux, uy } = arcs(arch), y = height(arch, out, aside), low = aside > cx + (r + out) * Math.cos(turn), [ox, oy, size] = low ? [cx, 0, r] : [ux, uy, R], far = Math.hypot(aside - ox, y - oy);
  return aside < 1e-6 ? [0, arch.rise] : [ox + ((aside - ox) * size) / far, oy + ((y - oy) * size) / far];
}

/** From a to b in n steps. */
export const walk = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
/** Triangles that have shrunk to a line are left out. */
function lean(g: THREE.BufferGeometry) {
  const [p, index, a, b, c] = [g.getAttribute('position'), g.index!, ...Array.from({ length: 3 }, () => new THREE.Vector3())] as [THREE.BufferAttribute, THREE.BufferAttribute, THREE.Vector3, THREE.Vector3, THREE.Vector3], kept: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const three = [0, 1, 2].map(k => index.getX(i + k));
    a.fromBufferAttribute(p, three[0]);
    if (b.fromBufferAttribute(p, three[1]).sub(a).cross(c.fromBufferAttribute(p, three[2]).sub(a)).length() > 1e-7) kept.push(...three);
  }
  return g.setIndex(kept);
}

/**
 * The stones of an arch: its underside from `deep[0]` up to `deep[1]` and its faces there, `band` metres wide. In its own axes: aside, up from the
 * foot, along the passage; `put` takes them into the hall. `stops`: how far aside the outer edge of the face is divided, from the corner to the
 * apex: the painted layer that begins there has the same. Every stone is flat. uv of the underside: metres along the passage and the way from
 * the foot, which begins at `run`; of a face: 10 + metres from the opening and the same way.
 */
export function archway(arch: Pointed, deep: [number, number], band: number, put: (aside: number, up: number, along: number) => Place, { stops = walk(arch.half, 0, 8), faces = [true, true], run: start = 0 }: { stops?: number[]; faces?: [boolean, boolean]; run?: number } = {}) {
  const { cx, r } = arcs(arch), corner = Math.acos(Math.min(1, (arch.half - cx) / (r + band))), shapes: THREE.BufferGeometry[] = [];
  // Below the place where two arches part the face ends at the corner between them.
  const inner = [...walk(0, corner, 2).slice(0, -1).map(t => [cx + r * Math.cos(t), r * Math.sin(t)]), ...stops.map(x => within(arch, band, x))], outer = [...walk(0, corner, 2).slice(0, -1).map(t => [arch.half, (arch.half - cx) * Math.tan(t)]), ...stops.map(x => [x, height(arch, band, x)])];
  const n = inner.length - 1, run = inner.reduce((sum, [x, y], i) => [...sum, i ? sum[i - 1] + Math.hypot(x - inner[i - 1][0], y - inner[i - 1][1]) : start], [] as number[]), [o, e] = [put(0, 0, 0), put(0, 0, 1)];
  for (const s of [1, -1]) {
    for (let i = 0; i < n; i++) shapes.push(...toward(net(1, 1, (p, q) => { const [x, y] = inner[i + q], d = deep[p]; return [...put(x * s, y, d), d, run[i + q]]; }), [0, -1, 0]));
    for (const k of [0, 1]) if (faces[k]) shapes.push(...toward(net(n, 1, (i, j) => { const [x, y] = (j ? outer : inner)[i]; return [...put(x * s, y, deep[k]), 10 + j * band, run[i]]; }), e.map((v, i) => (v - o[i]) * (k ? 1 : -1)) as Place));
  }
  return lean(mergeGeometries(shapes));
}

const v = (p: Place) => new THREE.Vector3(...p);
/**
 * A shell stretched over the lines that go round it: soft in the middle, at `heart`, and folded towards the corners where two lines meet.
 * `round`: 1 flat pieces, more a softer middle. uv: metres of its plan.
 */
export function shell(lines: Place[][], heart: Place, look: Place, { round = 1.55, rings = 3 }: { round?: number; rings?: number } = {}) {
  const c = v(heart), up = new THREE.Vector3();
  // The plane that its rim lies about in.
  for (const line of lines) for (let i = 1; i < line.length; i++) up.add(v(line[i - 1]).sub(c).cross(v(line[i]).sub(c)));
  up.normalize();
  const at = (p: THREE.Vector3, t: number) => { const d = p.clone().sub(c), high = d.dot(up); return d.addScaledVector(up, -high).multiplyScalar(t).addScaledVector(up, high * t ** round).add(c); };
  return toward(lean(mergeGeometries(lines.map(line => {
    const points = line.map(v), on = (s: number) => { const i = Math.min(points.length - 2, Math.floor(s)); return points[i].clone().lerp(points[i + 1], s - i); };
    return facing(net(points.length - 1, rings, (i, j) => { const p = at(points[i], j / rings); return [p.x, p.y, p.z, p.x, p.z]; }, (i, j) => {
      if (!j) return up.toArray();
      const t = j / rings, aside = at(on(Math.min(points.length - 1, i + 0.3)), t).sub(at(on(Math.max(0, i - 0.3)), t)), n = aside.cross(at(points[i], t).sub(at(points[i], t - 0.03))).normalize();
      return n.multiplyScalar(n.dot(up) < 0 ? -1 : 1).toArray();
    }));
  }))), look);
}

/** What is turned about the upright axis and seen from below or within: a profile [radius, height] from the bottom to the top. uv: x + metres round it, metres along it. */
export function turned(profile: [number, number][], n: number, { soft = false, x = 0 } = {}) {
  const sides = profile.slice(1).map(([r, y], i) => { const [dr, dy] = [r - profile[i][0], y - profile[i][1]], long = Math.hypot(dr, dy); return { long, n: [-dy / long, dr / long] }; });
  let run = 0;
  return lean(mergeGeometries(sides.map(({ long, n: flat }, k) => {
    const from = run, [n0, n1] = [k - 1, k + 1].map(o => { const q = sides[o]?.n; if (!soft || !q) return flat; const m = Math.hypot(flat[0] + q[0], flat[1] + q[1]); return [(flat[0] + q[0]) / m, (flat[1] + q[1]) / m]; });
    run += long;
    return facing(net(n, 1, (i, j) => { const a = (i / n) * Math.PI * 2, [r, y] = profile[k + j]; return [Math.cos(a) * r, y, Math.sin(a) * r, x + a * profile[0][0], from + long * j]; }, (i, j) => { const a = (i / n) * Math.PI * 2, [r, y] = j ? n1 : n0; return [Math.cos(a) * r, y, Math.sin(a) * r]; }));
  })));
}

/** A smooth vault along the hall: how high, the radius of its top as far as `turn` radians from the middle, and the radius of its sides below that. */
export interface Barrel { top: number; wide: number; turn: number; sides: number }
/**
 * Places on such a vault: `s` metres along the arch from its top, towards z > 0 when more than 0, and `out` metres into the hall. `inwards`: where it
 * looks there; `along`: which way the arch goes on.
 */
export const barrel = ({ top, wide, turn, sides }: Barrel) => (s: number, out = 0) => {
  const a = Math.abs(s), side = s < 0 ? -1 : 1, upper = a < wide * turn, t = upper ? a / wide : turn + (a - wide * turn) / sides, r = (upper ? wide : sides) - out;
  const [cz, cy] = upper ? [0, top - wide] : [(wide - sides) * Math.sin(turn), top - wide + (wide - sides) * Math.cos(turn)];
  return { y: cy + r * Math.cos(t), z: side * (cz + r * Math.sin(t)), inwards: [0, -Math.cos(t), -side * Math.sin(t)] as Place, along: [0, -Math.sin(t) * side, Math.cos(t)] as Place };
};

export interface Sails {
  /** Half the square between the faces of the four arches, and how much nearer than they the painted layer stands. */
  half: number; proud: number;
  /** The arches about it, the height of their feet, the width of their stones. */
  arch: Pointed; foot: number; band: number;
  /** Width of the plain border of a sail, and how far it lies behind what is over it. */
  border: number; step: number;
  /** Heights: the apex of a rib, where two ribs cross, where the drum ends. */
  apex: number; cross: number; top: number;
  /** How deep the large sail of a corner is sunk in its middle, and the small ones beside it. */
  deep: [large: number, small: number];
}
/** Where the painted layer divides the edge of an arch: for archway(). */
export const sailStops = ({ half, proud, border }: Sails) => { const d = half - proud, low = d / Math.sqrt(3); return [half, ...walk(d, low, 3).slice(1), low - (border * 2) / Math.sqrt(3), ...walk(low - (border * 2) / Math.sqrt(3), d * Math.tan(Math.PI / 12), 2).slice(1), ...walk(d * Math.tan(Math.PI / 12), 0, 2).slice(1)]; };
/**
 * From four arches to a circle. Eight ribs, straight in plan, cross between the arches and mark a dodecagon; between them hang folded sails, a
 * large one in every corner and a small one at each side of it; above them stands a drum of twelve sides. `fine`: 2 for what is seen closely;
 * `sides`: of the circle over the drum.
 * uv of a border: 50 + metres along it, and metres from its lower edge; of the ledge under the circle 40 + metres; of all else metres.
 */
export function sails(shape: Sails, fine = 2, sides = 48) {
  const { half, proud, arch, foot, band, border, step, apex, cross, top, deep } = shape, d = half - proud, [c, s] = [Math.sqrt(3) / 2, 0.5], stops = sailStops(shape).map((z, i) => (i ? z : d));
  const mirror = ([x, y, z]: Place): Place => [z, y, x], rim = (z: number): Place => [d, foot + height(arch, band + border, Math.abs(z)), z], inner = stops.map(rim), [low, near, leave] = [3, 4, 6];
  // A rib in plan: from one arch over its apex and the crossing down to the next arch, `a` metres from the apex, `out` metres outside.
  const reach = d * Math.tan(Math.PI / 12), last = d / Math.sqrt(3), fall = [apex - inner[leave][1], apex - cross, apex - inner[low][1]], bend = (fall[2] / last - fall[1] / reach) / (last - reach);
  const rib = (a: number, out = 0): Place => [c * (d + out) - s * a, apex - (a < 0 ? fall[0] * (0.6 * (-a / reach) + 0.4 * (a / reach) ** 2) : (fall[1] / reach - bend * reach) * a + bend * a * a), s * (d + out) + c * a];
  const lip = walk(-15, 15, 2 * fine).map(a => rib(d * Math.tan((a * Math.PI) / 180))), back = walk(-15, 15, 2 * fine).map(a => rib(d * Math.tan((a * Math.PI) / 180), step));
  const hang = walk(reach, last, 3).map(a => mirror(rib(a))), behind = walk(reach, last, 3).map(a => mirror(rib(a, step))), on = hang.map(([x, y, z]): Place => [x - s * border, y + border * 0.6, z - c * border]);
  // Where lines meet they end in the same place.
  const k = (d + step) * (Math.sqrt(3) - 1), corner: Place = [(c * (d + step) - s * (d - border)) * 2, cross, (c * (d - border) - s * (d + step)) * 2];
  [lip[0], back[0], back[back.length - 1], on[0]] = [inner[leave], inner[leave], corner, corner];
  [hang[3], behind[3], on[3], behind[0]] = [inner[low], inner[low], inner[near], [k, cross, k]];

  const strip = (a: Place[], b: Place[], look: Place, flag?: number) => {
    const run = a.reduce((sum, p, i) => [...sum, i ? sum[i - 1] + v(p).distanceTo(v(a[i - 1])) : 0], [] as number[]);
    return toward(net(a.length - 1, 1, (i, j) => { const p = (j ? b : a)[i]; return [...p, ...(flag ? [flag + run[i], j * border] : [p[0] + p[2], p[1]])] as [number, number, number, number, number]; }), look);
  };
  const blue: THREE.BufferGeometry[] = [], under: THREE.BufferGeometry[] = [], down: Place = [0, -1, 0];
  const [tip, head] = [inner[0], behind[0]], chord = [head[0] - tip[0], head[1] - tip[1]], long = Math.hypot(chord[0] * Math.SQRT2, chord[1]), sunk = [(chord[1] / long) * deep[0] / Math.SQRT2, (-chord[0] * Math.SQRT2 / long) * deep[0]], mid = tip[0] + chord[0] * 0.47 + sunk[0];
  const edge = [inner.slice(0, low + 1), [...behind].reverse()];
  blue.push(...shell([...edge, ...edge.map(line => line.map(mirror).reverse()).reverse()], [mid, tip[1] + chord[1] * 0.47 + sunk[1], mid], [-1, -0.8, -1], { round: 1.9, rings: 5 }));
  const small = [0, 1, 2].map(i => (inner[near][i] + inner[leave][i] + corner[i]) / 3 + [0.7, 0.62, 0.36][i] * deep[1]) as Place;
  for (const turn of [(p: Place) => p, mirror]) {
    const all = (line: Place[]) => line.map(turn), look = turn([-1, -0.6, -0.4]), wall = turn([-c, 0, -s]), rail = lip.map(([x, y, z]): Place => [x, y + border, z]);
    blue.push(...strip(all(hang), all(on), look, 50), ...shell([all(inner.slice(near, leave + 1)), all(back), all([...on])], turn(small), look, { rings: 2 }));
    under.push(...strip(all(hang), all(behind), down), ...strip(all(lip), all(back), down));
    blue.push(...strip(all(lip), all(rail), wall, 50), ...strip(all(rail), all(rail.map(([x, , z]): Place => [x, top, z])), wall));
  }
  // Along an arch: the step from its stones, the border, and over the apex the drum.
  const both = (line: Place[]) => [...line, ...line.slice(0, -1).reverse().map(([x, y, z]): Place => [x, y, -z])], [stone, outer] = [[half, half], [d, d]].map(([x, first]) => both(stops.map((z, i): Place => [x, foot + height(arch, band, i ? z : first), i ? z : first]))), crown = both(inner.slice(leave));
  under.push(...strip(stone, outer, down));
  blue.push(...strip(outer, both(inner), [-1, 0, 0], 50), ...strip(crown, crown.map(([x, , z]): Place => [x, top, z]), [-1, 0, 0]));
  const four = (shapes: THREE.BufferGeometry[]) => { const one = lean(mergeGeometries(shapes)); return mergeGeometries([0, 1, 2, 3].map(i => one.clone().rotateY((i * Math.PI) / 2))); };
  // The ledge between the twelve sides of the drum and the circle that fits into them: two rims with different numbers of corners.
  const rims = [[24 * fine, (a: number) => d / Math.cos(((a + Math.PI / 12) % (Math.PI / 6)) - Math.PI / 12)], [sides, () => d - 0.012]] as [number, (a: number) => number][], spots = rims.map(([n, r]) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI * 2; return [Math.cos(a) * r(a), top, Math.sin(a) * r(a)]; })), all = spots.flat(), index: number[] = [];
  for (let i = 0, j = 0, from = spots[0].length; i < rims[0][0] || j < sides;) { const wide = (i + 1) / rims[0][0] <= (j + 1) / sides; index.push(i, wide ? ++i : from + j, wide ? from + j : from + ++j); }
  const ledge = facing(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(all.flat(), 3)).setAttribute('normal', new THREE.Float32BufferAttribute(all.flatMap(() => [0, -1, 0]), 3)).setAttribute('uv', new THREE.Float32BufferAttribute(all.flatMap(([x, , z]) => [40 + x, z]), 2)).setIndex(index));
  /** `blue`: what looks into the hall; `under`: the narrow undersides of its steps; the circle that they carry. */
  return { blue: four(blue), under: mergeGeometries([four(under), ledge]), round: d - 0.012 };
}
