import * as THREE from 'three';
import { mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { COACH, DOORS, DOORWAY, SEATS, WHEEL } from '../traffic/coach.ts';
import type { Model } from './assets.ts';

// A bus made of nothing but numbers: a skin laid round a plan with round corners, real glass in it, and behind that a cabin, seats and handrails.

/** How the buses of a city are painted. */
export interface Livery {
  /** The frame around the front, the back and the roof, and the strip along the bottom; the panels between them; the line under the roof and the sign on the sides. */
  frame: string;
  panel: string;
  line: string;
  /** Cushions, some of them in the second colour, the floor, and the rails one holds on to. */
  seats: [string, string];
  floor: string;
  rails: string;
  /** What the boards shine in. */
  board: string;
}
/** Where nobody says how they are painted. */
export const PLAIN: Livery = { frame: '#d6d9da', panel: '#22435f', line: '#d6d9da', seats: ['#35618a', '#35618a'], floor: '#4a5257', rails: '#d9b53a', board: '#ffb04a' };
type Point = [x: number, y: number, z: number];
type Skin = 'Body' | 'Gloss' | 'Trim' | 'Glass' | 'Saloon' | 'Board';

const [NOSE, HALF] = [COACH.long / 2, COACH.wide / 2], [BLACK, GREY, PALE, TYRE, RIM] = ['#101214', '#53585c', '#c9ccca', '#17181a', '#b6bbbd'];
/** From where to where up the windows are, the seams between them, and where the frame ends above the wheels and begins below the roof. */
const [SILL, TOP, SEAM, SKIRT, EAVES] = [1.26, 2.66, 0.018, 0.53, 2.94];
/** The windscreen, and the black below and above it. */
const [SCREEN, BUMPER] = [1.09, 0.51];
/** Heights at which the skin has an edge, and how far it leans in there. */
const ROWS: [y: number, inset: number][] = [[0.2, 0.05], [0.32, 0.01], [BUMPER, 0], [SKIRT, 0], [SCREEN, 0], [SILL, 0], [1.62, 0.004], [TOP, 0.02], [2.84, 0.026], [2.9, 0.03], [EAVES, 0.036], [3.03, 0.11], [3.08, 0.22], [COACH.high, 0.42]];
/** Seams of the windows along the sides, and how much of the sides belongs to the frame at each end. */
const SEAMS = [-5.07, -3.62, -1.96, -0.77, 0.66, 1.735, 2.69, 4.36], ENDS = [-5.86, 5.83];
/** The opening round a wheel, and the frame round that. */
const [ARCH, LIP] = [0.57, 0.7];

class Maker {
  private lists = new Map<Skin, { at: number[]; colour: number[]; leaf: number[]; uv: number[] }>();
  /** The leaf of a door that is being made: where it hangs, and which way it swings. */
  leaf: [number, number] = [0, 0];
  private list(skin: Skin) {
    let list = this.lists.get(skin);
    if (!list) this.lists.set(skin, (list = { at: [], colour: [], leaf: [], uv: [] }));
    return list;
  }
  /** Four corners one after another; `out` is where its face looks. */
  quad(skin: Skin, css: string, corners: [Point, Point, Point, Point], out: Point, uv: [number, number, number, number] = [0, 0, 1, 1]) {
    const [a, b, c, d] = corners, [u, v] = [b.map((n, i) => n - a[i]), d.map((n, i) => n - a[i])], w = c.map((n, i) => n - a[i]);
    const cross = (p: number[], q: number[]) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], [n1, n2] = [cross(u, w), cross(w, v)];
    const faces = n1.reduce((sum, n, i) => sum + (n + n2[i]) * out[i], 0) >= 0, [u0, v0, u1, v1] = uv, map = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    const order = faces ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2], list = this.list(skin), { r, g, b: blue } = new THREE.Color(css);
    for (const k of order) {
      list.at.push(...corners[k]);
      list.colour.push(r, g, blue);
      list.leaf.push(...this.leaf);
      list.uv.push(...map[k]);
    }
  }
  add(skin: Skin, css: string, shape: THREE.BufferGeometry) {
    const p = (shape.index ? shape.toNonIndexed() : shape).getAttribute('position'), list = this.list(skin), { r, g, b } = new THREE.Color(css);
    for (let i = 0; i < p.count; i++) {
      list.at.push(p.getX(i), p.getY(i), p.getZ(i));
      list.colour.push(r, g, b);
      list.leaf.push(...this.leaf);
      list.uv.push(0, 0);
    }
  }
  /** Between two corners. */
  box(skin: Skin, css: string, [x0, y0, z0]: Point, [x1, y1, z1]: Point) {
    this.add(skin, css, new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
  }
  rod(skin: Skin, css: string, from: Point, to: Point, thick = 0.017) {
    const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)], way = b.clone().sub(a);
    this.add(skin, css, new THREE.CylinderGeometry(thick, thick, way.length(), 6, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize())).translate(...a.add(b).multiplyScalar(0.5).toArray()));
  }
  parts() {
    return [...this.lists].map(([skin, { at, colour, leaf, uv }]) => {
      let geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
      if (leaf.some(Boolean)) geometry.setAttribute('leaf', new THREE.Float32BufferAttribute(leaf, 2));
      if (skin === 'Board') geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geometry = ['Body', 'Gloss', 'Glass'].includes(skin) ? toCreasedNormals(mergeVertices(geometry, 1e-4), 0.7) : geometry;
      if (!geometry.getAttribute('normal')) geometry.computeVertexNormals();
      return { skin, geometry };
    });
  }
}

/** The plan of the right half, from the middle of the front to the middle of the back: x, z. */
function plan() {
  const list: [number, number][] = [], [flat, rx, rz] = [1.02, 0.2, HALF - 1.02];
  for (const z of [0, 0.35, 0.7]) list.push([NOSE - 0.05 * (z / flat) ** 2, z]);
  for (let i = 0; i <= 6; i++) list.push([NOSE - 0.05 - rx + rx * Math.cos((i / 12) * Math.PI), flat + rz * Math.sin((i / 12) * Math.PI)]);
  const edges = new Set<number>(ENDS), cut = NOSE - 0.05 - rx - 0.004;
  for (const s of SEAMS) for (const d of [-SEAM / 2, SEAM / 2]) edges.add(s + d);
  for (const d of DOORS) for (const e of [-DOORWAY / 2, DOORWAY / 2]) edges.add(d + e);
  for (const axle of [COACH.front, COACH.rear]) for (let i = -8; i <= 8; i++) edges.add(axle + Math.sin((i / 16) * Math.PI) * (ARCH - 0.004)), edges.add(axle + Math.sign(i) * ARCH);
  const sides = [...edges].filter(x => x < cut).sort((a, b) => b - a);
  for (const [i, x] of sides.entries()) if (!i || sides[i - 1] - x > 0.003) list.push([x, HALF]);
  for (let i = 1; i <= 5; i++) list.push([-NOSE + 0.16 - 0.16 * Math.sin((i / 10) * Math.PI), HALF - 0.2 + 0.2 * Math.cos((i / 10) * Math.PI)]);
  for (const z of [0.7, 0.35, 0]) list.push([-NOSE, z]);
  return list;
}
/** A point of the skin over a place of the plan: the front leans back a little, and both ends are round towards the roof. */
function over([x, z]: [number, number], y: number, inset: number, side: 1 | -1): Point {
  const end = THREE.MathUtils.smoothstep(Math.abs(x), 4.9, 5.9), bow = (r: number) => r - Math.sqrt(Math.max(0, r * r - Math.max(0, y - COACH.high + r) ** 2));
  const back = end * (x > 0 ? 0.05 * Math.max(0, y - SCREEN) + bow(0.42) * 0.8 : bow(0.36) * 0.8);
  return [x * (1 - Math.min(inset, 0.04) / NOSE) - Math.sign(x) * back, y, side * z * (1 - inset / HALF)];
}
const arch = (x: number) => Math.max(0, ...[COACH.front, COACH.rear].map(a => (Math.abs(x - a) < ARCH - 0.002 ? COACH.wheel + Math.sqrt(ARCH * ARCH - (x - a) ** 2) : 0)));

/** How bright the lamps of the saloon are, and a picture with the boards of all routes, one under another. */
export const saloon = { value: 0 }, boards = { value: null as THREE.Texture | null };
const ROWS_OF_BOARDS = { value: 1 };
/** As many dots as such a board has. */
const [DOTS, LINES] = [160, 16];
/** What the boards show: the number of each route and where it goes. */
export function setBoards(routes: { ref: string; to?: string }[]) {
  const canvas = document.createElement('canvas'), pen = canvas.getContext('2d')!;
  [canvas.width, canvas.height] = [DOTS, Math.max(1, routes.length) * LINES];
  Object.assign(pen, { fillStyle: '#fff', textBaseline: 'middle' });
  routes.forEach(({ ref, to = '' }, i) => {
    pen.font = 'bold 16px sans-serif';
    pen.fillText(ref, 2, (i + 0.5) * LINES + 1, 44);
    const from = Math.min(44, pen.measureText(ref).width) + 8;
    pen.font = '12px sans-serif';
    pen.fillText(to, from, (i + 0.5) * LINES + 1, DOTS - from - 2);
  });
  boards.value?.dispose();
  boards.value = Object.assign(new THREE.CanvasTexture(canvas), { magFilter: THREE.NearestFilter, colorSpace: THREE.SRGBColorSpace, anisotropy: 4 });
  ROWS_OF_BOARDS.value = Math.max(1, routes.length);
}
/** Of every copy: how far its doors are open, and the number of its route in that picture. */
const COPY = 'attribute vec2 coach;';
const SWING = `
${COPY}
attribute vec2 leaf;
void swing(inout vec3 v, bool place) {
  if (abs(leaf.y) < 0.5) return;
  float a = coach.x * 1.5 * leaf.y, c = cos(a), s = sin(a);
  vec3 hinge = vec3(leaf.x, 0.0, ${(HALF - 0.03).toFixed(3)});
  if (place) v -= hinge;
  v.xz = vec2(c * v.x - s * v.z, s * v.x + c * v.z);
  if (place) v += hinge;
}`;
/** Doors that swing, and a saloon that is lit at night. */
function swinging(material: THREE.Material, lit: boolean) {
  material.customProgramCacheKey = () => (lit ? 'bus saloon' : 'bus doors');
  material.onBeforeCompile = shader => {
    shader.uniforms.saloon = saloon;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>${SWING}`).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nswing(objectNormal, false);').replace('#include <begin_vertex>', '#include <begin_vertex>\nswing(transformed, true);');
    if (lit) shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float saloon;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * saloon;');
  };
  return material;
}
/** Dots that shine on a black board. */
function shining(material: THREE.Material) {
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { boards, rows: ROWS_OF_BOARDS });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${COPY}\nuniform float rows;\nvarying vec2 vBoard;`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvBoard = vec2(uv.x, 1.0 - (coach.y + 1.0 - uv.y) / rows);');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D boards;\nvarying vec2 vBoard;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 0.02 + texture2D(boards, vBoard).r;');
  };
  return material;
}

/** All of the bus, standing on the ground and looking along +x. */
export function makeBus({ frame, panel, line, seats, floor: ground, rails, board }: Livery): Model {
  const m = new Maker(), edge = plan(), inDoor = (x: number) => DOORS.some(d => Math.abs(x - d) < DOORWAY / 2);
  // ---- the skin
  for (const side of [1, -1] as const) for (let i = 0; i + 1 < edge.length; i++) {
    const [p, q] = [edge[i], edge[i + 1]], x = (p[0] + q[0]) / 2, z = (p[1] + q[1]) / 2, along = p[1] === HALF && q[1] === HALF;
    const out: Point = along ? [0, 0.05, side] : [Math.sign(x), 0.02, side * Math.max(0, z - 0.95) * 4], end = !along && z < 1.03, [front, back] = [end && x > 0, end && x < 0];
    const middle = along && x > ENDS[0] && x < ENDS[1], seam = SEAMS.some(s => Math.abs(x - s) < SEAM / 2 + 0.002);
    for (let j = 0; j + 1 < ROWS.length; j++) {
      const [[y0, in0], [y1, in1]] = [ROWS[j], ROWS[j + 1]], y = (y0 + y1) / 2;
      if (side > 0 && along && inDoor(x) && y < TOP) continue;
      const low = [p, q].map(e => (along ? Math.max(y0, Math.min(y1, arch(e[0]))) : y0));
      if (low[0] >= y1 && low[1] >= y1) continue;
      const corners: [Point, Point, Point, Point] = [over(q, low[1], in0, side), over(p, low[0], in0, side), over(p, y1, in1, side), over(q, y1, in1, side)];
      const glass = middle ? y > SILL && y < TOP && !seam : front ? y > SCREEN && y < TOP : back && y > 1.62 && y < TOP;
      const dark = middle ? y > SKIRT && y < EAVES : (front && y > BUMPER && y < EAVES) || (back && y > SKIRT && y < 2.84);
      if (glass) m.quad('Glass', '#ffffff', corners, out);
      else if (dark) m.quad('Gloss', middle && y > 2.84 && y < 2.9 ? line : panel, corners, out);
      else if (!along && x < -5.9 && z > 1.05 && z < 1.25 && y > SKIRT && y < SILL) m.quad('Gloss', '#5c1013', corners, out);
      else m.quad('Body', frame, corners, out);
    }
    // The roof, from side to side, a little higher in the middle.
    if (side > 0) {
      const [y, inset] = ROWS.at(-1)!, [a, b, c, d] = [over(p, y, inset, 1), over(q, y, inset, 1), over(q, y, inset, -1), over(p, y, inset, -1)], top = ([tx, ty]: Point): Point => [tx, ty + 0.035, 0];
      m.quad('Body', frame, [a, b, top(b), top(a)], [0, 1, 0.1]);
      m.quad('Body', frame, [d, c, top(c), top(d)], [0, 1, -0.1]);
    }
  }
  m.box('Trim', BLACK, [-5.9, 0.2, -1.16], [5.75, 0.27, 1.16]);
  // ---- wheels, the dark over them, and the frame that runs round
  for (const [axle, inner] of [[COACH.front, 0.94], [COACH.rear, 0.62]]) for (const side of [1, -1] as const) {
    for (let i = 0; i < 14; i++) {
      const [a, b] = [(i / 14) * Math.PI, ((i + 1) / 14) * Math.PI], at = (r: number, z: number, u: number): Point => [axle + r * Math.cos(u), Math.max(0.33, COACH.wheel + r * Math.sin(u)), side * z];
      m.quad('Trim', '#08090a', [at(ARCH, HALF - 0.01, a), at(ARCH, HALF - 0.01, b), at(ARCH, 0.6, b), at(ARCH, 0.6, a)], [-Math.cos((a + b) / 2), -Math.sin((a + b) / 2), 0]);
      m.add('Trim', '#08090a', new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([[axle, COACH.wheel, side * 0.6], ...(side > 0 ? [at(ARCH, 0.6, a), at(ARCH, 0.6, b)] : [at(ARCH, 0.6, b), at(ARCH, 0.6, a)])].flat(), 3)));
      m.quad('Body', frame, [at(ARCH, HALF + 0.005, a), at(LIP, HALF + 0.004, a), at(LIP, HALF + 0.004, b), at(ARCH, HALF + 0.005, b)], [0, 0, side]);
    }
    const tube = (r: number, z0: number, z1: number, css: string, sides = 28) => m.add('Trim', css, new THREE.CylinderGeometry(r, r, z1 - z0, sides).rotateX(Math.PI / 2).translate(axle, COACH.wheel, side * (z0 + z1) / 2));
    tube(COACH.wheel, inner, 1.2, TYRE);
    tube(0.3, 1.19, 1.212, RIM, 22);
    tube(0.235, 1.2, 1.218, '#8b9093', 20);
    tube(0.13, 1.2, axle > 0 ? 1.255 : 1.235, '#9ba0a3', 14);
    for (let k = 0; k < 10; k++) m.add('Trim', '#d4d7d8', new THREE.CylinderGeometry(0.02, 0.024, 0.04, 6).rotateX(Math.PI / 2).translate(axle + 0.19 * Math.cos(k * 0.628), COACH.wheel + 0.19 * Math.sin(k * 0.628), side * 1.228));
  }
  // ---- doors: two leaves that swing in
  for (const d of DOORS) for (const way of [-1, 1] as const) {
    const [x0, x1] = [d + way * 0.006, d + (way * DOORWAY) / 2].sort((a, b) => a - b), z = HALF - 0.02, [low, high] = [0.27, TOP - 0.34], rim = 0.055;
    m.leaf = [d + (way * DOORWAY) / 2, way];
    const flat = (skin: Skin, css: string, a: number, b: number, c: number, e: number) => {
      for (const [out, at] of skin === 'Glass' ? [[1, z]] : [[1, z], [-1, z - 0.032]]) m.quad(skin, css, [[a, c, at], [b, c, at], [b, e, at], [a, e, at]], [0, 0, out]);
    };
    flat('Gloss', BLACK, x0, x0 + rim, low, high);
    flat('Gloss', BLACK, x1 - rim, x1, low, high);
    flat('Gloss', BLACK, x0 + rim, x1 - rim, low, low + 0.2);
    flat('Gloss', BLACK, x0 + rim, x1 - rim, high - rim, high);
    flat('Glass', '#ffffff', x0 + rim, x1 - rim, low + 0.2, high - rim);
    m.rod('Saloon', '#b9bdbf', [x0 + 0.1, 0.8, z - 0.09], [x1 - 0.1, 1.25, z - 0.09]);
    m.leaf = [0, 0];
    // The drive of the door above it.
    if (way > 0) m.quad('Gloss', panel, [[d - DOORWAY / 2, high + 0.01, z - 0.004], [d + DOORWAY / 2, high + 0.01, z - 0.004], [d + DOORWAY / 2, TOP, z], [d - DOORWAY / 2, TOP, z]], [0, 0, 1]);
  }
  // ---- the sign on the sides: a line that breaks upwards, and strips that run out behind it
  for (const side of [1, -1]) {
    const z = side * (HALF + 0.003), stroke = (x0: number, y0: number, x1: number, y1: number, h = 0.05, lean = 0) => m.quad('Gloss', line, [[x0, y0 - h / 2, z], [x1, y1 - h / 2, z], [x1 + lean, y1 + h / 2, z], [x0 + lean, y0 + h / 2, z]], [0, 0, side]);
    stroke(4.38, 0.69, 4.12, 0.69);
    stroke(2.64, 0.69, 1.05, 0.69);
    m.quad('Gloss', line, [[1.05, 0.665, z], [1.11, 0.715, z], [1.37, 1.14, z], [1.28, 1.14, z]], [0, 0, side]);
    stroke(1.37, 1.165, 0.68, 1.165);
    stroke(-0.79, 1.165, -3.58, 1.165, 0.06);
    for (let i = 0; i < 4; i++) stroke(-1.72 - i * 0.05, 1.11 - i * 0.045, -3.58, 1.11 - i * 0.045, 0.022, 0.02);
  }
  // ---- what is on the outside
  for (const side of [1, -1] as const) {
    // Mirrors in the colour of the frame hang before the corners.
    m.rod('Trim', BLACK, [5.9, 2.6, side * 1.08], [6.24, 2.5, side * 1.3], 0.024);
    m.add('Body', frame, new THREE.CapsuleGeometry(0.1, 0.42, 4, 10).scale(0.75, 1, 1.15).translate(6.26, 2.18, side * 1.33));
    m.quad('Gloss', '#20262b', [[6.18, 1.95, side * 1.22], [6.18, 1.95, side * 1.43], [6.18, 2.42, side * 1.43], [6.18, 2.42, side * 1.22]], [-1, 0, 0]);
    // Four lights in a dark glass, and a bright line that runs from them to the middle.
    const nose = (z: number, y: number, off: number): Point => [over([NOSE - 0.05 * (z / 1.02) ** 2, z], y, 0, side)[0] + off, y, side * z], lens = (css: string, z0: number, z1: number, y0: number, y1: number, off: number, cut = 0) => m.quad('Gloss', css, [nose(z0 + cut, y0, off), nose(z1, y0, off), nose(z1, y1, off), nose(z0, y1, off)], [1, 0, 0]);
    lens('#8f979c', 0.55, 1.03, 0.54, 0.81, 0.003, 0.1);
    lens('#15181b', 0.58, 1.01, 0.56, 0.79, 0.005, 0.09);
    for (const [a, b] of [[0.68, 0.82], [0.85, 0.99]]) for (const y of [0.58, 0.69]) lens('#e6ecef', a, b, y, y + 0.075, 0.008);
    m.rod('Trim', '#d9dcdd', [6.05, 0.8, side * 0.62], [6.085, 0.64, side * 0.42], 0.009);
    m.rod('Trim', '#d9dcdd', [6.085, 0.64, side * 0.42], [6.09, 0.62, 0], 0.009);
    m.add('Trim', '#8d1a1c', new THREE.CylinderGeometry(0.045, 0.045, 0.02, 12).rotateZ(Math.PI / 2).translate(-6.085, 0.38, side * 1.0));
    m.rod('Trim', '#0b0c0d', [6.1, SCREEN + 0.03, side * 0.95], [6.085, SCREEN + 0.13, side * 0.1], 0.014);
  }
  for (const [x, out] of [[NOSE + 0.004, 1], [-NOSE - 0.012, -1]]) {
    m.quad('Trim', '#e9ebe9', [[x, 0.36, -0.26], [x, 0.36, 0.26], [x, 0.47, 0.26], [x, 0.47, -0.26]], [out, 0, 0]);
    // An electric one is known by the green end of its plate.
    m.quad('Trim', '#7ac143', [[x + out * 0.002, 0.365, -out * 0.26], [x + out * 0.002, 0.365, -out * 0.17], [x + out * 0.002, 0.465, -out * 0.17], [x + out * 0.002, 0.465, -out * 0.26]], [out, 0, 0]);
  }
  m.rod('Trim', '#9aa0a3', [-NOSE - 0.006, 1.0, -1.0], [-NOSE - 0.006, 1.0, 1.0], 0.007);
  const cowl = (x0: number, x1: number, half: number, h: number) => {
    const [y0, slope] = [COACH.high, 0.3], top = (x: number, z: number): Point => [x, y0 + h, z], foot = (x: number, z: number): Point => [x, y0, z];
    m.quad('Body', frame, [top(x0 + slope, half - 0.16), top(x1 - slope, half - 0.16), top(x1 - slope, -half + 0.16), top(x0 + slope, -half + 0.16)], [0, 1, 0]);
    for (const s of [1, -1]) m.quad('Body', frame, [foot(x0, s * half), foot(x1, s * half), top(x1 - slope, s * (half - 0.16)), top(x0 + slope, s * (half - 0.16))], [0, 0.3, s]);
    for (const [x, t, o] of [[x0, x0 + slope, -1], [x1, x1 - slope, 1]]) m.quad('Body', frame, [foot(x, half), foot(x, -half), top(t, -half + 0.16), top(t, half - 0.16)], [o, 0.3, 0]);
  };
  cowl(2.1, 4.05, 0.95, 0.16);
  cowl(-3.85, -1.4, 0.95, 0.19);
  // ---- boards: at the top of the windscreen, in the window behind the first door, and in the back
  const glow = (corners: [Point, Point, Point, Point], out: Point) => m.quad('Board', '#ffffff', corners, out);
  const [face, tail] = [over(edge[2], 2.5, 0.02, 1)[0] - 0.06, -NOSE + 0.07];
  m.box('Trim', '#0a0b0c', [face - 0.05, 2.33, -0.84], [face - 0.008, 2.65, 0.84]);
  glow([[face, 2.37, 0.77], [face, 2.37, -0.77], [face, 2.61, -0.77], [face, 2.61, 0.77]], [1, 0, 0]);
  m.box('Trim', '#0a0b0c', [2.84, 1.27, HALF - 0.1], [4.1, 1.53, HALF - 0.06]);
  glow([[2.9, 1.31, HALF - 0.05], [4.04, 1.31, HALF - 0.05], [4.04, 1.49, HALF - 0.05], [2.9, 1.49, HALF - 0.05]], [0, 0, 1]);
  m.box('Trim', '#0a0b0c', [tail + 0.01, 2.24, -0.56], [tail + 0.05, 2.53, 0.56]);
  glow([[tail, 2.28, -0.5], [tail, 2.28, 0.5], [tail, 2.49, 0.5], [tail, 2.49, -0.5]], [-1, 0, 0]);
  // ---- the saloon
  const inside = (css: string, corners: [Point, Point, Point, Point], out: Point) => m.quad('Saloon', css, corners, out), { floor, step } = COACH, wall = HALF - 0.06;
  inside(ground, [[-4.95, floor, wall], [5.6, floor, wall], [5.6, floor, -wall], [-4.95, floor, -wall]], [0, 1, 0]);
  for (const [side, from] of [[1, -3.5], [-1, -4.95]]) {
    inside(ground, [[from, step, side * 0.34], [-1.05, step, side * 0.34], [-1.05, step, side * wall], [from, step, side * wall]], [0, 1, 0]);
    inside(rails, [[from, floor, side * 0.34], [-1.05, floor, side * 0.34], [-1.05, step, side * 0.34], [from, step, side * 0.34]], [0, 0, -side]);
    inside(ground, [[-1.05, floor, side * 0.34], [-1.05, floor, side * wall], [-1.05, step, side * wall], [-1.05, step, side * 0.34]], [1, 0, 0]);
  }
  inside(ground, [[-5.95, step + 0.12, wall], [-4.95, step + 0.12, wall], [-4.95, step + 0.12, -wall], [-5.95, step + 0.12, -wall]], [0, 1, 0]);
  inside(rails, [[-4.95, floor, wall], [-4.95, step + 0.12, wall], [-4.95, step + 0.12, -wall], [-4.95, floor, -wall]], [1, 0, 0]);
  inside('#e9ebe9', [[-5.9, 2.74, 1], [5.5, 2.74, 1], [5.5, 2.74, -1], [-5.9, 2.74, -1]], [0, -1, 0]);
  for (const side of [1, -1]) {
    inside('#dfe2e0', [[-5.9, 2.5, side * wall], [5.5, 2.5, side * wall], [5.5, 2.74, side], [-5.9, 2.74, side]], [0, -0.3, -side]);
    const stretches = side > 0 ? [[-5.9, DOORS[2] - DOORWAY / 2], [DOORS[2] + DOORWAY / 2, DOORS[1] - DOORWAY / 2], [DOORS[1] + DOORWAY / 2, DOORS[0] - DOORWAY / 2]] : [[-5.9, 5.6]];
    for (const [a, b] of stretches) inside(PALE, [[a, floor, side * wall], [b, floor, side * wall], [b, SILL, side * wall], [a, SILL, side * wall]], [0, 0, -side]);
    const [x0, x1, y1, z0] = [COACH.front - 0.63, COACH.front + 0.63, 1.1, side * 0.57];
    inside(PALE, [[x0, y1, z0], [x1, y1, z0], [x1, y1, side * wall], [x0, y1, side * wall]], [0, 1, 0]);
    inside(PALE, [[x0, floor, z0], [x1, floor, z0], [x1, y1, z0], [x0, y1, z0]], [0, 0, -side]);
    for (const [x, o] of [[x0, -1], [x1, 1]]) inside(PALE, [[x, floor, z0], [x, floor, side * wall], [x, y1, side * wall], [x, y1, z0]], [o, 0, 0]);
    m.rod('Saloon', '#b9bdbf', [-4.9, 1.95, side * 0.36], [4, 1.95, side * 0.36]);
    // Loops to hold on to, and strips of light along the ceiling.
    for (let x = -1.2; x < 2.6; x += 0.38) m.box('Saloon', '#e8eaea', [x, 1.78, side * 0.35], [x + 0.1, 1.93, side * 0.37]);
    inside('#ffffff', [[-5.6, 2.732, side * 0.5], [5.1, 2.732, side * 0.5], [5.1, 2.732, side * 0.68], [-5.6, 2.732, side * 0.68]], [0, -1, 0]);
  }
  inside(PALE, [[-5.95, step, wall], [-5.95, step, -wall], [-5.95, 1.62, -wall], [-5.95, 1.62, wall]], [1, 0, 0]);
  for (const [x, z] of [...DOORS.flatMap(d => [-1, 1].map(way => [d + way * (DOORWAY / 2 + 0.06), 0.7])).slice(1), [-1.1, -0.34], [1.1, -0.34], [1.9, 0.36], [-2.65, -0.34], [-2.65, 0.34], [4.05, -0.3]]) m.rod('Saloon', '#b9bdbf', [x, floor, z], [x, 2.72, z]);
  SEATS.forEach(([x, y, z], i) => {
    const css = seats[i % 5 === 1 ? 1 : 0];
    m.box('Saloon', css, [x - 0.2, y - 0.1, z - 0.205], [x + 0.24, y - 0.03, z + 0.205]);
    m.add('Saloon', css, new THREE.BoxGeometry(0.06, 0.64, 0.41).rotateZ(0.16).translate(x - 0.27, y + 0.25, z));
    m.add('Saloon', GREY, new THREE.BoxGeometry(0.014, 0.62, 0.39).rotateZ(0.16).translate(x - 0.308, y + 0.245, z));
    m.box('Saloon', GREY, [x - 0.1, x < -1 ? step : floor, z - 0.05], [x + 0.02, y - 0.1, z + 0.05]);
  });
  // The place of the driver: a desk with a screen, a seat on a step, and a wall behind it.
  const [helm, rim, aside] = WHEEL;
  m.box('Saloon', '#23262a', [helm + 0.24, floor, -wall + 0.02], [5.86, SCREEN - 0.02, 0.1]);
  m.box('Saloon', '#16181b', [helm + 0.18, 1.08, -aside - 0.36], [helm + 0.46, 1.3, -aside + 0.36]);
  m.quad('Saloon', '#3c6f96', [[helm + 0.175, 1.13, -aside - 0.18], [helm + 0.175, 1.13, -aside + 0.18], [helm + 0.175, 1.26, -aside + 0.18], [helm + 0.175, 1.26, -aside - 0.18]], [-1, 0, 0]);
  m.rod('Saloon', '#16181b', [helm + 0.2, 0.75, -aside], [helm + 0.02, rim - 0.03, -aside], 0.045);
  m.box('Saloon', '#2b2f33', [helm - 0.56, 0.9, -aside - 0.25], [helm - 0.06, rim - 0.5, -aside + 0.25]);
  m.add('Saloon', '#33383d', new THREE.BoxGeometry(0.12, 0.84, 0.48).rotateZ(0.14).translate(helm - 0.68, rim - 0.04, -aside));
  m.box('Saloon', GREY, [helm - 0.85, floor, -wall + 0.02], [helm + 0.24, 0.6, -0.2]);
  m.box('Saloon', GREY, [4.06, floor, -wall], [4.1, 1.4, -0.26]);
  // Where one pays: a black box with a blue sign on a rail.
  m.box('Saloon', '#15171a', [4.28, 1.22, 0.6], [4.36, 1.46, 0.74]);
  m.box('Saloon', '#2d7fc4', [4.362, 1.36, 0.61], [4.368, 1.45, 0.73]);

  const looks: Record<Skin, () => THREE.Material> = {
    Body: () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.35 }),
    Gloss: () => swinging(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.16, /* Streets are mirrored in it, not only the sky. */ envMapIntensity: 0.45 }), false),
    Trim: () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }),
    Glass: () => swinging(new THREE.MeshStandardMaterial({ color: '#0b0f12', roughness: 0.05, envMapIntensity: 0.6, transparent: true, opacity: 0.74, depthWrite: false }), false),
    Saloon: () => swinging(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, /* Little light comes in by day. */ color: '#a8a8a8' }), true),
    Board: () => shining(new THREE.MeshBasicMaterial({ color: board, toneMapped: false })),
  };
  return m.parts().map(({ skin, geometry }) => ({ geometry, material: Object.assign(looks[skin](), { name: skin }) }));
}
