import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LIMITS } from './model.ts';
import type { Place, Signs } from './signs.ts';
import { Room, type Skin, SkinMaterial, type SkinName } from './skin.ts';

export type Point = [z: number, y: number];
export interface Bays { step: number; count: number; half?: number }
/** Colour of a place on a surface: one for all of it, or by where it is. */
export type Paint = string | ((x: number, y: number, z: number) => THREE.Color);

/**
 * Builds a station out of shapes as the scene that model.ts reads: named nodes, and in each of them one mesh for every look.
 * Metres; x along the platform, its floor at y = 0, the first track where z > 0.
 */
export class StationKit {
  readonly scene = new THREE.Scene();
  readonly rooms: Room[] = [];
  /** How bright the light is that was worked out beforehand. */
  readonly bright = { value: 1 };
  /** Numbers of the ways out beyond each end, see finish(). */
  readonly exits: Record<1 | -1, number[]> = { [1]: [], [-1]: [] };
  /** Which line it stands on; unknown while only its light is worked out. */
  place: Place | null = null;
  signs: Signs | null = null;
  private nodes = new Map<string, Map<THREE.Material, THREE.BufferGeometry[]>>();
  private posts = 0;

  /** A part with walls of its own, from corner to corner. `step`: it is the same again every so many metres along x. */
  room(low: [number, number, number], high: [number, number, number], options?: ConstructorParameters<typeof Room>[2]) {
    const room = new Room(low, high, options);
    this.rooms.push(room);
    return room;
  }
  skin = (name: SkinName, skin: Skin, room = this.rooms[0]) => new SkinMaterial(name, skin, room, this.bright);
  private made = new Map<string, SkinMaterial>();
  /** The same look for all things of one kind in a room: fewer of them are quicker to draw. */
  once(key: string, name: SkinName, skin: Skin, room = this.rooms[0]) {
    const id = `${this.rooms.indexOf(room)} ${key}`;
    return this.made.get(id) ?? this.made.set(id, this.skin(name, skin, room)).get(id)!;
  }

  /** Height of the floor upstairs: what stands on it goes into nodes of its own, up_1 where x grows and up_2, drawn only when somebody is near. */
  upstairs: number | null = null;
  /** A shape that brings colours of its own keeps them. */
  add(to: string, look: THREE.Material, shape: THREE.BufferGeometry | THREE.BufferGeometry[], paint: Paint = '#ffffff') {
    for (const g of [shape].flat()) {
      let node = to;
      if (to === 'hall' && this.upstairs !== null) {
        g.computeBoundingBox();
        const { min, max } = g.boundingBox!;
        if (min.y > this.upstairs - 0.95) node = min.x + max.x > 0 ? 'up_1' : 'up_2';
      }
      indexed(g);
      for (const key of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(key)) g.deleteAttribute(key);
      const p = g.getAttribute('position');
      if (!g.getAttribute('color')) {
        const colours = new Float32Array(p.count * 3), flat = typeof paint === 'string' ? new THREE.Color(paint) : null;
        for (let i = 0; i < p.count; i++) (flat ?? (paint as Exclude<Paint, string>)(p.getX(i), p.getY(i), p.getZ(i))).toArray(colours, i * 3);
        g.setAttribute('color', new THREE.BufferAttribute(colours, 3));
      }
      if (!g.getAttribute('uv')) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(p.count * 2), 2));
      const looks = this.nodes.get(node) ?? this.nodes.set(node, new Map()).get(node)!;
      looks.set(look, [...(looks.get(look) ?? []), g]);
    }
    return this;
  }
  /** Floor one walks on: a piece from corner to corner, `y1` is its height at x1. */
  walk(x0: number, x1: number, z0: number, z1: number, y0 = 0, y1 = y0) {
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([x0, y0, z0, x0, y0, z1, x1, y1, z1, x0, y0, z0, x1, y1, z1, x1, y1, z0], 3));
    g.computeVertexNormals();
    return this.add('walk', WALK, g);
  }
  /** The same where stairs go up along z. */
  climb(x0: number, x1: number, z0: number, z1: number, y0: number, y1: number) {
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([x0, y0, z0, x0, y1, z1, x1, y1, z1, x0, y0, z0, x1, y1, z1, x1, y0, z0], 3));
    g.computeVertexNormals();
    return this.add('walk', WALK, g);
  }
  /** Something in the way. */
  post(x: number, z: number, wide: number, deep = wide, y = 0, high = 3) {
    return this.add(`post_${this.posts++}`, WALK, new THREE.BoxGeometry(wide, high, deep).translate(x, y + high / 2, z));
  }
  /** exit_1, train_2, board_1, lamp_7: a place and which way it looks, radians. */
  mark(name: string, x: number, y: number, z: number, turn = 0) {
    this.scene.add(Object.assign(new THREE.Object3D(), { name }).translateX(x).translateY(y).translateZ(z).rotateY(turn));
    return this;
  }
  /** The scene, ready for readStation(). `bay`: how far apart its pieces are and how many there are; `half` the hall, when it goes on beyond them. */
  done(bay?: Bays) {
    for (const [name, looks] of this.nodes) {
      const node = Object.assign(new THREE.Group(), { name });
      if (name === 'bay') Object.assign(node.userData, bay);
      for (const [look, shapes] of looks) {
        const g = mergeGeometries(shapes), { count } = g.getAttribute('position');
        if (look instanceof SkinMaterial) {
          // Until the light comes: an even one from above.
          g.setAttribute('light', new THREE.BufferAttribute(new Uint8Array(count * 3).fill(150), 3, true));
          g.setAttribute('lead', new THREE.BufferAttribute(new Int8Array(count * 3).map((_, i) => (i % 3 === 1 ? 127 : 0)), 3, true));
        }
        node.add(new THREE.Mesh(g, look));
      }
      this.scene.add(node);
    }
    Object.assign(this.scene.userData, { rooms: this.rooms, bright: this.bright });
    return this.scene;
  }
  /** How many triangles there are, by node. */
  weight(count: number) {
    return Object.fromEntries([...this.nodes].map(([name, looks]) => [name, ([...looks.values()].flat().reduce((sum, g) => sum + g.index!.count / 3, 0)) * (name === 'bay' ? count : 1)]).concat([['limit', LIMITS.triangles]])) as Record<string, number>;
  }
}
const WALK = Object.assign(new THREE.MeshBasicMaterial(), { name: 'Plaster' });

/** Places from a to b no further apart than `step`, with those of `more` that lie between. */
export function lines(a: number, b: number, step: number, more: number[] = []) {
  const stops = [a, ...more.filter(v => v > Math.min(a, b) + 1e-4 && v < Math.max(a, b) - 1e-4).sort((p, q) => (a < b ? p - q : q - p)), b];
  return stops.flatMap((v, i) => {
    if (!i) return [v];
    const from = stops[i - 1], n = Math.max(1, Math.ceil(Math.abs(v - from) / step - 1e-6));
    return Array.from({ length: n }, (_, k) => (k === n - 1 ? v : from + ((v - from) * (k + 1)) / n));
  });
}

/** A net of nu × nv pieces: `at(i, j)` gives place and uv. It is seen from where i goes to the right when j goes up. */
export function net(nu: number, nv: number, at: (i: number, j: number) => [x: number, y: number, z: number, u: number, v: number], normal?: (i: number, j: number) => [number, number, number]) {
  const [p, uv, n, index]: number[][] = [[], [], [], []];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const [x, y, z, u, v] = at(i, j);
    p.push(x, y, z);
    uv.push(u, v);
    if (normal) n.push(...normal(i, j));
    if (i < nu && j < nv) {
      const a = j * (nu + 1) + i, b = a + nu + 1;
      index.push(a, a + 1, b + 1, a, b + 1, b);
    }
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)).setIndex(index);
  if (normal) g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  else g.computeVertexNormals();
  return g;
}

/**
 * A profile across the hall, pulled along x. Walk round the hall with it: the floor towards -z, up the wall there, the ceiling towards +z
 * and down the other wall; what is inside of this walk is seen. Edges sharper than `crease` degrees stay sharp. `xs`: where it is divided
 * along x. `fine`: not to be longer than this across. uv are metres, x and the length of the walk from `run`.
 */
export function sheet(profile: Point[], xs: number[], { fine = 0.5, crease = 40, run = 0 }: { fine?: number; crease?: number; run?: number } = {}) {
  const faces = profile.slice(1).map(([z, y], i) => {
    const [dz, dy] = [z - profile[i][0], y - profile[i][1]], long = Math.hypot(dz, dy);
    return { long, n: [dy / long, -dz / long] as Point };
  });
  const limit = Math.cos((crease * Math.PI) / 180);
  const soft = (i: number, j: number): Point => {
    const [a, b] = [faces[i].n, faces[j]?.n];
    if (!b || a[0] * b[0] + a[1] * b[1] < limit) return a;
    const [z, y] = [a[0] + b[0], a[1] + b[1]], long = Math.hypot(z, y);
    return [z / long, y / long];
  };
  return faces.map(({ long }, i) => {
    const [[z0, y0], [z1, y1]] = [profile[i], profile[i + 1]], [n0, n1] = [soft(i, i - 1), soft(i, i + 1)], parts = Math.max(1, Math.ceil(long / fine - 1e-6)), from = run;
    run += long;
    return net(xs.length - 1, parts, (a, b) => [xs[a], y0 + ((y1 - y0) * b) / parts, z0 + ((z1 - z0) * b) / parts, xs[a], from + (long * b) / parts], (_, b) => {
      const [z, y] = [0, 1].map(k => n0[k] + ((n1[k] - n0[k]) * b) / parts), size = Math.hypot(z, y);
      return [0, y / size, z / size];
    });
  });
}
/** The same shapes on the other side of the hall. */
export const across = (shapes: THREE.BufferGeometry | THREE.BufferGeometry[]) => [shapes].flat().map(shape => turnedOver(shape.clone().scale(1, 1, -1)));
/** The same at the other end. */
export const beyond = (shapes: THREE.BufferGeometry | THREE.BufferGeometry[]) => [shapes].flat().map(shape => turnedOver(shape.clone().scale(-1, 1, 1)));
/** Some shapes of three come without an index. */
const indexed = (g: THREE.BufferGeometry) => g.index ?? g.setIndex(Array.from({ length: g.getAttribute('position').count }, (_, i) => i)).index!;
/** After a reflection triangles go round the other way; three turns only the normals. */
function turnedOver(g: THREE.BufferGeometry) {
  const index = indexed(g);
  for (let i = 0; i < index.count; i += 3) {
    const second = index.getX(i + 1);
    index.setX(i + 1, index.getX(i + 2));
    index.setX(i + 2, second);
  }
  return g;
}

/** A box from corner to corner, divided so that light can change along it. `bare`: sides nobody sees, as 'x-', 'y+'. uv are metres. */
export function block([x0, y0, z0]: number[], [x1, y1, z1]: number[], { fine = 0.6, bare = '' }: { fine?: number; bare?: string } = {}) {
  const g: THREE.BufferGeometry[] = [], cut = (d: number) => Math.max(1, Math.ceil(d / fine - 1e-6));
  const side = (name: string, a: number, b: number, at: (s: number, t: number) => [number, number, number], n: [number, number, number], uv: (x: number, y: number, z: number) => [number, number]) => {
    if (bare.includes(name)) return;
    const [nu, nv] = [cut(a), cut(b)];
    g.push(net(nu, nv, (i, j) => { const p = at(i / nu, j / nv); return [...p, ...uv(...p)]; }, () => n));
  };
  const [dx, dy, dz] = [x1 - x0, y1 - y0, z1 - z0];
  side('z+', dx, dy, (s, t) => [x0 + s * dx, y0 + t * dy, z1], [0, 0, 1], (x, y) => [x, y]);
  side('z-', dx, dy, (s, t) => [x1 - s * dx, y0 + t * dy, z0], [0, 0, -1], (x, y) => [-x, y]);
  side('x+', dz, dy, (s, t) => [x1, y0 + t * dy, z1 - s * dz], [1, 0, 0], (_, y, z) => [-z, y]);
  side('x-', dz, dy, (s, t) => [x0, y0 + t * dy, z0 + s * dz], [-1, 0, 0], (_, y, z) => [z, y]);
  side('y+', dx, dz, (s, t) => [x0 + s * dx, y1, z1 - t * dz], [0, 1, 0], (x, _, z) => [x, -z]);
  side('y-', dx, dz, (s, t) => [x0 + s * dx, y0, z0 + t * dz], [0, -1, 0], (x, _, z) => [x, z]);
  return g;
}

/** Points of a circle; `from` and `to` in radians. */
export const ring = (r: number, n: number, from = 0, to = Math.PI * 2): [number, number][] => Array.from({ length: n + 1 }, (_, i) => { const a = from + ((to - from) * i) / n; return [Math.cos(a) * r, Math.sin(a) * r]; });
/** A section `[x, z]` walked round against the clock as seen from above, carried up through `levels`: height and how much wider or narrower it is there. Edges of the section sharper than `crease` stay sharp. */
export function column(section: [number, number][], levels: [y: number, scale?: number][], { crease = 30, fine = 0.5 }: { crease?: number; fine?: number } = {}) {
  const closed = Math.hypot(section[0][0] - section.at(-1)![0], section[0][1] - section.at(-1)![1]) < 1e-6, sides = section.length - 1;
  const face = section.slice(1).map(([x, z], i) => { const [dx, dz] = [x - section[i][0], z - section[i][1]], long = Math.hypot(dx, dz); return { long, n: [dz / long, -dx / long] }; });
  const limit = Math.cos((crease * Math.PI) / 180), near = (i: number, by: number) => (closed ? face[(i + by + sides) % sides] : face[i + by]);
  const soft = (i: number, by: number) => {
    const [a, b] = [face[i].n, near(i, by)?.n];
    if (!b || a[0] * b[0] + a[1] * b[1] < limit) return a;
    const long = Math.hypot(a[0] + b[0], a[1] + b[1]);
    return [(a[0] + b[0]) / long, (a[1] + b[1]) / long];
  };
  const stops = levels.flatMap(([y, s = 1], k): { y: number; s: number; slope: number }[] => {
    if (!k) return [];
    const [y0, s0 = 1] = levels[k - 1], n = Math.max(1, Math.ceil(Math.abs(y - y0) / fine - 1e-6)), wide = Math.max(...section.map(([x, z]) => Math.hypot(x, z)));
    // Two heights at each turn of the outline: it stays sharp.
    return Array.from({ length: n + 1 }, (_, i) => ({ y: y0 + ((y - y0) * i) / n, s: s0 + ((s - s0) * i) / n, slope: Math.atan2((s0 - s) * wide, y - y0) }));
  });
  let run = 0;
  const shapes: THREE.BufferGeometry[] = [];
  face.forEach(({ long }, i) => {
    const [a, b] = [section[i], section[i + 1]], [n0, n1] = [soft(i, -1), soft(i, 1)], from = run;
    run += long;
    for (let k = 1, start = 0; k <= stops.length; k++) {
      if (k < stops.length && stops[k].slope === stops[k - 1].slope) continue;
      const part = stops.slice(start, k);
      start = k;
      if (part.length < 2) continue;
      shapes.push(net(1, part.length - 1, (u, v) => { const { y, s } = part[v], [x, z] = u ? b : a; return [x * s, y, z * s, from + (u ? long : 0), y]; }, (u, v) => { const n = u ? n1 : n0, c = Math.cos(part[v].slope); return [n[0] * c, Math.sin(part[v].slope), n[1] * c]; }));
    }
  });
  return mergeGeometries(shapes.map(outward));
}
/** Sides of a column go against the clock, so their net is seen from inside: turned to the outside. */
const outward = (g: THREE.BufferGeometry) => turnedOver(g);

/** A flat piece of ceiling or wall with a round hole, its net running from the hole to the edges. The place of uv is made by `put`. */
export function pierced([a0, a1]: [number, number], [b0, b1]: [number, number], { a, b, r, sides }: { a: number; b: number; r: number; /** A hole with so many corners, the first of them where `b` grows. */ sides?: number }, put: (a: number, b: number) => [number, number, number], { fine = 0.45, round = 10, few = false }: { fine?: number; round?: number; /** One ring of triangles is enough: for small plates, and many of them. */ few?: boolean } = {}) {
  const corners = [[a1, b1], [a0, b1], [a0, b0], [a1, b0]].map(([p, q]) => Math.atan2(q - b, p - a));
  const full = Math.PI * 2, part = full / (sides ?? 1);
  // Every corner of the plate and of the hole is a point of both outlines.
  const marks = [...new Set([...corners, ...Array.from({ length: sides ?? 0 }, (_, i) => Math.PI / 2 + i * part)].map(t => Math.round((((t - corners[0]) % full) + full) % full * 1e6) / 1e6))].sort((p, q) => p - q);
  const turns = marks.flatMap((from, k) => {
    const to = marks[k + 1] ?? full, many = sides ? Math.max(1, Math.ceil(((to - from) / full) * 4 * round - 0.01)) : round;
    return Array.from({ length: many }, (_, i) => corners[0] + from + ((to - from) * i) / many);
  });
  turns.push(corners[0] + full);
  const hole = (t: number) => (sides ? (r * Math.cos(part / 2)) / Math.cos(((((t - Math.PI / 2) % part) + part) % part) - part / 2) : r);
  const edge = (t: number) => {
    const [c, s] = [Math.cos(t), Math.sin(t)];
    return Math.min(c > 1e-9 ? (a1 - a) / c : c < -1e-9 ? (a0 - a) / c : Infinity, s > 1e-9 ? (b1 - b) / s : s < -1e-9 ? (b0 - b) / s : Infinity);
  };
  const far = Math.max(a1 - a, a - a0, b1 - b, b - b0), rings = Math.max(few ? 1 : 2, Math.ceil((far - r) / fine));
  return net(rings, turns.length - 1, (i, j) => {
    // Closer together by the hole, where shadows begin.
    const from = hole(turns[j]), away = from + (edge(turns[j]) - from) * (i / rings) ** 1.35, [p, q] = [a + Math.cos(turns[j]) * away, b + Math.sin(turns[j]) * away];
    return [...put(p, q), p, q];
  });
}

/** A flat wall, floor or ceiling from corner to corner with square openings in it, divided so that light can change along it. */
export function framed([a0, a1]: [number, number], [b0, b1]: [number, number], holes: { a: [number, number]; b: [number, number] }[], put: (a: number, b: number) => [number, number, number], fine = 0.7) {
  const cut = (from: number, to: number, more: number[]) => [...new Set([from, ...more.filter(v => v > from + 1e-4 && v < to - 1e-4), to])].sort((p, q) => p - q);
  const [as, bs] = [cut(a0, a1, holes.flatMap(h => h.a)), cut(b0, b1, holes.flatMap(h => h.b))], shapes: THREE.BufferGeometry[] = [];
  for (let j = 1; j < bs.length; j++) for (let i = 1; i < as.length; i++) {
    const [a, b] = [(as[i - 1] + as[i]) / 2, (bs[j - 1] + bs[j]) / 2];
    if (holes.some(h => a > h.a[0] && a < h.a[1] && b > h.b[0] && b < h.b[1])) continue;
    const [u, v] = [lines(as[i - 1], as[i], fine), lines(bs[j - 1], bs[j], fine)];
    shapes.push(net(u.length - 1, v.length - 1, (p, q) => [...put(u[p], v[q]), u[p], v[q]]));
  }
  return shapes;
}
/** Steps up from (x0, y0) to (x1, y1), as wide as z0 to z1: treads and risers. */
export function steps(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, count: number) {
  const way = Math.sign(x1 - x0), zs = lines(z1, z0, 0.6);
  const shapes = Array.from({ length: count }, (_, i) => {
    const [a, b] = [i, i + 1].map(k => x0 + ((x1 - x0) * k) / count), [low, top] = [i, i + 1].map(k => y0 + ((y1 - y0) * k) / count);
    return [
      net(zs.length - 1, 1, (u, v) => [a, v ? top : low, zs[u], -zs[u], v ? top : low], () => [-way, 0, 0]),
      net(zs.length - 1, 1, (u, v) => [v ? b : a, top, zs[u], -zs[u], v ? b : a], () => [0, 1, 0]),
    ];
  }).flat();
  return facing(mergeGeometries(shapes));
}
/** Turns whole shapes so that they look about this way: for those whose own walk is hard to follow. */
export function toward(shapes: THREE.BufferGeometry | THREE.BufferGeometry[], [x, y, z]: [number, number, number]) {
  return [shapes].flat().map(g => {
    const [p, n, index] = [g.getAttribute('position'), g.getAttribute('normal'), g.index!], [a, b, c, sum] = Array.from({ length: 4 }, () => new THREE.Vector3());
    for (let i = 0; i < index.count; i += 3) {
      a.fromBufferAttribute(p, index.getX(i));
      sum.add(b.fromBufferAttribute(p, index.getX(i + 1)).sub(a).cross(c.fromBufferAttribute(p, index.getX(i + 2)).sub(a)));
    }
    if (sum.x * x + sum.y * y + sum.z * z >= 0) return g;
    turnedOver(g);
    for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
    return g;
  });
}
/** Turns triangles round where they disagree with the normals that were given. */
export function facing(g: THREE.BufferGeometry) {
  const [p, n, index] = [g.getAttribute('position'), g.getAttribute('normal'), g.index!], [a, b, c, m] = Array.from({ length: 4 }, () => new THREE.Vector3());
  for (let i = 0; i < index.count; i += 3) {
    const [i0, i1, i2] = [0, 1, 2].map(k => index.getX(i + k));
    a.fromBufferAttribute(p, i0);
    b.fromBufferAttribute(p, i1).sub(a);
    c.fromBufferAttribute(p, i2).sub(a);
    if (b.cross(c).dot(m.fromBufferAttribute(n, i0)) < 0) {
      index.setX(i + 1, i2);
      index.setX(i + 2, i1);
    }
  }
  return g;
}
/** Calls once for every bay and gives its middle. */
export const bays = (count: number, step: number, each: (x: number, i: number) => void) => { for (let i = 0; i < count; i++) each((i - (count - 1) / 2) * step, i); };
