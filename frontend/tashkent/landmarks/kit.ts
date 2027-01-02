import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Hosting, Laid } from '../../../engine/people/dining.ts';
import type { Motion } from '../../../engine/people/motions.ts';
import { letters, type Look, looks, type Sign } from './looks.ts';

export type XZ = [x: number, z: number];

/** Half-width of a four-centred arch `t` of the way (0-1) from the springing to the tip, as a share of the half-span. */
export const ogive = (t: number) => (1 - t ** 2.1) ** 0.62 * (1 - 0.18 * t);

/** Outline of an arched opening: `w` wide, `h` high to the tip, straight up to `spring`. */
export function arch(w: number, h: number, spring = h - w * 0.62, round = false): XZ[] {
  const curve = Array.from({ length: 9 }, (_, i): XZ => {
    const t = i / 8;
    return [(w / 2) * (round ? Math.sqrt(1 - t * t) : t === 1 ? 0 : ogive(t)), spring + (h - spring) * t];
  });
  return [[w / 2, 0], ...curve, ...curve.slice(0, -1).reverse().map(([x, y]): XZ => [-x, y]), [-w / 2, 0]];
}

const shape = (p: XZ[]) => new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y)));

/** Texture coordinates in metres, projected along whichever axis the face looks. */
function metric(g: THREE.BufferGeometry) {
  const { array: p, count } = g.getAttribute('position'), { array: n } = g.getAttribute('normal');
  const uv = new Float32Array(count * 2);
  for (let i = 0, k = 0; i < uv.length; i += 2, k += 3) {
    const x = Math.abs(n[k]), y = Math.abs(n[k + 1]), z = Math.abs(n[k + 2]), flat = y > x && y > z;
    uv[i] = !flat && x > z ? p[k + 2] : p[k];
    uv[i + 1] = flat ? p[k + 2] : p[k + 1];
  }
  return g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}
/** Corners of a box one metre wide and the ways its faces look, in the order three.js gives them. Most of a famous place is boxes, thousands of them. */
const [CORNERS, FACES] = (() => { const { position, normal } = new THREE.BoxGeometry().toNonIndexed().attributes; return [position.array, normal.array]; })();

/** The pavement under tables, metres: no thicker, for topchans and the shoes beside them stand on the ground. */
const FLOOR = 0.03;
/** A picture of leaves: where it is and where it looks. */
type Card = [x: number, y: number, z: number, nx: number, ny: number, nz: number];
/** The same look, so many times as bright. */
const shaded = (look: Look, by: number) => look.replace(/#.*/, css => `#${new THREE.Color(css).multiplyScalar(by).getHexString()}`) as Look;

/** Normals and colours in bytes, as the houses of the city have them: two fifths less to keep in memory. */
function slim(g: THREE.BufferGeometry) {
  for (const [key, Bytes, one] of [['normal', Int8Array, 127], ['color', Uint8Array, 255]] as const) {
    const a = g.getAttribute(key)?.array;
    if (!a) continue;
    const bytes = new Bytes(a.length);
    for (let i = 0; i < a.length; i++) bytes[i] = Math.round(a[i] * one);
    g.setAttribute(key, new THREE.BufferAttribute(bytes, 3, true));
  }
  return g;
}

/**
 * Collects the parts of one landmark and merges them, one mesh per material.
 * Local axes: x along `degrees` of the plan (as in OpenStreetMap turned to our z south), z to the right of it, y up.
 */
export class Model {
  private parts = new Map<string, THREE.BufferGeometry[]>();
  /** Set while small things are drawn: they get a mesh of their own, which the scene hides from afar. */
  private small = '';
  private origin: THREE.Matrix4;
  private signs: (Sign & { geometry: THREE.BufferGeometry })[] = [];
  /** Panes so far: every one gets a number of its own, which decides whether it is lit. */
  private count = 0;
  private at = new THREE.Matrix4();
  private hosting: Hosting = { tables: [], topchans: [], posts: [], bays: [], lamps: [] };
  /** Where waiters come out, in the axes of the tables that are laid after it. */
  door: XZ | null = null;
  /** Set while tables under a roof are laid. */
  private roofed = false;
  private degrees: number;
  constructor(x: number, z: number, degrees = 0) {
    this.degrees = degrees;
    this.origin = new THREE.Matrix4().makeRotationY((-degrees * Math.PI) / 180).setPosition(x, 0, z);
  }

  /** City coordinates in the axes of the landmark. */
  local([x, z]: XZ): XZ {
    const p = new THREE.Vector3(x, 0, z).applyMatrix4(this.origin.clone().invert());
    return [p.x, p.z];
  }

  /** Runs `draw` with its own axes: moved to x, z, turned clockwise as seen from above, lifted by y. */
  within(x: number, z: number, degrees: number, draw: () => void, y = 0) {
    const before = this.at.clone();
    this.at.multiply(new THREE.Matrix4().makeRotationY((-degrees * Math.PI) / 180).setPosition(x, y, z));
    draw();
    this.at.copy(before);
  }

  /** A place in the city and the way something turned by `degrees` looks there, radians. */
  private placed(x: number, y: number, z: number, degrees = 0) {
    const m = this.origin.clone().multiply(this.at);
    const p = new THREE.Vector3(x, y, z).applyMatrix4(m);
    const a = (degrees * Math.PI) / 180;
    const d = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)).transformDirection(m);
    return { x: p.x, y: p.y, z: p.z, heading: Math.atan2(d.z, d.x) };
  }
  /** Tables that `draw` lays stand under a roof. */
  under(draw: () => void) {
    this.roofed = true;
    draw();
    this.roofed = false;
  }
  /** Tables on the bare ground, by the axes they were laid in. */
  private bare = new Map<string, { at: THREE.Matrix4; spots: XZ[] }>();
  /** A table for the guests. The waiter keeps to the wall until abreast of the next aisle. Where it would stand on the bare ground it is paved, see build(). */
  lay(x: number, z: number, y: number, table: Omit<Laid, 'x' | 'y' | 'z' | 'heading' | 'way'>, turn = 0) {
    if (!y) {
      const key = this.at.elements.join(), { spots } = this.bare.get(key) ?? this.bare.set(key, { at: this.at.clone(), spots: [] }).get(key)!;
      spots.push([x, z]);
      y = FLOOR;
    }
    const way = this.door && ([this.door, [x + 1.3, this.door[1]], [x + 1.3, z]] as XZ[]).flatMap(([a, b]) => { const p = this.placed(a, y, b); return [p.x, p.z]; });
    this.hosting.tables.push({ ...this.placed(x, y, z, turn), ...table, roofed: this.roofed || undefined, way: way ?? undefined });
  }
  /** A topchan of a teahouse: the city has the model, seats people on it, and the visitor may sit down too. Its open side looks along +z. */
  topchan(x: number, z: number, turn = 0) {
    const { x: cx, z: cz, heading } = this.placed(x, 0, z, turn + 90);
    this.hosting.topchans.push({ x: cx, z: cz, angle: heading });
  }
  /** Somebody who stands there and looks along +z, turned clockwise by `turn`: while the place is open or, for a feast, while that is on. */
  post(x: number, z: number, motion: Motion, turn = 0, feast?: true, y = 0) {
    this.hosting.posts.push({ ...this.placed(x, y, z, turn + 90), motion, feast });
  }
  /** Runs `draw` with axes that lie in the city at x, z and look along `face`, whatever the landmark is turned to. */
  city([x, z]: XZ, [fx, fz]: XZ, draw: () => void) {
    const [lx, lz] = this.local([x, z]);
    this.within(lx, lz, facing(fx, fz) - this.degrees, draw);
  }
  /** A place for a guest's car, which stands along +z. */
  bay(x: number, z: number, turn = 0) {
    const p = this.placed(x, 0, z, turn + 90);
    this.hosting.bays.push(p.x, p.z, (p.heading * 180) / Math.PI);
  }
  /** Light falls on the ground here. */
  shine(x: number, z: number) {
    const p = this.placed(x, 0, z);
    this.hosting.lamps.push(p.x, p.z);
  }
  /** A hand of a clock whose dial looks along z, turning at x, y, z once in so many hours. The city sets it by its own time, see CityScene.live(). */
  hand(x: number, y: number, z: number, long: number, wide: number, hours: number) {
    this.hands.push({ at: this.at.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z)), long, wide, hours });
  }
  private hands: { at: THREE.Matrix4; long: number; wide: number; hours: number }[] = [];

  /** Whatever `draw` adds is seen only from close by. */
  fine(draw: () => void) {
    this.small = '~';
    draw();
    this.small = '';
  }

  add(look: Look, geometry: THREE.BufferGeometry, own = false) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    if (!own) metric(g);
    for (const key of Object.keys(g.attributes)) if (!/^(position|normal|uv)$/.test(key)) g.deleteAttribute(key);
    this.put(look, g.applyMatrix4(this.at));
  }
  private put(look: Look, g: THREE.BufferGeometry) {
    const [kind, css] = look.split('#');
    if (css) {
      const c = new THREE.Color(`#${css}`), colours = new Float32Array(g.getAttribute('position').count * 3);
      for (let i = 0; i < colours.length; i += 3) [colours[i], colours[i + 1], colours[i + 2]] = [c.r, c.g, c.b];
      g.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    }
    const name = (kind || 'paint') + this.small, list = this.parts.get(name);
    list ? list.push(g) : this.parts.set(name, [g]);
  }

  /** Glass facing +z, `x` its middle and `y` its foot, divided into columns and rows of panes. */
  pane(look: Look, w: number, h: number, x: number, y: number, z: number, columns = 1, rows = 1) {
    const g = new THREE.PlaneGeometry(w, h).translate(x, y + h / 2, z);
    const uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * columns + this.count, uv.getY(i) * rows);
    this.count = (this.count + columns) % 997;
    this.add(look, g, true);
  }
  /** Glass of any outline in the plane of x and y, one window: it is lit, or not, as a whole. */
  glazed(look: Look, outline: XZ[], z: number) {
    const g = new THREE.ShapeGeometry(shape(outline), 4).translate(0, 0, z);
    g.computeBoundingBox();
    const { min, max } = g.boundingBox!, uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) - min.x) / (max.x - min.x) * 0.999 + this.count, (uv.getY(i) - min.y) / (max.y - min.y) * 0.999);
    this.count = (this.count + 1) % 997;
    this.add(look, g, true);
  }
  /**
   * The face of a wall at z with openings through it, `deep` to the back: only what is seen from the front.
   * `outline` and openings are in the plane of x and y.
   */
  pierced(look: Look, outline: XZ[], holes: XZ[][], z: number, deep: number, reveal = look) {
    const s = shape(outline);
    s.holes.push(...holes.map(h => shape(h)));
    this.add(look, new THREE.ShapeGeometry(s, 4).translate(0, 0, z));
    const position = holes.flatMap(hole => {
      const area = hole.reduce((sum, [x, y], i) => sum + x * hole[(i + 1) % hole.length][1] - hole[(i + 1) % hole.length][0] * y, 0);
      const ring = area > 0 ? hole : [...hole].reverse();
      return ring.flatMap(([ax, ay], i) => {
        const [bx, by] = ring[(i + 1) % ring.length];
        return [ax, ay, z, bx, by, z - deep, ax, ay, z - deep, ax, ay, z, bx, by, z, bx, by, z - deep];
      });
    });
    if (!position.length) return;
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(position), 3));
    g.computeVertexNormals();
    this.add(reveal, g);
  }

  /** `y` is the bottom. */
  box(look: Look, w: number, h: number, d: number, x = 0, y = 0, z = 0) {
    const position = new Float32Array(108), normal = new Float32Array(108), uv = new Float32Array(72), { elements: m } = this.at;
    for (let i = 0, k = 0; i < 72; i += 2, k += 3) {
      const nx = FACES[k], ny = FACES[k + 1], nz = FACES[k + 2], px = CORNERS[k] * w + x, py = CORNERS[k + 1] * h + y + h / 2, pz = CORNERS[k + 2] * d + z;
      // As metric() does it, before the box is put in its place; the place is only turned and moved.
      uv[i] = nx ? pz : px;
      uv[i + 1] = ny ? pz : py;
      for (let r = 0; r < 3; r++) {
        position[k + r] = m[r] * px + m[r + 4] * py + m[r + 8] * pz + m[r + 12];
        normal[k + r] = m[r] * nx + m[r + 4] * ny + m[r + 8] * nz;
      }
    }
    this.put(look, new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(position, 3)).setAttribute('normal', new THREE.BufferAttribute(normal, 3)).setAttribute('uv', new THREE.BufferAttribute(uv, 2)));
  }
  cylinder(look: Look, top: number, bottom: number, h: number, x = 0, y = 0, z = 0, sides = 24) {
    let g: THREE.BufferGeometry = new THREE.CylinderGeometry(top, bottom, h, sides).translate(x, y + h / 2, z);
    const uv = g.getAttribute('uv');
    const round = Math.max(top, bottom) * Math.PI * 2;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * round, uv.getY(i) * h);
    // Few sides are facets, many are a round surface.
    if (sides <= 12 && Math.max(top, bottom) > 1) (g = g.toNonIndexed()).computeVertexNormals();
    this.add(look, g, true);
  }
  /** Turned on a lathe: pairs of radius and height. `ribs` swell the surface like a melon. What has the colour of a leaf is a plant and gets twigs. */
  turned(look: Look, profile: XZ[], x = 0, y = 0, z = 0, sides = 40, ribs = 0) {
    const g = new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(Math.max(0, r), h)), sides);
    const [p, uv] = [g.getAttribute('position'), g.getAttribute('uv')];
    const wide = Math.max(...profile.map(q => q[0]));
    const high = profile.at(-1)![1] - profile[0][1];
    for (let i = 0; i < p.count; i++) {
      uv.setXY(i, uv.getX(i) * wide * Math.PI * 2, uv.getY(i) * high);
      if (!ribs) continue;
      const swell = 1 - 0.05 * (1 - Math.abs(Math.sin((Math.atan2(p.getZ(i), p.getX(i)) * ribs) / 2)));
      p.setXYZ(i, p.getX(i) * swell, p.getY(i), p.getZ(i) * swell);
    }
    if (ribs) g.computeVertexNormals();
    const plant = look.startsWith('leaf#');
    this.add(plant ? shaded(look, 0.45) : look, g.translate(x, y, z), true);
    if (!plant) return;
    // All over it, or it would look like plastic; nobody sees that from afar.
    const size = Math.min(0.5, 0.12 + 0.55 * wide), cards: Card[] = [];
    profile.slice(1).forEach(([r1, h1], k) => {
      const [r0, h0] = profile[k], side = Math.hypot(r1 - r0, h1 - h0) || 1;
      for (let left = (Math.PI * (r0 + r1) * side * 2.4) / size ** 2; left > 0; left--) {
        // These two steps spread points over a surface without rows or bare patches.
        const t = (cards.length * 0.754878) % 1, a = cards.length * 0.56984 * Math.PI * 2, [c, s] = [Math.cos(a), Math.sin(a)];
        const [r, out, up] = [r0 + (r1 - r0) * t, (h1 - h0) / side, (r0 - r1) / side];
        cards.push([x + c * (r + out * size * 0.15), y + h0 + (h1 - h0) * t + up * size * 0.15, z + s * (r + out * size * 0.15), c * out, up, s * out]);
      }
    });
    const before = this.small;
    this.small = '~';
    this.leaves(look, cards, size);
    this.small = before;
  }
  /** Pictures of leaves, `size` across, in three shades: where each is and about where it looks; every one is turned its own way. 'vine#' loses them for the winter. */
  leaves(look: Look, cards: Card[], size: number) {
    const [out, face, a, b, up] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(0, 1, 0)];
    for (const [third, shade] of [1.1, 1.5, 2].entries()) {
      const position: number[] = [], normal: number[] = [], uv: number[] = [];
      for (let i = third; i < cards.length; i += 3) {
        const [x, y, z, nx, ny, nz] = cards[i];
        out.set(nx, ny, nz);
        face.set(Math.sin(i * 1.7), Math.sin(i * 2.9), Math.sin(i * 4.3)).multiplyScalar(0.5).add(out).normalize();
        a.set(face.y, face.z, face.x).cross(face).normalize().applyAxisAngle(face, i).multiplyScalar(size / 2);
        b.crossVectors(face, a);
        // Lit as the round plant it belongs to, a little more from above.
        out.addScaledVector(up, 0.4).normalize();
        for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
          position.push(x + a.x * u + b.x * v, y + a.y * u + b.y * v, z + a.z * u + b.z * v);
          normal.push(out.x, out.y, out.z);
          uv.push((u + 1) / 2, (v + 1) / 2);
        }
      }
      if (!position.length) continue;
      const g = new THREE.BufferGeometry();
      for (const [name, list, n] of [['position', position, 3], ['normal', normal, 3], ['uv', uv, 2]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(list, n));
      this.put(shaded(look.replace('leaf', 'twig') as Look, shade), g.applyMatrix4(this.at));
    }
  }
  /** A slab with the given plan. */
  slab(look: Look, plan: XZ[], y: number, h: number) {
    this.add(look, new THREE.ExtrudeGeometry(shape(plan.map(([x, z]): XZ => [x, -z])), { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y, 0));
  }
  /** A flat piece in the plane of x and y, its back at z, growing towards +z. */
  panel(look: Look, outline: XZ[], thick: number, x = 0, y = 0, z = 0, holes: XZ[][] = []) {
    const s = shape(outline);
    s.holes.push(...holes.map(h => shape(h)));
    this.add(look, new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 4 }).translate(x, y, z));
  }
  /** Gabled roof: the ridge runs along x. */
  gable(look: Look, w: number, h: number, d: number, x = 0, y = 0, z = 0) {
    this.add(look, new THREE.ExtrudeGeometry(shape([[-d / 2, 0], [d / 2, 0], [0, h]]), { depth: w, bevelEnabled: false }).rotateY(Math.PI / 2).translate(x - w / 2, y, z));
  }
  /** A flat piece through four corners, seen from both sides. */
  plate(look: Look, [a, b, c, d]: [number, number, number][]) {
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([a, b, c, a, c, d, c, b, a, d, c, a].flat()), 3));
    g.computeVertexNormals();
    this.add(look, g);
  }
  /** A bar between two points. */
  bar(look: Look, a: [number, number, number], b: [number, number, number], thick: number, end = thick, sides = 8) {
    const [p, q] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
    const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize());
    this.add(look, new THREE.CylinderGeometry(end, thick, p.distanceTo(q), sides).applyQuaternion(turn).translate(...p.add(q).multiplyScalar(0.5).toArray()));
  }

  /** Letters on a wall that looks at +z; `tilt` turns them anticlockwise, radians. */
  sign(text: string, w: number, h: number, x: number, y: number, z: number, color = '#ffffff', plain: Sign['plain'] = false, tilt = 0) {
    this.signs.push({ text, w, h, color, plain, geometry: new THREE.PlaneGeometry(w, h).rotateZ(tilt).translate(x, y, z).applyMatrix4(this.at) });
  }

  /** The city around needs one group, a mesh for each material. */
  build() {
    const group = new THREE.Group();
    for (const { at, spots } of this.bare.values()) {
      // From the wall, which is where z is 0, to a step behind the last chair.
      const [xs, zs] = [0, 1].map(k => spots.map(s => s[k])), [x0, x1, z0, z1] = [Math.min(...xs) - 1.3, Math.max(...xs) + 1.3, Math.min(0, Math.min(...zs) - 1.3), Math.max(...zs) + 1.3];
      this.at = at;
      this.box('stone#b9b2a6', x1 - x0, FLOOR, z1 - z0, (x0 + x1) / 2, 0, (z0 + z1) / 2);
    }
    for (const [name, list] of this.parts) {
      const mesh = new THREE.Mesh(slim(mergeGeometries(list).applyMatrix4(this.origin)), looks()[name.replace('~', '') as keyof ReturnType<typeof looks>]);
      mesh.castShadow = mesh.receiveShadow = true;
      if (name.endsWith('~')) mesh.name = 'fine';
      group.add(mesh);
      for (const g of list) g.dispose();
    }
    if (this.signs.length) {
      const n = this.signs.length;
      this.signs.forEach(({ geometry }, i) => {
        const uv = geometry.getAttribute('uv');
        for (let k = 0; k < uv.count; k++) uv.setY(k, 1 - (i + 1 - uv.getY(k)) / n);
      });
      const names = new THREE.Mesh(mergeGeometries(this.signs.map(s => s.geometry)).applyMatrix4(this.origin), letters(this.signs));
      // Letters that nobody can read from afar.
      if (this.signs.every(s => s.h < 4)) names.name = 'fine';
      group.add(names);
    }
    if (Object.values(this.hosting).some(list => list.length)) group.userData.hosting = this.hosting;
    for (const { at, long, wide, hours } of this.hands) {
      const [dial, hand] = [new THREE.Group(), Object.assign(new THREE.Group(), { name: 'hand', userData: { hours } })];
      dial.applyMatrix4(new THREE.Matrix4().multiplyMatrices(this.origin, at));
      hand.add(new THREE.Mesh(new THREE.BoxGeometry(wide, long, 0.05).translate(0, long / 2 - wide, 0), looks().dark));
      group.add(dial.add(hand));
    }
    return group;
  }
}

// ---------- pieces of the old city ----------

/** Pointed dome on a drum with a frieze. `r` is the radius of the dome, `y` where the drum starts. */
export function dome(m: Model, look: Look, r: number, x: number, z: number, y: number, drum: number, { ribs = 0, wall = 'brick' as Look, tall = 1.12 } = {}) {
  m.cylinder(wall, r * 0.94, r * 0.94, drum, x, y, z, 40);
  if (drum > 1.2) m.cylinder('frieze', r * 0.97, r * 0.97, Math.min(1.25, drum * 0.4), x, y + drum - Math.min(1.7, drum * 0.5), z, 40);
  m.cylinder(wall, r * 1.05, r * 0.97, r * 0.07, x, y + drum - r * 0.03, z, 40);
  // Swells a little over the drum, then runs up to a point.
  const profile = Array.from({ length: 17 }, (_, i): XZ => {
    const t = i / 16;
    return [r * (t < 0.2 ? 0.97 + 0.16 * t : 1.002 * Math.sqrt(1 - ((t - 0.2) / 0.8) ** 2.15)), r * tall * t];
  });
  m.turned(look, profile, x, y + drum + r * 0.03, z, ribs ? ribs * 4 : 40, ribs);
  const top = y + drum + r * (tall + 0.02);
  m.turned(look.includes('#') ? 'shine#e0ae3c' : 'gold', [[r * 0.05, 0], [r * 0.03, r * 0.08], [r * 0.075, r * 0.15], [r * 0.02, r * 0.22], [r * 0.045, r * 0.28], [0.03, r * 0.36], [0.02, r * 0.55]], x, top - r * 0.03, z, 10);
}

/**
 * Pishtaq: a tall frame round a deep pointed niche with a door at the back. Faces +z, its face at z.
 * `d` is how deep the whole block is.
 */
export function pishtaq(m: Model, w: number, h: number, d: number, x: number, z: number, { wall = 'brick' as Look, y = 0, open = false, door = true, glazed = true } = {}) {
  const span = w * 0.56;
  const tip = h * 0.74;
  const deep = open ? d : d * 0.62;
  const front = z - deep;
  m.panel(wall, [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]], deep, x, y, front, [arch(span, tip)]);
  if (!open) m.box(wall, w, h, d - deep, x, y, z - d + (d - deep) / 2);
  // Glazed frame: two strips up the sides, spandrels over the arch, an inscription at the top.
  const strip = w * 0.085;
  for (const s of glazed ? [-1, 1] : []) m.box('tile', strip, h * 0.88, 0.12, x + s * (w / 2 - strip * 1.25), y + h * 0.03, z + 0.05);
  const spandrel: XZ[] = [[-span * 0.56, tip * 0.6], [span * 0.56, tip * 0.6], [span * 0.56, tip + w * 0.035], [-span * 0.56, tip + w * 0.035]];
  if (glazed) m.panel('tile', spandrel, 0.12, x, y, z, [arch(span * 1.001, tip).map(([a, b]): XZ => [a, Math.max(b, tip * 0.6 + 0.01)])]);
  if (glazed) m.box('frieze', w * 0.66, h * 0.09, 0.16, x, y + tip + (h - tip) * 0.36, z + 0.05);
  m.box(wall, w * 1.03, h * 0.025, d * 1.03, x, y + h, z - d / 2);
  if (open || !door) return;
  const [dw, dh] = [Math.min(2.6, span * 0.5), Math.min(4.2, tip * 0.45)];
  m.box('wood', dw, dh, 0.2, x, y, front + 0.1);
  // Lattice window over the door.
  m.panel('lattice', arch(span * 0.6, tip * 0.34), 0.08, x, y + dh + tip * 0.05, front + 0.05);
}

/** A wall of arched niches facing +z from x0 to x1; dark or latticed inside. */
export function arcade(m: Model, x0: number, x1: number, y: number, h: number, z: number, bay: number, { wall = 'brick' as Look, back = 'dark' as Look, deep = 0.9, share = 0.68, round = false } = {}) {
  const n = Math.max(1, Math.round((x1 - x0) / bay));
  const step = (x1 - x0) / n;
  const holes = Array.from({ length: n }, (_, i) => arch(step * share, h * 0.84, undefined, round).map(([a, b]): XZ => [x0 + (i + 0.5) * step + a, b + h * 0.02]));
  m.panel(wall, [[x0, 0], [x1, 0], [x1, h], [x0, h]], deep, 0, y, z - deep, holes);
  // A lattice needs darkness behind it, a blind niche a window of its own under a glazed tympanum.
  m.box(back === 'lattice' ? 'dark' : back, x1 - x0, h, 0.1, (x0 + x1) / 2, y, z - deep);
  if (back === 'lattice') m.box('lattice', x1 - x0, h * 0.86, 0.02, (x0 + x1) / 2, y, z - deep + 0.12);
  if (back !== 'brick' || step < 3 || h < 5) return;
  for (let i = 0; i < n; i++) {
    const [x, w] = [x0 + (i + 0.5) * step, step * share];
    m.panel('tile', arch(w * 0.98, h * 0.84).map(([a, b]): XZ => [a, Math.max(b, h * 0.6)]), 0.08, x, y + h * 0.02, z - deep + 0.05);
    m.panel('dark', arch(w * 0.5, h * 0.42), 0.06, x, y + h * 0.14, z - deep + 0.05);
    m.panel('lattice', arch(w * 0.5, h * 0.42), 0.02, x, y + h * 0.14, z - deep + 0.14);
  }
}

export function minaret(m: Model, x: number, z: number, h: number, r: number, { wall = 'glazed' as Look, cap = 'turquoise' as Look, y = 0 } = {}) {
  const shaft = h * 0.84;
  m.cylinder(wall, r * 0.72, r, shaft, x, y, z, 20);
  for (const t of [0.3, 0.62, 0.92]) m.cylinder('frieze', r * (1 - 0.28 * t) + 0.06, r * (1 - 0.28 * t) + 0.06, 1.2, x, y + shaft * t, z, 20);
  m.turned('brick', [[r * 0.72, 0], [r * 1.05, h * 0.03], [r * 1.05, h * 0.04]], x, y + shaft, z, 20);
  // The lantern with openings.
  const lantern = h * 0.09;
  m.cylinder('dark', r * 0.5, r * 0.5, lantern, x, y + shaft + h * 0.04, z, 12);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    m.cylinder('brick', r * 0.11, r * 0.11, lantern, x + Math.cos(a) * r * 0.68, y + shaft + h * 0.04, z + Math.sin(a) * r * 0.68, 6);
  }
  m.cylinder('brick', r * 0.9, r * 0.9, h * 0.012, x, y + shaft + h * 0.04 + lantern, z, 20);
  dome(m, cap, r * 0.8, x, z, y + shaft + h * 0.052 + lantern, 0.3);
}

// ---------- pieces of the capital ----------

/** A row of columns along x with bases and capitals. */
export function columns(m: Model, look: Look, x0: number, x1: number, z: number, n: number, r: number, h: number, y = 0) {
  for (let i = 0; i < n; i++) {
    const x = n === 1 ? (x0 + x1) / 2 : x0 + ((x1 - x0) * i) / (n - 1);
    m.box(look, r * 2.6, r * 0.6, r * 2.6, x, y, z);
    m.cylinder(look, r * 0.84, r, h - r * 1.3, x, y + r * 0.6, z, 14);
    m.box(look, r * 2.4, r * 0.7, r * 2.4, x, y + h - r * 0.7, z);
  }
}

/** Walls along a closed outline: `face(length)` draws each side looking out of it, at z = 0. */
export function walls(m: Model, ring: XZ[], face: (length: number, side: number) => void, y = 0) {
  const area = ring.reduce((sum, [x, z], i) => sum + x * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * z, 0);
  ring.forEach(([ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length];
    // The outward side is on the left or on the right of the edge, depending on the way round.
    const s = Math.sign(area);
    m.within((ax + bx) / 2, (az + bz) / 2, (Math.atan2(-(bz - az) * s, (bx - ax) * s) * -180) / Math.PI + 180, () => face(Math.hypot(bx - ax, bz - az), i), y);
  });
}

/** Turn that makes the front (+z) look along dx, dz. */
export const facing = (dx: number, dz: number) => (Math.atan2(-dx, dz) * 180) / Math.PI;

/** The same drawing on all four sides of a box; `face(length)` draws one side looking at +z. */
export function around(m: Model, w: number, d: number, face: (length: number, side: number) => void) {
  for (const [i, x, z, turn, length] of [[0, 0, d / 2, 0, w], [1, -w / 2, 0, 90, d], [2, 0, -d / 2, 180, w], [3, w / 2, 0, -90, d]]) m.within(x, z, turn, () => face(length, i));
}

export function steps(m: Model, look: Look, w: number, d: number, n: number, x = 0, z = 0, rise = 0.18, tread = 0.4) {
  for (let i = 0; i < n; i++) m.box(look, w + (n - i) * tread * 2, rise, d + (n - i) * tread * 2, x, i * rise, z);
}
