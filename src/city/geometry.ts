import { BufferAttribute, BufferGeometry, Color, ShapeUtils, Vector2 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { type Area, type Building, Kind, type Points, type Road } from './types.ts';

/** Windows per side of the facade texture. */
export const TEXTURE_WINDOWS = 8;
/** Years are stored in a byte, counted from here; 0 means before 1986. */
export const YEAR_ZERO = 1980;
const FLOOR = 3.1;
const WINDOW = 3.2;

const WALLS: Record<Kind, string[]> = {
  [Kind.house]: ['#d9c39a', '#cda982', '#e4dac6', '#b98362', '#d5cfc4', '#c9b48e', '#a9744f', '#e0c7a6', '#bdb6a8'],
  [Kind.block]: ['#e2d3b3', '#d8bf94', '#cfa98c', '#c9cfd0', '#e6dfd0', '#d3d4c5', '#d9b79b', '#c7bfb2', '#e3cb95'],
  [Kind.public]: ['#efe6d3', '#e2cfa6', '#d5dadb', '#dcc0a0', '#ebe0c6'],
  [Kind.tower]: ['#a9c6d2', '#c2d3d8', '#93b6c6', '#d3dbd9', '#b4c8c4'],
};
const ROOFS: Record<Kind, string[]> = {
  [Kind.house]: ['#8d857b', '#a09689', '#7c5145', '#8f6350', '#63756b', '#66788a', '#77695d', '#9d8a74', '#6f6c69'],
  [Kind.block]: ['#85817b', '#97918a', '#757370'],
  [Kind.public]: ['#918d86', '#83888b', '#93806e'],
  [Kind.tower]: ['#7d8a8f', '#8d979a'],
};
const WHITE = new Color('#fff');
const colours = new Map<string, Color>();
function colour(css: string, mapped?: string) {
  const key = mapped ?? css;
  let c = colours.get(key);
  // Mapped colours are names such as "red": mute them, real paint is never that pure.
  if (!c) colours.set(key, (c = mapped ? new Color(mapped).lerp(new Color('#8d857a'), 0.55) : new Color(css)));
  return c;
}

const ringArea = (p: Points) => {
  let sum = 0;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) sum += p[j] * p[i + 1] - p[i] * p[j + 1];
  return sum / 2;
};
/** Metres, wound so that walls face away from the solid: positive area outside, negative for holes. */
function wind(p: Points, hole: boolean): Vector2[] {
  const ring: Vector2[] = [];
  for (let i = 0; i < p.length; i += 2) ring.push(new Vector2(p[i] / 10, p[i + 1] / 10));
  return ringArea(p) > 0 === hole ? ring.reverse() : ring;
}

type V3 = readonly [number, number, number];

class Mesher {
  position: number[] = [];
  normal: number[] = [];
  uv: number[] = [];
  color: number[] = [];

  triangle(a: V3, b: V3, c: V3, tint: Color, uv: readonly number[] = [0, 0, 0, 0, 0, 0], floor = -Infinity) {
    const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const length = Math.hypot(...n) || 1;
    this.position.push(...a, ...b, ...c);
    this.uv.push(...uv);
    for (const p of [a, b, c]) {
      // Walls darken towards the ground, where less sky reaches them.
      const light = p[1] === floor ? 190 : 255;
      this.normal.push((n[0] / length) * 127, (n[1] / length) * 127, (n[2] / length) * 127);
      this.color.push(tint.r * light, tint.g * light, tint.b * light);
    }
  }

  /** Flat polygon facing up. */
  flat(outer: Vector2[], holes: Vector2[][], y: number, tint: Color) {
    const all = [outer, ...holes].flat();
    for (const [i, j, k] of ShapeUtils.triangulateShape(outer, holes)) {
      const [a, b, c] = [all[i], all[j], all[k]];
      const up = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) < 0;
      this.triangle([a.x, y, a.y], up ? [b.x, y, b.y] : [c.x, y, c.y], up ? [c.x, y, c.y] : [b.x, y, b.y], tint);
    }
  }

  build() {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.position), 3));
    g.setAttribute('normal', new BufferAttribute(new Int8Array(this.normal), 3, true));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(this.uv), 2));
    g.setAttribute('color', new BufferAttribute(new Uint8Array(this.color), 3, true));
    return g;
  }
}

/** `starts[i]` is the first vertex of building i, so a picked vertex leads back to its building. */
export function buildingGeometry(buildings: Building[]) {
  const mesh = new Mesher();
  const starts: number[] = [];
  for (const b of buildings) {
    starts.push(mesh.position.length / 3);
    const outer = wind(b.p, false);
    const holes = (b.o ?? []).map(o => wind(o, true));
    const hash = hashOf(b);
    const wall = colour(WALLS[b.k][hash % WALLS[b.k].length], b.c);
    const roof = colour(b.rs === 'dome' ? '#3f9aa8' : ROOFS[b.k][(hash >> 2) % ROOFS[b.k].length], b.rc);
    const bottom = (b.m ?? 0) / 10;
    // Where the map draws two buildings over each other, equal roofs would flicker: make them differ by centimetres.
    const top = (b.h - (b.r ?? 0)) / 10 + (hash % 9) * 0.015;
    const floors = Math.max(1, Math.round((top - bottom) / FLOOR)) / TEXTURE_WINDOWS;
    const shift = (hash % TEXTURE_WINDOWS) / TEXTURE_WINDOWS;

    if (top - bottom > 0.1) {
      for (const ring of [outer, ...holes]) {
        for (let i = 0; i < ring.length; i++) {
          const a = ring[i];
          const c = ring[(i + 1) % ring.length];
          const windows = Math.round(a.distanceTo(c) / WINDOW) / TEXTURE_WINDOWS;
          // A wall too short for a window samples the plain corner of the texture.
          const [u0, u1, v1] = windows && top - bottom > 2 ? [shift, shift + windows, floors] : [0, 0, 0];
          mesh.triangle([a.x, bottom, a.y], [a.x, top, a.y], [c.x, bottom, c.y], wall, [u0, 0, u0, v1, u1, 0], bottom);
          mesh.triangle([c.x, bottom, c.y], [a.x, top, a.y], [c.x, top, c.y], wall, [u1, 0, u0, v1, u1, v1], bottom);
        }
      }
    }
    if (b.w) worship(mesh, outer, top, b.w, hash);
    if (b.rs) taperedRoof(mesh, outer, top, b.h / 10, b.rs, roof);
    else if (b.k === Kind.house && outer.length === 4 && !holes.length && ringArea(b.p) !== 0) hippedRoof(mesh, outer, top, roof);
    else {
      mesh.flat(outer, holes, top, roof);
      if (!b.m && top > 11) rooftop(mesh, outer, holes, top, hash, wall, roof);
    }
  }
  return { geometry: dated(mesh, buildings, starts), starts };
}

function dated(mesh: Mesher, buildings: Building[], starts: number[]) {
  const geometry = mesh.build();
  const year = new Uint8Array(mesh.position.length / 3);
  buildings.forEach((b, i) => b.y && year.fill(b.y - YEAR_ZERO, starts[i], starts[i + 1]));
  geometry.setAttribute('year', new BufferAttribute(year, 1));
  return geometry;
}

const hashOf = (b: Building) => Math.abs(b.p[0] * 31 + b.p[1] * 17 + b.p.length);
/** Columns of the facade texture that are painted as glazed balconies. */
export const LOGGIAS = [2, 5];
const tone = (css: string) => new Color(css);
const TRIM = tone('#e9e3d6');
const PLINTH = tone('#7f7a72');
const DARK = tone('#2a3238');
const PANE = tone('#4d6470');
const GATES = ['#3f6f8a', '#4c7a5e', '#7a4a34', '#8b8f91', '#5b3b2c'].map(tone);
const SHOPGLASS = tone('#3a5563');
const SHOPS = ['#b5342c', '#1f6f8f', '#2f7d4a', '#d09a2a', '#5a3f7d', '#e2e0da', '#c65a28'].map(tone);
const RAILS = ['#e8e4da', '#cfd8d6', '#d9c3a2', '#b9c4c8'].map(tone);

/** An upright box, turned by the unit vector d. */
function post(mesh: Mesher, x: number, z: number, y: number, l: number, h: number, w: number, tint: Color, d = new Vector2(1, 0)) {
  const at = (u: number, v: number, up: number): V3 => [x + d.x * u - d.y * v, y + up, z + d.y * u + d.x * v];
  const c = [[-l / 2, -w / 2], [l / 2, -w / 2], [l / 2, w / 2], [-l / 2, w / 2]];
  c.forEach(([u, v], i) => {
    const [p, q] = c[(i + 1) % 4];
    mesh.triangle(at(u, v, 0), at(u, v, h), at(p, q, 0), tint);
    mesh.triangle(at(p, q, 0), at(u, v, h), at(p, q, h), tint);
  });
  mesh.triangle(at(c[0][0], c[0][1], h), at(c[2][0], c[2][1], h), at(c[1][0], c[1][1], h), tint);
  mesh.triangle(at(c[0][0], c[0][1], h), at(c[3][0], c[3][1], h), at(c[2][0], c[2][1], h), tint);
}
const METAL = tone('#9aa1a5');
const DISH = tone('#e4e6e5');
const TANK = [tone('#3f6f96'), tone('#c9ced0'), tone('#2f3437')];

/** Aerials, satellite dishes, water tanks, vents and a parapet: what people here actually keep on their roofs. */
function roofFurniture(mesh: Mesher, b: Building, ring: Vector2[], top: number, hash: number) {
  const holes = (b.o ?? []).map(o => wind(o, true));
  const [low, high] = ring.reduce(([l, h], p) => [l.clone().min(p), h.clone().max(p)], [ring[0], ring[0]]);
  let seed = hash + 1;
  const next = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const spot = () => {
    for (let i = 0; i < 6; i++) {
      const p = new Vector2(low.x + next() * (high.x - low.x), low.y + next() * (high.y - low.y));
      if (contains(ring, p) && !holes.some(h => contains(h, p))) return p;
    }
    return null;
  };
  const dish = (p: Vector2, y: number, r: number) => {
    // Everybody points at the same satellites, to the south-west.
    post(mesh, p.x, p.y, y, 0.06, 0.8, 0.06, METAL);
    const [cx, cy, cz] = [p.x - 0.1, y + 0.9, p.y + 0.12];
    for (let i = 0; i < 10; i++) {
      const rim = (k: number): V3 => {
        const a = (k / 10) * Math.PI * 2;
        return [cx + Math.cos(a) * r * 0.8 - 0.2 * r, cy + Math.sin(a) * r * 0.85 + 0.1, cz + Math.cos(a) * r * 0.6 + 0.2 * r];
      };
      mesh.triangle([cx + 0.12, cy, cz - 0.12], rim(i), rim(i + 1), DISH);
      mesh.triangle([cx + 0.12, cy, cz - 0.12], rim(i + 1), rim(i), METAL);
    }
  };
  const aerial = (p: Vector2, y: number, h: number) => {
    post(mesh, p.x, p.y, y, 0.05, h, 0.05, METAL);
    for (let i = 0; i < 4; i++) post(mesh, p.x, p.y, y + h - 0.15 - i * 0.28, 0.03, 0.03, 1.3 - i * 0.18, METAL);
  };
  if (b.k === Kind.house) {
    const middle = ring.reduce((sum, p) => sum.add(p), new Vector2()).divideScalar(ring.length);
    if (!contains(ring, middle)) return;
    const edge = middle.clone().lerp(ring[hash % ring.length], 0.55);
    if (hash % 3 === 0) dish(edge, top, 0.5);
    if (hash % 4 === 1) aerial(middle, top, 4);
    if (hash % 5 === 2) post(mesh, edge.x, edge.y, top, 0.6, 2, 0.5, tone('#9c5a44')); // chimney
    return;
  }
  const area = Math.abs(ShapeUtils.area(ring));
  const count = Math.min(26, Math.round(area / 42));
  for (let i = 0; i < count; i++) {
    const p = spot();
    if (!p) continue;
    const kind = next();
    if (kind < 0.34) dish(p, top, 0.45 + next() * 0.3);
    else if (kind < 0.52) aerial(p, top, 2.5 + next() * 2.5);
    else if (kind < 0.66) {
      const tint = TANK[Math.floor(next() * 3)];
      turned(mesh, p.x, p.y, top, [[0.75, 0.35], [0.75, 1.75], [0.2, 2.05], [0, 2.05]], () => tint, 10);
    } else if (kind < 0.86) {
      post(mesh, p.x, p.y, top, 0.7, 1.1, 0.7, PLINTH);
      post(mesh, p.x, p.y, top + 1.25, 1, 0.1, 1, METAL);
    } else post(mesh, p.x, p.y, top, 1.6, 1, 1, DISH);
  }
  // Parapet.
  ring.forEach((a, i) => {
    const c = ring[(i + 1) % ring.length];
    const length = a.distanceTo(c);
    if (length > 2) post(mesh, (a.x + c.x) / 2, (a.y + c.y) / 2, top, length, 0.75, 0.22, TRIM, c.clone().sub(a).divideScalar(length));
  });
}

/** Steps, columns and a pediment before the entrance, with doors behind them. */
function portico(mesh: Mesher, b: Building) {
  const { x, z, angle, length, height } = frontOf(b);
  const width = Math.min(24, Math.max(9, length * 0.36));
  const out = new Vector2(Math.cos(angle), Math.sin(angle));
  const along = new Vector2(-out.y, out.x);
  const box = (forward: number, side: number, y: number, deep: number, h: number, wide: number, tint: Color) => post(mesh, x + out.x * forward + along.x * side, z + out.y * forward + along.y * side, y, deep, h, wide, tint, out);
  for (let i = 0; i < 5; i++) box(3.6 - i * 0.18, 0, 0, 7.4 - i * 0.72, 0.17 * (i + 1), width + 3 - i * 0.7, i % 2 ? TRIM : tone('#cfc9bd'));
  const columns = Math.max(4, Math.round(width / 3.6));
  for (let i = 0; i < columns; i++) {
    const at = out.clone().multiplyScalar(4.5).addScaledVector(along, -width / 2 + 0.6 + (i * (width - 1.2)) / (columns - 1));
    turned(mesh, x + at.x, z + at.y, 0.85, [[0.72, 0], [0.72, 0.3], [0.52, 0.45], [0.46, height - 2.6], [0.72, height - 2.2], [0.72, height - 1.95]], () => TRIM, 12);
  }
  box(2.6, 0, height - 1.1, 5.4, 1.5, width + 0.8, TRIM);
  box(2.6, 0, height + 0.4, 5.8, 0.3, width + 1.4, tone('#d6cfc0'));
  // Pediment.
  const p = (forward: number, side: number, y: number): V3 => [x + out.x * forward + along.x * side, y, z + out.y * forward + along.y * side];
  const [base, tip, half] = [height + 0.7, height + 0.7 + width * 0.13, width / 2 + 0.5];
  for (const f of [5.3, 0.1]) {
    const [l, r, t] = [p(f, -half, base), p(f, half, base), p(f, 0, tip)];
    if (f > 1) mesh.triangle(l, t, r, TRIM);
    else mesh.triangle(l, r, t, TRIM);
  }
  for (const s of [-1, 1]) {
    const [a, c, d, e] = [p(5.3, s * half, base), p(0.1, s * half, base), p(0.1, 0, tip), p(5.3, 0, tip)];
    if (s > 0) { mesh.triangle(a, d, c, PLINTH); mesh.triangle(a, e, d, PLINTH); } else { mesh.triangle(a, c, d, PLINTH); mesh.triangle(a, d, e, PLINTH); }
  }
  for (let i = -1; i <= 1; i++) box(0.12, i * 2.9, 0.85, 0.16, 3.4, 2.4, i ? PANE : DARK);
  for (const s of [-1, 1]) {
    box(8.6, s * (width / 2 + 2.4), 0, 0.12, 9, 0.12, METAL);
    box(8.6, s * (width / 2 + 2.4) + 0.95, 7.5, 0.05, 1.2, 1.8, s > 0 ? tone('#1e8fc4') : tone('#2f9a57'));
  }
}

/** Things that stick out of the walls: balconies, cornices, entrances, gates. Built only for the blocks around the viewer. */
export function detailGeometry(buildings: Building[]) {
  const mesh = new Mesher();
  const starts: number[] = [];
  for (const b of buildings) {
    starts.push(mesh.position.length / 3);
    if (b.m || b.rs || b.k === Kind.tower) continue;
    const ring = wind(b.p, false);
    const hash = hashOf(b);
    const top = b.h / 10;
    const floors = Math.max(1, Math.round(top / FLOOR));
    const floor = top / floors;
    roofFurniture(mesh, b, ring, top, hash);
    if (b.u && top > 6) portico(mesh, b);
    let gate = b.k === Kind.house;
    ring.forEach((from, i) => {
      const to = ring[(i + 1) % ring.length];
      const length = from.distanceTo(to);
      if (length < 3) return;
      const d = to.clone().sub(from).divideScalar(length);
      /** Box on the wall: `at` metres along it, `y` up, sticking out by `depth`. */
      const box = (at: number, y: number, w: number, h: number, depth: number, tint: Color) => {
        const p = (along: number, up: number, out: number): V3 => [from.x + d.x * along + d.y * out, up, from.y + d.y * along - d.x * out];
        const quad = (a: V3, e: V3, f: V3, g: V3) => {
          mesh.triangle(a, e, f, tint);
          mesh.triangle(a, f, g, tint);
        };
        const [l, r, u] = [at - w / 2, at + w / 2, y + h];
        quad(p(l, y, depth), p(l, u, depth), p(r, u, depth), p(r, y, depth));
        quad(p(l, u, depth), p(l, u, 0), p(r, u, 0), p(r, u, depth));
        quad(p(l, y, 0), p(l, y, depth), p(r, y, depth), p(r, y, 0));
        quad(p(l, y, 0), p(l, u, 0), p(l, u, depth), p(l, y, depth));
        quad(p(r, y, depth), p(r, u, depth), p(r, u, 0), p(r, y, 0));
      };
      const windows = Math.max(1, Math.round(length / WINDOW));
      const step = length / windows;
      if (b.k === Kind.house) {
        box(length / 2, top - 0.18, length + 0.7, 0.18, 0.4, TRIM);
        if (gate && length > 5) {
          box(length * 0.5, 0, 2.7, 2.3, 0.1, GATES[hash % GATES.length]);
          gate = false;
        }
        return;
      }
      box(length / 2, 0, length + 0.2, 0.75, 0.1, PLINTH);
      box(length / 2, top - 0.1, length + 0.7, 0.35, 0.38, TRIM);
      for (let w = 0; w < windows; w++) {
        const at = (w + 0.5) * step;
        const column = (w + hash) % TEXTURE_WINDOWS;
        if (b.k === Kind.public) {
          if (w && w % 2 === 0) box(w * step, 0.75, 0.45, top - 0.85, 0.24, TRIM);
        } else if (LOGGIAS.includes(column)) {
          for (let f = 1; f < floors; f++) {
            const y = f * floor;
            const glazed = (hash + w * 7 + f * 13) % 5 > 1; // most people have closed theirs in
            box(at, y - 0.1, step * 0.86, 0.14, 1.2, TRIM);
            box(at, y + 0.04, step * 0.84, 0.95, 1.12, RAILS[(hash + w + f * 3) % RAILS.length]);
            if (glazed) {
              box(at, y + 0.99, step * 0.82, floor - 1.35, 1.08, PANE);
              for (const x of [-0.41, -0.14, 0.14, 0.41]) box(at + x * step, y + 0.99, 0.07, floor - 1.35, 1.11, TRIM);
            }
          }
        }
        // Shops on the ground floor: a sign over the window and an awning.
        if (hash % 3 === 0 && length > 14 && w % 7 !== 3 && floors > 1) {
          const shop = SHOPS[(hash + Math.floor(w / 2)) % SHOPS.length];
          box(at, 0.75, step * 0.9, 1.75, 0.06, SHOPGLASS);
          for (const x of [-0.45, 0, 0.45]) box(at + x * step, 0.75, 0.07, 1.75, 0.09, TRIM);
          box(at, 2.55, step * 0.98, 0.5, 0.2, shop);
          if (w % 2) box(at, 2.46, step * 0.94, 0.07, 1.15, shop);
        }
        if (length > 14 && w % 7 === 3) {
          box(at, 0, 1.7, 2.3, 0.14, DARK);
          box(at, 2.5, 2.8, 0.16, 1.6, TRIM);
          box(at, 0, 2.6, 0.16, 1.5, PLINTH);
        }
      }
    });
  }
  return dated(mesh, buildings, starts);
}

const TILE = ['#3f9fb0', '#2f86a3', '#4aa79b'].map(v => new Color(v));
const GOLD = new Color('#d8a83a');
const PALE = new Color('#efe3c8');

/** A solid of revolution given as radius, height pairs. */
function turned(mesh: Mesher, x: number, z: number, y: number, outline: [r: number, h: number][], tint: (part: number) => Color, sides = 14) {
  const at = (i: number, [r, h]: [number, number]): V3 => [x + Math.cos((i * Math.PI * 2) / sides) * r, y + h, z + Math.sin((i * Math.PI * 2) / sides) * r];
  for (let s = 0; s < outline.length - 1; s++) {
    for (let i = 0; i < sides; i++) {
      const [a, b, c, d] = [at(i, outline[s]), at(i, outline[s + 1]), at(i + 1, outline[s]), at(i + 1, outline[s + 1])];
      if (outline[s][0]) mesh.triangle(a, b, c, tint(s));
      if (outline[s + 1][0]) mesh.triangle(c, b, d, tint(s));
    }
  }
}

/** The outline tells where a mosque or church stands, not what it looks like: these are typical forms, not portraits. */
function worship(mesh: Mesher, ring: Vector2[], y: number, faith: 'mosque' | 'church', hash: number) {
  const centre = ring.reduce((sum, p) => sum.add(p), new Vector2()).divideScalar(ring.length);
  const size = Math.sqrt(Math.abs(ShapeUtils.area(ring)));
  const middle = contains(ring, centre) ? centre : ring[0].clone().lerp(centre, 0.2);
  if (faith === 'mosque') {
    const r = Math.max(1.6, Math.min(9, size * 0.24));
    const tile = TILE[hash % 3];
    turned(mesh, middle.x, middle.y, y, [[r * 0.92, 0], [r * 0.92, r * 0.55], [r * 1.02, r * 0.6], [r * 1.05, r * 0.95], [r * 0.93, r * 1.35], [r * 0.62, r * 1.75], [r * 0.25, r * 2.02], [0.09, r * 2.15], [0.09, r * 2.15 + 1.3], [0, r * 2.15 + 1.4]], i => (i < 2 ? PALE : i < 7 ? tile : GOLD), 18);
    // Minarets at the corners furthest from the middle.
    const corners = [...ring].sort((a, b) => b.distanceTo(centre) - a.distanceTo(centre));
    const first = corners[0];
    const second = corners.find(p => p.distanceTo(first) > size * 0.6);
    for (const p of size > 22 && second ? [first, second] : [first]) {
      const at = p.clone().add(p.clone().sub(centre).normalize().multiplyScalar(1.6));
      const h = Math.max(14, Math.min(38, y + size * 0.7));
      const w = 0.7 + h * 0.028;
      turned(mesh, at.x, at.y, 0, [[w * 1.25, 0], [w * 1.2, 1.5], [w, 1.7], [w * 0.8, h * 0.72], [w * 1.35, h * 0.76], [w * 1.35, h * 0.79], [w * 0.68, h * 0.79], [w * 0.68, h * 0.9], [w * 0.85, h * 0.91], [w * 0.6, h * 0.96], [0.06, h], [0.06, h + 1], [0, h + 1.1]], i => (i > 7 ? (i > 9 ? GOLD : tile) : i === 3 || i === 4 ? tile : PALE), 12);
    }
    return;
  }
  const cupola = (x: number, z: number, r: number, base: number) => {
    turned(mesh, x, z, base, [[r * 0.72, 0], [r * 0.72, r * 1.7], [r * 0.9, r * 1.8], [r * 1.06, r * 2.3], [r * 0.9, r * 2.85], [r * 0.42, r * 3.4], [0.07, r * 3.9], [0.07, r * 3.9 + 0.3], [0, r * 3.9 + 0.3]], i => (i < 2 ? PALE : GOLD));
    const top = base + r * 3.9;
    const bar = (w: number, h: number, up: number) => {
      const p: [V3, V3, V3, V3] = [[x - w, top + up, z], [x - w, top + up + h, z], [x + w, top + up + h, z], [x + w, top + up, z]];
      for (const dz of [0.05, -0.05]) {
        const [a, b, c, d] = p.map(v => [v[0], v[1], v[2] + dz] as V3);
        if (dz > 0) { mesh.triangle(a, d, c, GOLD); mesh.triangle(a, c, b, GOLD); } else { mesh.triangle(a, b, c, GOLD); mesh.triangle(a, c, d, GOLD); }
      }
    };
    bar(0.07, 1.6, 0);
    bar(0.45, 0.13, 1);
    bar(0.25, 0.1, 1.3);
  };
  const r = Math.max(1, Math.min(3.4, size * 0.13));
  cupola(middle.x, middle.y, r, y);
  if (size > 14) for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const p = middle.clone().add(new Vector2(u, v).multiplyScalar(size * 0.27));
    if (contains(ring, p)) cupola(p.x, p.y, r * 0.55, y);
  }
}

/** Lift rooms and air conditioners along the longest wall of a flat roof. */
function rooftop(mesh: Mesher, ring: Vector2[], holes: Vector2[][], y: number, hash: number, wall: Color, roof: Color) {
  let longest = 0;
  const side = (i: number) => ring[i].distanceTo(ring[(i + 1) % ring.length]);
  for (let i = 1; i < ring.length; i++) if (side(i) > side(longest)) longest = i;
  const [a, b] = [ring[longest], ring[(longest + 1) % ring.length]];
  const length = a.distanceTo(b);
  const d = b.clone().sub(a).normalize();
  const inward = new Vector2(-d.y, d.x);
  const free = (p: Vector2) => contains(ring, p) && !holes.some(h => contains(h, p));
  for (let at = 7; at < length - 6; at += 15 + (hash % 5)) {
    const big = Math.round(at) % 2 === 0;
    const [l, w, h] = big ? [2, 1.6, 2.4] : [0.9, 0.7, 1.1];
    const centre = a.clone().addScaledVector(d, at).addScaledVector(inward, 5);
    const corners = [[-l, -w], [l, -w], [l, w], [-l, w]].map(([u, v]) => centre.clone().addScaledVector(d, u).addScaledVector(inward, v));
    if (!corners.every(free)) continue;
    corners.forEach((p, i) => {
      const q = corners[(i + 1) % 4];
      mesh.triangle([p.x, y, p.y], [p.x, y + h, p.y], [q.x, y, q.y], big ? wall : WHITE, undefined, y);
      mesh.triangle([q.x, y, q.y], [p.x, y + h, p.y], [q.x, y + h, q.y], big ? wall : WHITE, undefined, y);
    });
    mesh.flat(corners, [], y + h, big ? roof : WHITE);
  }
}
function contains(ring: Vector2[], p: Vector2) {
  let within = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = [ring[i], ring[j]];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) within = !within;
  }
  return within;
}

/** Four slopes meeting in a ridge along the long side: the usual mahalla house. */
function hippedRoof(mesh: Mesher, ring: Vector2[], y: number, tint: Color) {
  const [a, b, c, d] = ring[0].distanceTo(ring[1]) >= ring[1].distanceTo(ring[2]) ? ring : [ring[1], ring[2], ring[3], ring[0]];
  const width = Math.min(a.distanceTo(d), b.distanceTo(c));
  const from = a.clone().add(d).multiplyScalar(0.5);
  const to = b.clone().add(c).multiplyScalar(0.5);
  const inset = Math.min(0.5, width / 2 / (from.distanceTo(to) || 1));
  const rise = y + Math.min(width * 0.28, 3);
  const p = from.clone().lerp(to, inset);
  const q = to.clone().lerp(from, inset);
  const at = (v: Vector2, h: number): V3 => [v.x, h, v.y];
  const [A, B, C, D, P, Q] = [at(a, y), at(b, y), at(c, y), at(d, y), at(p, rise), at(q, rise)];
  mesh.triangle(A, P, B, tint);
  mesh.triangle(B, P, Q, tint);
  mesh.triangle(C, Q, D, tint);
  mesh.triangle(D, Q, P, tint);
  mesh.triangle(B, Q, C, tint);
  mesh.triangle(D, P, A, tint);
}

/** Shrinks the outline towards its centre: round for a dome, straight for a cone or pyramid. */
function taperedRoof(mesh: Mesher, ring: Vector2[], from: number, to: number, shape: 'dome' | 'cone', tint: Color) {
  const centre = ring.reduce((sum, p) => sum.add(p), new Vector2()).divideScalar(ring.length);
  const steps = shape === 'dome' ? 6 : 1;
  const at = (p: Vector2, step: number): V3 => {
    const angle = ((step / steps) * Math.PI) / 2;
    const [scale, rise] = shape === 'dome' ? [Math.cos(angle), Math.sin(angle)] : [1 - step, step];
    return [centre.x + (p.x - centre.x) * scale, from + (to - from) * rise, centre.y + (p.y - centre.y) * scale];
  };
  for (let s = 0; s < steps; s++) {
    for (let i = 0; i < ring.length; i++) {
      const [a, b] = [ring[i], ring[(i + 1) % ring.length]];
      mesh.triangle(at(a, s), at(a, s + 1), at(b, s), tint);
      if (s < steps - 1) mesh.triangle(at(b, s), at(a, s + 1), at(b, s + 1), tint);
    }
  }
}

export function areaGeometry(areas: Area[]) {
  const mesh = new Mesher();
  for (const a of areas) mesh.flat(wind(a.p, false), (a.o ?? []).map(o => wind(o, true)), 0, WHITE);
  const g = mesh.build();
  const [p, uv] = [g.getAttribute('position'), g.getAttribute('uv')];
  // One repeat of the ground texture is 10 m; cells start at whole kilometres, so it runs on across them.
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 10, p.getZ(i) / 10);
  return g;
}

interface Strip { p: Points; from: number; to: number; y?: number | number[] }

/** Flat strips with mitred corners, `from` and `to` metres to the right of the line. v runs along it in metres, u from 0 to 1 across. */
function stripGeometry(strips: Strip[]) {
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (const { p, from, to, y = 0 } of strips) {
    const line: Vector2[] = [];
    const heights: number[] = [];
    for (let i = 0; i < p.length; i += 2) {
      const next = new Vector2(p[i] / 10, p[i + 1] / 10);
      if (line.length && line.at(-1)!.distanceTo(next) <= 0.05) continue;
      line.push(next);
      heights.push(typeof y === 'number' ? y : y[i / 2]);
    }
    if (line.length < 2) continue;
    let along = 0;
    line.forEach((point, i) => {
      const before = point.clone().sub(line[i - 1] ?? point).normalize();
      const after = (line[i + 1] ?? point).clone().sub(point).normalize();
      const tangent = before.clone().add(after).normalize();
      if (!tangent.lengthSq()) tangent.copy(after.lengthSq() ? after : before);
      // Sharp corners would throw the miter far out: limit it.
      const miter = 1 / Math.max(0.5, tangent.dot(after.lengthSq() ? after : before));
      const base = position.length / 3;
      if (i) along += point.distanceTo(line[i - 1]);
      for (const side of [to * miter, from * miter]) position.push(point.x - tangent.y * side, heights[i], point.y + tangent.x * side);
      uv.push(1, along, 0, along);
      if (i) index.push(base - 2, base, base - 1, base - 1, base, base + 1);
    });
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  g.setAttribute('normal', new BufferAttribute(new Int8Array(position.length).map((_, i) => (i % 3 === 1 ? 127 : 0)), 3, true));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(index);
  return g;
}

export const ribbonGeometry = (lines: { p: Points; w: number }[]) => grounded(stripGeometry(lines.map(({ p, w }) => ({ p, from: -w / 20, to: w / 20 }))));

/** Lane lines by the real width of each road: solid edges, a double line between directions, dashes between lanes. */
export function markingGeometry(roads: { p: Points; w: number; o?: 1; y?: number[] }[]) {
  const solid: Strip[] = [];
  const dashed: Strip[] = [];
  for (const { p, w, o, y } of roads) {
    const half = w / 20;
    const line = (list: Strip[], at: number, thick = 0.14) => list.push({ p, from: at - thick / 2, to: at + thick / 2, y: y?.map(h => h / 10 + DECK + 0.03) });
    line(solid, -half + 0.35);
    line(solid, half - 0.35);
    const usable = o ? w / 10 : half;
    const lanes = Math.max(1, Math.floor(usable / 3.2));
    for (let i = 1; i < lanes; i++) {
      const at = (i * usable) / lanes;
      if (o) line(dashed, at - half);
      else [at, -at].forEach(x => line(dashed, x));
    }
    if (!o) {
      if (lanes > 1) [-0.16, 0.16].forEach(x => line(solid, x));
      else line(dashed, 0);
    }
  }
  return { solid: stripGeometry(solid), dashed: stripGeometry(dashed) };
}

/** Metres on the ground as texture coordinates: where roads overlap they show the same picture, whichever is on top. */
function grounded(g: BufferGeometry) {
  const [p, uv] = [g.getAttribute('position'), g.getAttribute('uv')];
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), p.getZ(i));
  return g;
}

/** Round ends, so that roads flow into each other at every bend and junction. */
export function capGeometry(roads: Road[]) {
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (const { p, w, y } of roads) {
    for (const at of [0, p.length - 2]) {
      const height = y ? y[at / 2] / 10 + DECK : 0;
      const [x, z] = [p[at] / 10, p[at + 1] / 10];
      const base = position.length / 3;
      position.push(x, height, z);
      uv.push(x, z);
      for (let i = 0; i < 16; i++) {
        const [u, v] = [(Math.cos((i * Math.PI) / 8) * w) / 20, (Math.sin((i * Math.PI) / 8) * w) / 20];
        position.push(x + u, height, z + v);
        uv.push(x + u, z + v);
        index.push(base, base + 1 + ((i + 1) % 16), base + 1 + i);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  g.setAttribute('normal', new BufferAttribute(new Int8Array(position.length).map((_, i) => (i % 3 === 1 ? 127 : 0)), 3, true));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(index);
  return g;
}

/** How far the surface of a raised road lies above its nominal height, to stay clear of the ground. */
export const DECK = 0.06;
const CONCRETE = new Color('#b7b3aa');
const RAIL = new Color('#8b9498');

/** Everything of a bridge but its surface: sides, underside, parapets and columns. */
export function bridgeGeometry(roads: { p: Points; y?: number[]; w: number; open?: number[] }[]) {
  const mesh = new Mesher();
  const quad = (a: V3, b: V3, c: V3, d: V3, tint: Color) => {
    mesh.triangle(a, b, c, tint);
    mesh.triangle(a, c, d, tint);
  };
  for (const { p, y, w, open } of roads) {
    if (!y) continue;
    const half = w / 20;
    let walked = 0;
    let column = 6;
    for (let i = 1; i < y.length; i++) {
      const [ax, az, bx, bz] = [p[i * 2 - 2] / 10, p[i * 2 - 1] / 10, p[i * 2] / 10, p[i * 2 + 1] / 10];
      const [ha, hb] = [y[i - 1] / 10 + DECK, y[i] / 10 + DECK];
      const length = Math.hypot(bx - ax, bz - az);
      if (length < 0.05 || (ha < 0.3 && hb < 0.3)) continue;
      const [nx, nz] = [-(bz - az) / length, (bx - ax) / length];
      const a = (out: number, up: number): V3 => [ax + nx * out, ha + up, az + nz * out];
      const b = (out: number, up: number): V3 => [bx + nx * out, hb + up, bz + nz * out];
      // Low ramps stand on an earth bank, high ones on columns.
      const under = (h: number) => (h < 2.5 ? -h : -1.1);
      for (const s of [-1, 1]) {
        const o = s * half;
        if ((open?.[i - 1] ?? 0) & (s < 0 ? 1 : 2)) continue;
        quad(a(o, under(ha)), a(o, 0), b(o, 0), b(o, under(hb)), CONCRETE);
        quad(a(o, 0), a(o, 0.75), b(o, 0.75), b(o, 0), CONCRETE);
        quad(a(o - s * 0.3, 0), a(o - s * 0.3, 0.75), b(o - s * 0.3, 0.75), b(o - s * 0.3, 0), CONCRETE);
        quad(a(o, 0.75), a(o - s * 0.3, 0.75), b(o - s * 0.3, 0.75), b(o, 0.75), CONCRETE);
        quad(a(o - s * 0.15, 1.05), a(o - s * 0.15, 1.15), b(o - s * 0.15, 1.15), b(o - s * 0.15, 1.05), RAIL);
      }
      if (ha >= 2.5 || hb >= 2.5) quad(a(-half, under(ha)), a(half, under(ha)), b(half, under(hb)), b(-half, under(hb)), CONCRETE);
      for (; column < walked + length; column += 24) {
        const t = (column - walked) / length;
        const h = ha + (hb - ha) * t - 1.1;
        if (h < 2.2 || (open?.[i - 1] ?? 0) & 4) continue;
        for (const o of half > 5 ? [-half * 0.55, half * 0.55] : [0]) {
          const [x, z] = [ax + (bx - ax) * t + nx * o, az + (bz - az) * t + nz * o];
          const corner = (u: number, v: number, up: number): V3 => [x + ((bx - ax) / length) * u + nx * v, up, z + ((bz - az) / length) * u + nz * v];
          const r = 0.55;
          for (const [u0, v0, u1, v1] of [[-r, -r, r, -r], [r, -r, r, r], [r, r, -r, r], [-r, r, -r, -r]]) quad(corner(u0, v0, 0), corner(u0, v0, h), corner(u1, v1, h), corner(u1, v1, 0), CONCRETE);
        }
      }
      walked += length;
    }
  }
  return mesh.build();
}
export const deckGeometry = (roads: { p: Points; y?: number[]; w: number }[]) =>
  grounded(stripGeometry(roads.filter(r => r.y).map(({ p, y, w }) => ({ p, from: -w / 20, to: w / 20, y: y!.map(h => h / 10 + DECK) }))));

/** Worn patches, `holes` as in Cell. Two textures: potholes and manhole covers. */
export function holeGeometry(holes: number[], covers: boolean) {
  const strips: Strip[] = [];
  for (let i = 0; i < holes.length; i += 4) {
    const [x, z, angle, size] = holes.slice(i, i + 4);
    if (size < 0 !== covers) continue;
    const half = Math.abs(size) / 20;
    const [dx, dz] = [Math.cos((angle * Math.PI) / 180) * half * 10, Math.sin((angle * Math.PI) / 180) * half * 10];
    strips.push({ p: [x - dx, z - dz, x + dx, z + dz], from: -half, to: half });
  }
  const g = stripGeometry(strips);
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setY(i, i % 4 < 2 ? 0 : 1);
  return g;
}

export const PAVEMENT = 2.4;
export const KERB = 0.16;
/** Raised slabs with a kerb stone along the road, which lies to the left of every line. */
export function pavementGeometry(lines: Points[]) {
  const half = PAVEMENT / 2;
  const top = stripGeometry(lines.map(p => ({ p, from: -half + 0.18, to: half, y: KERB })));
  const stone = stripGeometry(lines.map(p => ({ p, from: -half, to: -half + 0.18, y: KERB })));
  // The two upright sides: the edge vertices of a flat strip, pulled down to the road.
  const upright = (source: BufferGeometry, edge: 0 | 1) => {
    const [from, index] = [source.getAttribute('position'), source.index!];
    const position: number[] = [];
    for (let i = 0; i < index.count; i += 6) {
      const [a, b] = [index.getX(i) + edge, index.getX(i + 1) + edge];
      const [ax, az, bx, bz] = [from.getX(a), from.getZ(a), from.getX(b), from.getZ(b)];
      const quad = !edge ? [[ax, 0, az], [bx, 0, bz], [ax, KERB, az], [ax, KERB, az], [bx, 0, bz], [bx, KERB, bz]] : [[ax, 0, az], [ax, KERB, az], [bx, 0, bz], [bx, 0, bz], [ax, KERB, az], [bx, KERB, bz]];
      position.push(...quad.flat());
    }
    const g = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
    g.computeVertexNormals();
    return g;
  };
  // One mesh for all the stone.
  const flatStone = stone.toNonIndexed();
  flatStone.deleteAttribute('uv');
  flatStone.deleteAttribute('normal');
  flatStone.computeVertexNormals();
  const sides = [upright(stone, 1), upright(top, 0)];
  return { top, sides, stone: mergeGeometries([flatStone, ...sides]) };
}

/** Ballast with sleepers (textured along the line) and two steel rails standing on it. */
export function railGeometry(roads: Road[]) {
  const height = (y: number[] | undefined, up: number) => (y ? y.map(h => h / 10 + DECK + up) : up);
  const strip = (from: number, to: number, up: number) => stripGeometry(roads.map(({ p, y }) => ({ p, from, to, y: height(y, up) })));
  const rail = (at: number) => [strip(at - 0.05, at + 0.05, 0.24), strip(at - 0.09, at + 0.09, 0.13)];
  return { bed: strip(-1.75, 1.75, 0.08), rails: [...rail(-0.76), ...rail(0.76)] };
}

/** Arrows before every junction, one per lane, and the line to stop at. */
export function arrowGeometry(marks: { p: Points; w: number; o?: 1; y?: number[] }[]) {
  const position: number[] = [];
  const uv: number[] = [];
  const stops: Strip[] = [];
  for (const { p, w, o, y } of marks) {
    if (y) continue;
    for (const end of o ? [1] : [1, -1]) {
      // The last stretch long enough to take an arrow.
      const n = p.length / 2;
      const [i, j] = end > 0 ? [n - 2, n - 1] : [1, 0];
      const [ax, az, bx, bz] = [p[i * 2] / 10, p[i * 2 + 1] / 10, p[j * 2] / 10, p[j * 2 + 1] / 10];
      const length = Math.hypot(bx - ax, bz - az);
      if (length < 22) continue;
      const [dx, dz] = [(bx - ax) / length, (bz - az) / length];
      const usable = o ? w / 10 : w / 20;
      const lanes = Math.max(1, Math.floor(usable / 3.2));
      const from = o ? -usable / 2 : 0;
      const at = (forward: number, right: number) => [bx + dx * forward - dz * right, 0, bz + dz * forward + dx * right];
      const [s, e] = [at(-0.6, from + 0.3), at(-0.6, from + usable - 0.3)];
      stops.push({ p: [s[0] * 10, s[2] * 10, e[0] * 10, e[2] * 10], from: -0.2, to: 0.2 });
      if (lanes < 2) continue;
      for (let lane = 0; lane < lanes; lane++) {
        // Left lane turns left, right lane turns right, the others go straight on.
        const kind = lane === 0 ? 0 : lane === lanes - 1 ? 2 : 1;
        const middle = from + ((lane + 0.5) * usable) / lanes;
        const [a, b, c, d] = [at(-13, middle - 1), at(-13, middle + 1), at(-7.5, middle - 1), at(-7.5, middle + 1)];
        position.push(...a, ...b, ...c, ...b, ...d, ...c);
        const [l, r] = [kind / 3 + 0.01, (kind + 1) / 3 - 0.01];
        uv.push(l, 0, r, 0, l, 1, r, 0, r, 1, l, 1);
      }
    }
  }
  const arrows = new BufferGeometry();
  arrows.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  arrows.setAttribute('normal', new BufferAttribute(new Int8Array(position.length).map((_, i) => (i % 3 === 1 ? 127 : 0)), 3, true));
  arrows.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  return { arrows, stops: stripGeometry(stops) };
}

/** Kerbed strip of an avenue and, standing on it, panels for the fence texture. */
export function fenceGeometry(lines: Points[]) {
  const kerb = stripGeometry(lines.map(p => ({ p, from: -0.28, to: 0.28, y: 0.17 })));
  const mesh: number[] = [];
  const uv: number[] = [];
  const sides: number[] = [];
  for (const p of lines) {
    let along = 0;
    for (let i = 2; i < p.length; i += 2) {
      const [ax, az, bx, bz] = [p[i - 2] / 10, p[i - 1] / 10, p[i] / 10, p[i + 1] / 10];
      const length = Math.hypot(bx - ax, bz - az);
      mesh.push(ax, 0.17, az, bx, 0.17, bz, ax, 1.2, az, ax, 1.2, az, bx, 0.17, bz, bx, 1.2, bz);
      const [u, v] = [along / 2, (along + length) / 2];
      uv.push(u, 0, v, 0, u, 1, u, 1, v, 0, v, 1);
      const [nx, nz] = [(-(bz - az) / length) * 0.28, ((bx - ax) / length) * 0.28];
      for (const s of [1, -1]) {
        const [a, b, c, d] = [[ax + nx * s, 0, az + nz * s], [bx + nx * s, 0, bz + nz * s], [ax + nx * s, 0.17, az + nz * s], [bx + nx * s, 0.17, bz + nz * s]];
        sides.push(...(s > 0 ? [a, b, c, c, b, d] : [a, c, b, c, d, b]).flat());
      }
      along += length;
    }
  }
  const plain = (list: number[]) => {
    const g = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(list), 3));
    g.computeVertexNormals();
    return g;
  };
  return { kerb, sides: plain(sides), panels: plain(mesh).setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)) };
}

/** Where the front entrance of a university stands: the middle of its longest wall. */
export function frontOf(b: Building) {
  const ring = wind(b.p, false);
  let best = { length: 0, x: 0, z: 0, angle: 0 };
  ring.forEach((a, i) => {
    const c = ring[(i + 1) % ring.length];
    const length = a.distanceTo(c);
    // Outward is to the right of the wall, as everywhere in this file.
    if (length > best.length) best = { length, x: (a.x + c.x) / 2, z: (a.y + c.y) / 2, angle: Math.atan2(-(c.x - a.x), c.y - a.y) };
  });
  return { ...best, height: Math.min(b.h / 10 - 0.6, 10.5) };
}

/** Zebra stripes: `crossings` is x, z, road direction, road width, ... as in Cell. */
export function crossingGeometry(crossings: number[]) {
  const stripes: Strip[] = [];
  for (let i = 0; i < crossings.length; i += 4) {
    const [x, z, angle, width] = crossings.slice(i, i + 4);
    const [dx, dz] = [Math.cos((angle * Math.PI) / 180) * 20, Math.sin((angle * Math.PI) / 180) * 20]; // 2 m each way
    for (let at = -width / 20 + 0.4; at + 0.5 < width / 20; at += 1) stripes.push({ p: [x - dx, z - dz, x + dx, z + dz], from: at, to: at + 0.5 });
  }
  return stripGeometry(stripes);
}

/**
 * Concrete frames of buildings under construction. The attribute `stage` is the share of the work at which
 * a piece appears, plus the number of the site, so that a shader can let every site grow at its own pace.
 */
export function siteGeometry(sites: { p: Points; floors: number; done: number | null }[]) {
  const mesh = new Mesher();
  const stage: number[] = [];
  const slab = new Color('#b3aea4');
  const column = new Color('#9d988e');
  const fence = new Color('#3f7fae');
  const brick = new Color('#b5674a');
  const mark = (value: number) => {
    while (stage.length < mesh.position.length / 3) stage.push(value);
  };
  sites.forEach(({ p, floors }, number) => {
    const ring = wind(p, false);
    const centre = ring.reduce((sum, q) => sum.add(q), new Vector2()).divideScalar(ring.length);
    const inner = ring.map(q => q.clone().lerp(centre, 0.05));
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length];
      const [u, v] = [a, b].map(q => q.clone().add(q.clone().sub(centre).normalize().multiplyScalar(3)));
      const length = u.distanceTo(v);
      if (length > 1) post(mesh, (u.x + v.x) / 2, (u.y + v.y) / 2, 0, length, 2, 0.08, fence, v.clone().sub(u).divideScalar(length));
    });
    mark(number);
    for (let f = 0; f < floors; f++) {
      const y = f * 3.2;
      ring.forEach((a, i) => {
        const b = ring[(i + 1) % ring.length];
        const [c, d] = [inner[i], inner[(i + 1) % ring.length]];
        const length = c.distanceTo(d);
        for (let at = 0; at < length; at += Math.max(5.5, length / 7)) post(mesh, c.x + ((d.x - c.x) * at) / length, c.y + ((d.y - c.y) * at) / length, y, 0.45, 2.95, 0.45, column);
        // Edge of the slab.
        mesh.triangle([a.x, y + 2.95, a.y], [a.x, y + 3.2, a.y], [b.x, y + 2.95, b.y], slab);
        mesh.triangle([b.x, y + 2.95, b.y], [a.x, y + 3.2, a.y], [b.x, y + 3.2, b.y], slab);
      });
      mesh.flat(ring, [], y + 3.2, slab);
      mark(number + ((f + 1) / (floors + 1)) * 0.9);
      // Masonry follows the frame three floors behind.
      ring.forEach((_, i) => {
        const [c, d] = [inner[i], inner[(i + 1) % ring.length]];
        const length = c.distanceTo(d);
        if (length > 2) post(mesh, (c.x + d.x) / 2, (c.y + d.y) / 2, y, length, 1.3 + ((i + f) % 2) * 1.6, 0.25, brick, d.clone().sub(c).divideScalar(length));
      });
      mark(number + Math.min(0.97, ((f + 4) / (floors + 1)) * 0.9));
    }
  });
  const g = mesh.build();
  g.setAttribute('stage', new BufferAttribute(new Float32Array(stage), 1));
  // How far the work has come; unknown sites are shown half built.
  g.setAttribute('done', new BufferAttribute(new Float32Array(stage.map(v => sites[Math.floor(v)].done ?? 0.5)), 1));
  return g;
}
