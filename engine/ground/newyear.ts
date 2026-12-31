import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { type Cell, cellOrigin } from '../types.ts';

// New Year in the city: the main tree, strings of light over the avenues and the midnight fireworks.

/** Decorations stand from 20 December to 14 January. Dates are YYYY-MM-DD. */
export const decorated = (date: string) => date.slice(5) >= '12-20' || date.slice(5) <= '01-14';
/** Fireworks from 00:00 to 00:15 of 1 January. */
export const saluting = (date: string, hour: number) => date.slice(5) === '01-01' && hour >= 0 && hour < 0.25;

/**
 * The main tree of 2027 stands on the square before the Alisher Navoi National Library (metres from Amir Temur Square):
 * https://uz.sputniknews.ru/20261201/v-tsentre-tashkenta-ustanavlivayut-glavnuyu-novogodnyuyu-elku-62421898.html
 * https://uz.kursiv.media/2026-12-01/glavnaya-novogodnyaya-elka-tashkenta/
 * The library itself is OpenStreetMap relation 14662350; the tree is on the open ground south of its front.
 * Both say the real one is 35 m; ours is 30 m.
 */
export const ELKA = { x: -470, z: -524, fence: 11 };

/** Where the rockets start: squares of the centre. */
const LAUNCH: [number, number][] = [[0, 0], [-950, -150], [-690, 170], [-440, -490], [-2650, -345]];

const SHELLS = 20;
/** Sparks of a burst, how many points draw the streak behind each, and behind the rocket. */
const [ARMS, TRAIL, TAIL] = [150, 8, 24];
const PER_SHELL = ARMS * TRAIL + TAIL;
export const SPARKS = SHELLS * PER_SHELL;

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
  for (const y of [0.45, 1]) fence.push(painted(new THREE.TorusGeometry(ELKA.fence, 0.06, 4, 72).rotateX(Math.PI / 2).translate(0, y, 0), '#e6c15c'));
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const [x, z] = [Math.cos(a) * ELKA.fence, Math.sin(a) * ELKA.fence];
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
 * Lamps come from the detailed cells, main streets from overview.json, as for the lamps themselves.
 */
export function strings(cells: Cells, overview: Record<string, Pick<Cell, 'roads'>>) {
  const main = Object.entries(overview).flatMap(([key, cell]) => {
    const [ox, oz] = cellOrigin(key);
    if (Math.abs(ox + 500) > 2000 || Math.abs(oz + 500) > 2000) return [];
    return cell.roads.filter(r => r.c < 2).map(r => ({ reach: r.w / 20 + 6, p: r.p.map((v, i) => v / 10 + (i % 2 ? oz : ox)) }));
  });
  const lamps: [number, number, number][] = [];
  for (const [key, cell] of cells) {
    const [ox, oz] = cellOrigin(key);
    for (let i = 0; i < cell.lamps.length; i += 3) {
      const [px, pz] = [ox + cell.lamps[i] / 10, oz + cell.lamps[i + 1] / 10];
      if (Math.hypot(px, pz) > 800) continue;
      const near = main.some(({ p, reach }) => {
        for (let j = 2; j < p.length; j += 2) {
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

/** Which shell, how long it has flown and what it will be: the same for the sparks and for the flash. */
const SHELL = `
  uniform float time, calm; uniform vec3 launch[${LAUNCH.length}];
  struct Shell { float u; vec3 from; vec3 top; float shape; vec3 colour; };
  float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
  Shell shellOf(float i) {
    float s = time * mix(1.0, 0.45, calm) - i * ${(7.5 / SHELLS).toFixed(4)};
    float n = mod(floor(s / 7.5), 512.0) * 31.0 + i;
    Shell o;
    o.u = mod(s, 7.5);
    vec3 site = launch[int(hash(n) * ${LAUNCH.length}.0)];
    o.from = site + vec3(hash(n + 0.1) - 0.5, 0.0, hash(n + 0.2) - 0.5) * 50.0;
    o.top = o.from + vec3(hash(n + 0.3) - 0.5, 0.0, hash(n + 0.4) - 0.5) * 60.0;
    o.top.y = 120.0 + hash(n + 0.5) * 100.0;
    o.shape = max(floor(hash(n + 0.6) * 5.0) - 1.0, 0.0); // 0 and 1 a ball, 2 a willow, 3 a ring
    int c = int(hash(n + 0.7) * 5.0);
    o.colour = c == 0 ? vec3(1.0, 0.87, 0.66) : c == 1 ? vec3(1.0, 0.16, 0.13) : c == 2 ? vec3(0.2, 1.0, 0.34) : c == 3 ? vec3(0.25, 0.45, 1.0) : vec3(1.0, 0.66, 0.16);
    if (o.shape == 2.0) o.colour = vec3(1.0, 0.68, 0.24);
    return o;
  }`;

function fireworks() {
  const id = new Float32Array(SPARKS * 3);
  for (let i = 0; i < SPARKS; i++) id.set([Math.floor(i / PER_SHELL), i % PER_SHELL, 0], i * 3);
  const uniforms = { time: { value: 0 }, calm: { value: 0 }, tall: { value: 900 }, launch: { value: LAUNCH.map(([x, z]) => new THREE.Vector3(x, 1, z)) } };
  const blend = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
  const material = new THREE.ShaderMaterial({
    ...blend,
    uniforms,
    vertexShader: `#include <common>
      #include <logdepthbuf_pars_vertex>
      ${SHELL}
      uniform float tall; varying vec4 spark;
      void main() {
        Shell s = shellOf(position.x);
        float part = position.y, rise = 2.2, alpha = 0.0, size = 2.4;
        vec3 p = s.top, colour = s.colour;
        if (part >= ${ARMS * TRAIL}.0) {
          float j = part - ${ARMS * TRAIL}.0, t = s.u - j * 0.03;
          float f = clamp(t / rise, 0.0, 1.0);
          p = mix(s.from, s.top, f * (2.0 - f));
          p.x += sin(t * 17.0) * 0.6;
          // Fades out near the top, or the whole tail piles up into one white blot.
          alpha = step(0.0, t) * step(s.u, rise) * (1.0 - j / ${TAIL}.0) * (1.0 - smoothstep(0.6, 0.95, s.u / rise));
          colour = vec3(1.0, 0.8, 0.5);
          size = 1.5;
        } else {
          float arm = mod(part, ${ARMS}.0), trail = floor(part / ${ARMS}.0);
          float willow = float(s.shape == 2.0);
          float life = 3.0 + willow * 1.8;
          float t = s.u - rise - trail * (0.028 + willow * 0.045);
          float turn = arm * 2.39996 + s.top.x, up = 1.0 - 2.0 * (arm + 0.5) / ${ARMS}.0;
          vec3 d = vec3(cos(turn) * sqrt(1.0 - up * up), up, sin(turn) * sqrt(1.0 - up * up));
          float speed = mix(92.0, 66.0, willow) * (0.55 + 0.45 * sqrt(hash(arm + s.top.y)));
          if (s.shape == 3.0) {
            float a = arm / ${ARMS}.0 * 6.28318;
            vec3 across = vec3(cos(s.top.z), 0.0, sin(s.top.z));
            d = across * cos(a) + normalize(vec3(-across.z * 0.6, 0.8, across.x * 0.6)) * sin(a);
            speed = 96.0;
          }
          p = s.top + d * speed * (1.0 - exp(-2.2 * max(t, 0.0)));
          p.y -= (3.5 + willow * 3.5) * t * t;
          alpha = step(0.0, t) * pow(clamp(1.0 - t / life, 0.0, 1.0), 1.3) * pow(1.0 - trail / ${TRAIL}.0, 1.5) * smoothstep(0.02, 0.25, t); // no white blot while all sparks are still in one point
          colour = mix(vec3(1.0, 0.96, 0.9), colour, smoothstep(0.0, 0.3, t));
          size = trail < 0.5 ? 6.5 : 4.2 - trail * 0.3;
        }
        spark = vec4(colour, alpha);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        // The floor of two and a half pixels keeps a burst in sight from six kilometres.
        gl_PointSize = alpha > 0.0 ? clamp(size * tall * projectionMatrix[1][1] * 0.5 / gl_Position.w, 2.8, 26.0) : 0.0;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `#include <logdepthbuf_pars_fragment>
      varying vec4 spark;
      void main() {
        #include <logdepthbuf_fragment>
        float d = length(gl_PointCoord - 0.5) * 2.0;
        // A small hot core in a wide soft glow.
        float a = spark.a * (0.8 * smoothstep(0.55, 0.1, d) + 0.3 * pow(max(0.0, 1.0 - d), 2.0));
        if (a < 0.01) discard;
        gl_FragColor = vec4(mix(spark.rgb, vec3(1.0), smoothstep(0.35, 0.0, d) * 0.6), a);
      }`,
  });
  const points = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(id, 3)), material);
  points.onBeforeRender = renderer => { uniforms.tall.value = renderer.getDrawingBufferSize(new THREE.Vector2()).y; };

  // A burst lights sky and ground for a blink: one faint triangle over the whole screen.
  const flash = new THREE.Mesh(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)),
    new THREE.ShaderMaterial({
      ...blend,
      depthTest: false,
      uniforms,
      vertexShader: `${SHELL}
        varying vec3 glow;
        void main() {
          glow = vec3(0.0);
          for (int i = 0; i < ${SHELLS}; i++) {
            Shell s = shellOf(float(i));
            if (s.u > 2.2) glow += s.colour * exp((2.2 - s.u) * 7.0);
          }
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }`,
      fragmentShader: `varying vec3 glow;
        void main() { gl_FragColor = vec4(min(glow, vec3(1.0)), 0.035); }`,
    }),
  );
  for (const o of [points, flash]) {
    o.frustumCulled = false;
    o.renderOrder = 41;
  }
  return { points, flash, uniforms };
}

export class NewYear {
  group = new THREE.Group();
  private built: { uniforms: Record<string, THREE.IUniform>; green: THREE.MeshStandardMaterial; glow: THREE.IUniform; salute: ReturnType<typeof fireworks> } | null = null;
  private still = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  private night = 0;
  private drawn = 0;
  private fresh = false;

  constructor() {
    this.group.visible = false;
  }

  setMoment(date: string, hour: number, night: number) {
    this.group.visible = decorated(date);
    this.fresh = true;
    if (!this.group.visible) return;
    this.night = night;
    const built = (this.built ??= this.build());
    built.uniforms.shine.value = 0.6 + night * 0.9;
    built.green.emissiveIntensity = night * 0.5;
    built.glow.value = night * 0.35;
    built.salute.points.visible = saluting(date, hour);
  }

  /** True when the picture has to be drawn again. */
  update(now: number, view: { x: number; z: number; distance: number }) {
    const fresh = this.fresh;
    this.fresh = false;
    if (!this.built || !this.group.visible) return fresh;
    const calm = this.still?.matches ? 1 : 0;
    const { uniforms, salute } = this.built;
    uniforms.calm.value = salute.uniforms.calm.value = calm;
    uniforms.time.value = salute.uniforms.time.value = (now / 1000) % 3600;
    salute.flash.visible = salute.points.visible && !calm;
    if (salute.points.visible) return true;
    // Twinkling alone is not worth sixty frames a second, nor any from far away.
    if (calm || this.night < 0.2 || view.distance > 2000 || Math.hypot(view.x, view.z) > 2500 || now - this.drawn < 80) return fresh;
    this.drawn = now;
    return true;
  }

  private build() {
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
    tree.position.set(ELKA.x, 0, ELKA.z);
    tree.add(
      new THREE.Mesh(parts.green, green),
      new THREE.Mesh(parts.balls, shiny),
      new THREE.Mesh(parts.star, new THREE.MeshBasicMaterial({ color: '#ffd45a' })),
      bulbs(parts.lights, 0.17, ['#ffd98a', '#fff3d6', '#ffd98a', '#ff6a55', '#fff3d6', '#6fd6ff'], uniforms),
    );
    tree.children[0].castShadow = true;
    const salute = fireworks();
    this.group.add(tree, salute.points, salute.flash);
    void this.hang(uniforms);
    return { uniforms, green, glow, salute };
  }

  private async hang(uniforms: Record<string, THREE.IUniform>) {
    const load = async <T>(name: string) => {
      const res = await fetch(`${import.meta.env.BASE_URL}city/${name}.json`);
      if (!res.ok) throw new Error(`${name}: ${res.status}`);
      return (await res.json()) as T;
    };
    let at: number[];
    try {
      const keys = ['-1_-1', '-1_0', '0_-1', '0_0'];
      const [overview, ...cells] = await Promise.all([load<Record<string, Cell>>('overview'), ...keys.map(load<Cell>)]);
      at = strings(cells.map((c, i): [string, Cell] => [keys[i], c]), overview as Record<string, Cell>);
    } catch {
      return; // no network: the tree and the fireworks do without the strings
    }
    if (!at.length) return;
    this.group.add(bulbs(at, 0.2, ['#ffd27a', '#ffe9b8', '#ffd27a', '#fff6e0'], uniforms));
    this.fresh = true;
  }
}

