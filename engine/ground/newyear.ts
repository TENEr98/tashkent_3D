import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { city } from '../city.ts';
import { counted, firstView } from '../models/assets.ts';
import { Salute } from './fireworks.ts';
import { type Region, regionOf } from './regions.ts';
import { type Cell, cellOrigin, type CityIndex } from '../types.ts';
import { stationary } from './stationary.ts';

// New Year in the city: the main tree and strings of light over the avenues. The midnight fireworks are in fireworks.ts.

/** Decorations stand from 20 December to 14 January. Dates are YYYY-MM-DD. */
export const decorated = (date: string) => date.slice(5) >= '12-20' || date.slice(5) <= '01-14';
/** Fireworks from 00:00 to 00:15 of 1 January. */
export const saluting = (date: string, hour: number) => date.slice(5) === '01-01' && hour >= 0 && hour < 0.25;

/** Radius of the fence round the tree, metres. */
export const FENCE = 11;

/** Repeatable noise, so the tree is the same on every visit. */
const noise = (i: number) => {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

function painted(geometry: THREE.BufferGeometry, css: string) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  g.deleteAttribute('uv');
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  const c = new THREE.Color(css);
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count * 3).map((_, i) => [c.r, c.g, c.b][i % 3]), 3));
  return g;
}

/** A drooping fir bough with a ragged edge and a turned-up tip, pointing to +x from the trunk. */
function bough(length: number, seed: number) {
  const steps = 8;
  const position: number[] = [];
  const color: number[] = [];
  const [dark, light] = [new THREE.Color('#123a26'), new THREE.Color(['#2f7a45', '#286b41', '#3a8450'][Math.floor(noise(seed) * 3)])];
  const row = (i: number) => {
    const t = i / steps;
    const x = length * t;
    const y = length * (-0.42 * t + 0.3 * t ** 3);
    const half = i === steps ? 0 : (0.16 * length + 0.25) * (1 - 0.7 * t) * (i % 2 ? 1.45 : 0.6);
    return { c: dark.clone().lerp(light, t), p: [[x, y - 0.18, -half], [x, y + 0.22 * (1 - t), 0], [x, y - 0.18, half]] };
  };
  for (let i = 0; i < steps; i++) {
    const [a, b] = [row(i), row(i + 1)];
    for (const [j, k] of [[0, 1], [1, 2]]) {
      for (const [r, s] of [[a, j], [a, k], [b, j], [a, k], [b, k], [b, j]] as const) {
        position.push(...r.p[s]);
        color.push(r.c.r, r.c.g, r.c.b);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.computeVertexNormals();
  return g;
}

const [FOOT, TOP, TIERS] = [2.6, 27.6, 15];
/** How far the branches reach at a height. */
const reach = (y: number) => 8.4 * (1 - (y - FOOT) / (TOP - FOOT)) + 0.6;

/** The tree (green), its baubles, the star and the fence, around the origin. */
export function elka() {
  const green: THREE.BufferGeometry[] = [];
  const balls: THREE.BufferGeometry[] = [];
  const ball = new THREE.IcosahedronGeometry(1, 1);
  let seed = 0;
  for (let tier = 0; tier < TIERS; tier++) {
    const y = FOOT + 0.8 + ((TOP - FOOT - 2) * tier) / TIERS;
    const length = reach(y);
    const n = Math.round(9 + length * 1.7);
    for (const [layer, lift, size] of [[0, 0, 1], [0.5, 0.75, 0.68]]) {
      for (let i = 0; i < n; i++) {
        const a = ((i + layer + tier * 0.37) / n) * Math.PI * 2 + (noise(++seed) - 0.5) * 0.15;
        const l = length * size * (0.9 + noise(++seed) * 0.2);
        green.push(bough(l, seed).rotateY(-a).translate(0, y + lift, 0));
        if (!layer && (i + tier) % 2 === 0) {
          const r = 0.26 + 0.2 * (1 - tier / TIERS);
          const css = ['#c8202c', '#e8b13a', '#d9dde4', '#2a62c9', '#c8202c', '#e8b13a'][Math.floor(noise(++seed) * 6)];
          balls.push(painted(ball.clone().scale(r, r, r).translate(Math.cos(a) * l * 0.93, y - l * 0.16 - r - 0.1, Math.sin(a) * l * 0.93), css));
        }
      }
    }
    // A dark heart, so the sky does not show through the middle.
    green.push(painted(new THREE.ConeGeometry(length * 0.5, 3.2, 10, 1, true).translate(0, y + 0.9, 0), '#0f2e1f'));
  }
  green.push(painted(new THREE.ConeGeometry(0.55, 1.8, 7).translate(0, TOP - 0.5, 0), '#2f7a45'));
  green.push(painted(new THREE.CylinderGeometry(0.45, 0.8, TOP - 2, 8).translate(0, (TOP - 2) / 2, 0), '#4a3424'));

  const shape = new THREE.Shape(Array.from({ length: 10 }, (_, i) => {
    const [a, r] = [(i / 10) * Math.PI * 2 + Math.PI / 2, i % 2 ? 0.65 : 1.6];
    return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r);
  }));
  const star = new THREE.ExtrudeGeometry(shape, { depth: 0.3, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.2 }).translate(0, TOP + 2.2, -0.15);
  // Two crossed stars read as a star from every side.
  const stars = mergeGeometries([star, star.clone().rotateY(Math.PI / 2)]);

  const fence = [painted(new THREE.CylinderGeometry(3.6, 3.9, 0.7, 8).translate(0, 0.35, 0), '#9c2a2a')];
  for (const y of [0.45, 1]) fence.push(painted(new THREE.TorusGeometry(FENCE, 0.06, 4, 72).rotateX(Math.PI / 2).translate(0, y, 0), '#e6c15c'));
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const [x, z] = [Math.cos(a) * FENCE, Math.sin(a) * FENCE];
    fence.push(painted(new THREE.CylinderGeometry(0.06, 0.08, 1.15, 5).translate(x, 0.575, z), '#f2efe6'));
    fence.push(painted(new THREE.ConeGeometry(0.13, 0.26, 5).translate(x, 1.27, z), '#e6c15c'));
  }

  // The garland winds down from the star.
  const lights: number[] = [];
  for (let y = TOP - 1.2, a = 0; y > FOOT;) {
    const r = reach(y) * 0.97 + 0.25;
    lights.push(Math.cos(a) * r, y - r * 0.08, Math.sin(a) * r);
    const step = 0.65 / r;
    a += step;
    y -= (step / (Math.PI * 2)) * 2;
  }
  return { green: mergeGeometries([...green, ...fence]), balls: mergeGeometries(balls), star: stars, lights };
}

type Cells = [string, Pick<Cell, 'lamps' | 'roads'>][];

/**
 * Bulbs of the strings that hang from lamp to lamp along the main streets within 800 m of the square: x, y, z in metres.
 * Lamps come from the detailed cells, main streets from the overview, as for the lamps themselves.
 */
export function strings(cells: Cells, overview: Record<string, Pick<Cell, 'roads'>>) {
  const main = Object.entries(overview).flatMap(([key, cell]) => {
    const [ox, oz] = cellOrigin(key);
    if (Math.abs(ox + 500) > 2000 || Math.abs(oz + 500) > 2000) return [];
    return (cell.roads ?? []).filter(r => r.c < 2).map(r => ({ reach: r.w / 20 + 6, p: r.p.map((v, i) => v / 10 + (i % 2 ? oz : ox)) }));
  });
  const lamps: [number, number, number][] = [];
  for (const [key, cell] of cells) {
    const [ox, oz] = cellOrigin(key);
    for (let i = 0; i < cell.lamps.length; i += 3) {
      const [px, pz] = [ox + cell.lamps[i] / 10, oz + cell.lamps[i + 1] / 10];
      if (Math.hypot(px, pz) > 800) continue;
      const near = main.some(({ p, reach }) => {
        for (let j = 2; j < p.length; j += 2) {
          if (px < Math.min(p[j], p[j - 2]) - reach || px > Math.max(p[j], p[j - 2]) + reach || pz < Math.min(p[j + 1], p[j - 1]) - reach || pz > Math.max(p[j + 1], p[j - 1]) + reach) continue;
          const [dx, dz] = [p[j] - p[j - 2], p[j + 1] - p[j - 1]];
          const t = THREE.MathUtils.clamp(((px - p[j - 2]) * dx + (pz - p[j - 1]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
          if (Math.hypot(px - p[j - 2] - dx * t, pz - p[j - 1] - dz * t) < reach) return true;
        }
        return false;
      });
      if (near) lamps.push([px, pz, (cell.lamps[i + 2] * Math.PI) / 180]);
    }
  }
  const bulbs: number[] = [];
  for (const [x, z, a] of lamps) {
    // The next lamp ahead on the same side of the road: it faces the same way.
    let next: [number, number] | null = null;
    let best = 45;
    for (const [u, v, b] of lamps) {
      if (Math.abs(u - x) > 45 || Math.abs(v - z) > 45) continue;
      const d = Math.hypot(u - x, v - z);
      const along = (u - x) * -Math.sin(a) + (v - z) * Math.cos(a);
      if (d > 6 && d < best && along > d * 0.85 && Math.cos(a - b) > 0.9) [next, best] = [[u, v], d];
    }
    if (!next) continue;
    const count = Math.round(best / 0.9);
    for (let i = 1; i < count; i++) {
      const t = i / count;
      bulbs.push(x + (next[0] - x) * t, 6.8 - 4 * t * (1 - t) * 1.1, z + (next[1] - z) * t);
    }
  }
  return bulbs;
}

/** Small lamps that breathe slower than once a second, each in its own time. */
function bulbs(at: number[], size: number, colours: string[], uniforms: Record<string, THREE.IUniform>) {
  const material = new THREE.MeshBasicMaterial();
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = `uniform float time, calm, shine;\n${shader.vertexShader}`.replace(
      '#include <color_vertex>',
      `#include <color_vertex>
      vColor.rgb *= shine * (0.85 + 0.35 * (1.0 - calm) * sin(time * 2.4 + float(gl_InstanceID) * 2.4));`,
    );
  };
  const mesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(size), material, at.length / 3);
  const [m, c] = [new THREE.Matrix4(), new THREE.Color()];
  for (let i = 0; i < at.length / 3; i++) {
    mesh.setMatrixAt(i, m.makeTranslation(at[i * 3], at[i * 3 + 1], at[i * 3 + 2]));
    mesh.setColorAt(i, c.set(colours[i % colours.length]));
  }
  mesh.computeBoundingSphere();
  return mesh;
}

export class NewYear {
  group = stationary(new THREE.Group());
  /** How rich the fireworks are: 0 a shell now and then, 0.5 the usual show, 1 a finale that fills the sky. May be turned on any frame. */
  power = 0.5;
  private built: { uniforms: Record<string, THREE.IUniform>; green: THREE.MeshStandardMaterial; glow: THREE.IUniform; salute: Salute } | null = null;
  private still = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  private night = 0;
  private drawn = 0;
  private fresh = false;
  private hung = false;

  private light: boolean;

  /** `light`: a phone, which gets fewer sparks. */
  constructor(light = false) {
    this.light = light;
    this.group.visible = false;
  }

  setMoment(date: string, hour: number, night: number) {
    this.group.visible = !!city.newYear && decorated(date);
    this.fresh = true;
    if (!this.group.visible) {
      // Or the light of the last burst would stay on the city.
      if (this.built) this.built.salute.on = false;
      return;
    }
    this.night = night;
    const built = (this.built ??= this.build());
    built.uniforms.shine.value = 0.6 + night * 0.9;
    built.green.emissiveIntensity = night * 0.5;
    built.glow.value = night * 0.35;
    built.salute.on = saluting(date, hour);
  }

  /** True when the picture has to be drawn again. */
  update(now: number, view: { x: number; z: number; distance: number }) {
    const fresh = this.fresh;
    this.fresh = false;
    if (!this.built || !this.group.visible) return fresh;
    // The strings are seen from the squares around, and wait until these stand.
    if (!this.hung && view.distance < 3000 && Math.hypot(view.x, view.z) < 2500) {
      this.hung = true;
      void firstView.then(() => this.hang(this.built!.uniforms));
    }
    const calm = this.still?.matches ? 1 : 0;
    const { uniforms, salute } = this.built;
    const time = (now / 1000) % 3600;
    uniforms.calm.value = calm;
    uniforms.time.value = time;
    if (salute.on) {
      // For those who asked for less motion the show is slow and sparse.
      salute.update(calm ? time * 0.45 : time, calm ? Math.min(this.power, 0.3) : this.power, !!calm, view);
      return true;
    }
    // Twinkling alone is not worth sixty frames a second, nor any from far away.
    if (calm || this.night < 0.2 || view.distance > 2000 || Math.hypot(view.x, view.z) > 2500 || now - this.drawn < 80) return fresh;
    this.drawn = now;
    return true;
  }

  private build() {
    const { tree: place, rockets } = city.newYear!;
    const uniforms = { time: { value: 0 }, calm: { value: 0 }, shine: { value: 1 } };
    const parts = elka();
    const green = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide, emissive: '#0c2a1a' });
    const shiny = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.45 });
    const glow = { value: 0 };
    shiny.onBeforeCompile = shader => {
      shader.uniforms.glow = glow;
      shader.fragmentShader = `uniform float glow;\n${shader.fragmentShader}`.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * glow;');
    };
    const tree = new THREE.Group();
    tree.position.set(place.x, 0, place.z);
    tree.add(
      new THREE.Mesh(parts.green, green),
      new THREE.Mesh(parts.balls, shiny),
      new THREE.Mesh(parts.star, new THREE.MeshBasicMaterial({ color: '#ffd45a' })),
      bulbs(parts.lights, 0.17, ['#ffd98a', '#fff3d6', '#ffd98a', '#ff6a55', '#fff3d6', '#6fd6ff'], uniforms),
    );
    tree.children[0].castShadow = true;
    const salute = new Salute(rockets, this.light);
    this.group.add(tree, salute.group);
    return { uniforms, green, glow, salute };
  }

  private async hang(uniforms: Record<string, THREE.IUniform>) {
    let at: number[];
    try {
      // The four squares round the middle of the city.
      const keys = ['-1_-1', '-1_0', '0_-1', '0_0'];
      const { regions } = await counted(city.load<CityIndex>('index.json')), here = [...new Set(keys.map(regionOf))].filter(name => regions?.includes(name));
      const [overview, cells] = await counted(Promise.all([
        regions ? Promise.all(here.map(name => city.load<Region>(`far/${name}.json`))).then(list => Object.assign({}, ...list.map(r => r.cells)) as Record<string, Cell>) : city.load<Record<string, Cell>>('overview.json'),
        Promise.all(keys.map(key => city.load<Cell>(`${key}.json`))),
      ]));
      at = strings(cells.map((c, i) => [keys[i], c]), overview);
    } catch {
      return; // no network: the tree and the fireworks do without the strings
    }
    if (!at.length) return;
    this.group.add(bulbs(at, 0.2, ['#ffd27a', '#ffe9b8', '#ffd27a', '#fff6e0'], uniforms));
    this.fresh = true;
  }
}

