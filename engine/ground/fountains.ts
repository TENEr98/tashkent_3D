import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ARCH, areaDepth, areaOf, boxOf, circle, GRAVITY, inset, jetsOf, LEVEL, ROUND } from './fountains-layout.ts';
import type { Points } from '../types.ts';

/** One fountain of transport.json, decimetres from the city centre. */
export interface Fountain {
  /** Outline of the basin, when the map has one. */
  p?: Points;
  /** Separate jets: several on one square, or a single one that gets a round basin. */
  j?: Points;
  n?: string;
  /** Stands in other water, this high above the ground: jets only, no basin. */
  w?: number;
  d?: 'cotton' | 'arch' | 'wall' | 'calm' | 'show';
  /** Mapped as abandoned: always dry. */
  off?: 1;
}

/**
 * Months with water, April to October. Fountain Day, the official start, is 1 May (yuz.uz/ru/news/1-maya-v-uzbekistane-otmechaetsya-den-fontanov-),
 * the one in Tashkent City park has started on 21 March (afisha.uz/ru/gorod/2024/03/20/tashkent-city-park). By 21 November the season is over
 * (podrobno.uz, "Хокимият Ташкента организовал полив улиц и включил фонтаны"); no source names the closing day, October is an assumption.
 */
export const SEASON = [4, 10];

const TILE = 250;
/** Stone and still water are drawn up to here, metres from the eye. */
const FAR = 1200;
/** Moving water. */
const NEAR = 650;
/** Drops, puffs of mist and one ring of foam make one jet. */
const [DROPS, PUFFS] = [44, 5];

const PALETTE = ['#b9b2a5', '#a7a29b', '#c9bfae', '#9c8478', '#d3cdc2'];

interface Tile { x: number; z: number; list: Fountain[]; tall: boolean; stone?: THREE.Mesh; water?: THREE.Mesh; jets?: THREE.Mesh }

function painted(geometry: THREE.BufferGeometry, css: string) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  g.deleteAttribute('uv');
  const c = new THREE.Color(css);
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count * 3).map((_, i) => [c.r, c.g, c.b][i % 3]), 3));
  return g;
}

type P2 = [number, number];
/** Triangles between two outlines with the same number of points, each at its own height; seen from the side where `a` is above or inside `b`. */
function band(a: P2[], ya: number, b: P2[], yb: number) {
  const position: number[] = [];
  a.forEach((p, i) => {
    const j = (i + 1) % a.length;
    position.push(p[0], ya, p[1], a[j][0], ya, a[j][1], b[i][0], yb, b[i][1], a[j][0], ya, a[j][1], b[j][0], yb, b[j][1], b[i][0], yb, b[i][1]);
  });
  return shell(position);
}
function sheet(ring: P2[], y: number) {
  const faces = THREE.ShapeUtils.triangulateShape(ring.map(p => new THREE.Vector2(...p)), []);
  // Wound so that the face looks up.
  const flip = (f: number[]) => areaOf(f.map(i => ring[i])) > 0;
  return shell(faces.flatMap(f => (flip(f) ? [f[2], f[1], f[0]] : f).flatMap(i => [ring[i][0], y, ring[i][1]])));
}
function shell(position: number[]) {
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(position), 3));
  g.computeVertexNormals();
  return g;
}

/** Wall, coping and floor of a basin, and the edge of its water. */
function basin(outline: P2[], css: string) {
  const ring = areaOf(outline) > 0 ? outline : [...outline].reverse();
  const depth = areaDepth(ring);
  const rim = LEVEL + Math.min(0.2, depth * 0.1);
  const lip = Math.min(0.5, depth * 0.22);
  const [top, water] = [inset(ring, 0.04), inset(ring, lip)];
  const stone = new THREE.Color(css);
  return {
    water,
    solid: [
      painted(band(ring, rim - 0.1, ring, 0), css),
      painted(band(top, rim, ring, rim - 0.1), css),
      painted(band(water, rim, top, rim), `#${stone.clone().lerp(new THREE.Color('#fff'), 0.3).getHexString()}`),
      painted(band(inset(ring, lip + 0.02), 0.05, water, rim), '#7fa3a6'),
      painted(sheet(water, 0.05), '#8db4b6'),
    ],
  };
}

const drum = (top: number, bottom: number, y0: number, y1: number, sides: number) => new THREE.CylinderGeometry(top, bottom, y1 - y0, sides).translate(0, (y0 + y1) / 2, 0);

/** The boll of the theatre fountain: stepped granite, a bowl, and a bronze bud that opens in five leaves. */
function cotton(x: number, z: number) {
  const bud = new THREE.LatheGeometry([[0.5, 2.3], [1.05, 2.55], [1.4, 3.1], [1.42, 3.6], [1.2, 4.2], [0.95, 4.55], [0, 4.3]].map(([r, y]) => new THREE.Vector2(r, y)), 20);
  /** A pointed leaf that hugs the bud and leans out at the tip. */
  const leaf = (turn: number, y: number, h: number, r: number, lean: number) => {
    const g = new THREE.PlaneGeometry(2, 1, 6, 8);
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const t = p.getY(i) + 0.5;
      const a = turn + p.getX(i) * 0.62 * (1 - t ** 2.5);
      const out = r * (0.72 + 0.32 * Math.sin(Math.min(1, t * 1.5) * Math.PI * 0.75)) + lean * t * t;
      p.setXYZ(i, Math.sin(a) * out, y + t * h, Math.cos(a) * out);
    }
    g.computeVertexNormals();
    return g;
  };
  const five = (offset: number) => Array.from({ length: 5 }, (_, i) => ((i + offset) / 5) * Math.PI * 2);
  return [
    painted(drum(4.3, 4.4, 0.05, 0.75, 8), '#6e3f38'),
    painted(drum(3.4, 3.5, 0.75, 1.1, 8), '#80493f'),
    painted(drum(1.5, 1.9, 1.1, 1.8, 16), '#6e3f38'),
    painted(drum(2.6, 1.5, 1.8, 2.15, 24), '#8a5247'),
    painted(bud, '#4a4a3d'),
    ...five(0).map(a => painted(leaf(a, 2.6, 2.9, 1.52, 0), '#565745')),
    ...five(0.5).map(a => painted(leaf(a, 2.25, 1.3, 1.5, 0.55), '#3f4035')),
    ...Array.from({ length: 8 }, (_, i) => painted(new THREE.BoxGeometry(0.7, 0.5, 0.6).translate(3.9, 0.95, 0).rotateY((i / 8) * Math.PI * 2), '#5b3a35')),
  ].map(g => g.translate(x, 0, z));
}

export function waterMaterial(uniforms: Record<string, THREE.IUniform>) {
  const material = new THREE.MeshStandardMaterial({ color: '#2f7f8c', roughness: 0.08, envMapIntensity: 1.6, transparent: true, opacity: 0.74, depthWrite: false });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float hue;\nvarying float vHue;\nvarying vec2 onMap;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHue = hue;\nonMap = (modelMatrix * vec4(position, 1.0)).xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying float vHue;
        varying vec2 onMap;
        uniform float time, night;
        ${HUE}
        float bump(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          vec4 h = fract(sin(vec4(0.0, 1.0, 57.0, 58.0) + dot(mod(i, 512.0), vec2(1.0, 57.0))) * 43758.5453);
          return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y);
        }
        float ripple(vec2 p) {
          return bump(p * 1.3 + time * vec2(0.9, 0.4)) + 0.6 * bump(p * 2.9 - time * vec2(0.7, 1.6)) + 0.35 * bump(p * 6.1 + time * vec2(-2.2, 1.7));
        }`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          float here = ripple(onMap);
          float calm = 0.8 / (1.0 + length(vViewPosition) * 0.03);
          vec3 up = normalize(vec3((here - ripple(onMap + vec2(0.08, 0.0))) * calm, 1.0, (here - ripple(onMap + vec2(0.0, 0.08))) * calm));
          normal = normalize((viewMatrix * vec4(up, 0.0)).xyz);
        }`,
      )
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += lamp(vHue, time) * step(0.0, vHue) * night * (0.05 + 0.12 * ripple(onMap * 0.6));');
  };
  return material;
}
/** Slowly changing colour of the lamps under water. */
const HUE = 'vec3 lamp(float hue, float time) { return 0.5 + 0.5 * cos(6.2832 * (hue + time * 0.02 + vec3(0.0, 0.33, 0.67))); }';

const JET_VERTEX = `
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
attribute vec4 source; // nozzle, place in the wave
attribute vec4 throwing; // speed, height above the water
attribute vec4 look; // scatter, pulse, size, hue
uniform float time, night;
uniform vec2 wind;
varying vec2 vAt;
varying float vKind, vAlpha;
varying vec3 vColour;
${HUE}
float hash(float n) { return fract(sin(n * 91.345) * 47453.5453); }
/** Share of the full speed at which water leaves the nozzle at a moment. */
float pulse(float at) {
  if (look.y < 0.5) return 0.97 + 0.03 * sin(at * 7.0 + source.w * 40.0);
  if (look.y < 1.5) return 0.78 + 0.22 * sin(at * 1.7 + source.w * 6.2832);
  if (look.y < 2.5) return smoothstep(-0.2, 0.5, sin(at * 1.4 + source.w * 6.2832)) * (0.85 + 0.15 * sin(at * 0.6 + source.w * 9.0));
  // By day the big fountain only plays quietly, the show is in the evening.
  return (0.72 + 0.28 * sin(at * 0.9 + source.w * 6.2832) * sin(at * 0.23 + source.w)) * mix(0.42, 1.0, night);
}
float flight(float up) { return (up + sqrt(up * up + 2.0 * ${GRAVITY} * throwing.w)) / ${GRAVITY}; }
void main() {
  float i = position.z;
  float own = hash(i * 1.37 + float(gl_InstanceID) * 0.731);
  float turn = 6.2832 * hash(own * 17.0 + i);
  float whole = flight(throwing.y);
  float size = look.z;
  vec4 mvPosition;
  vAt = position.xy;
  float ground = source.y - throwing.w;
  vec3 p;
  if (i < ${DROPS}.0) {
    vKind = 0.0;
    float age = fract(time / whole + (i + own) / ${DROPS}.0) * whole;
    float s = pulse(time - age) * (1.0 - 0.13 * own * own);
    vec3 speed = throwing.xyz * s + vec3(cos(turn), 0.0, sin(turn)) * look.x * own;
    p = source.xyz + speed * age;
    p.y -= ${(GRAVITY / 2).toFixed(3)} * age * age;
    p.xz += wind * age * age * 6.0;
    speed.y -= ${GRAVITY} * age;
    mvPosition = modelViewMatrix * vec4(p, 1.0);
    vec3 run = mat3(modelViewMatrix) * speed;
    vec2 dir = normalize(run.xy + vec2(1e-4, 1e-4));
    float width = size * (0.6 + 0.8 * own) * (1.0 + 1.6 * age / whole);
    // Never thinner than about a pixel, only paler: far jets must not flicker.
    float least = -mvPosition.z * 0.0011;
    vAlpha = (p.y < ground - 0.02 || s < 0.12 ? 0.0 : 0.85 - 0.35 * age / whole) * clamp(width / least, 0.3, 1.0);
    width = max(width, least);
    mvPosition.xy += dir * position.y * (width + length(run.xy) * 0.028) + vec2(-dir.y, dir.x) * position.x * width;
  } else {
    float s = pulse(time - whole);
    float up = throwing.y * s;
    float lasts = flight(up);
    float height = up * up / ${(GRAVITY * 2).toFixed(2)};
    vec3 landing = vec3(source.xz + throwing.xz * s * lasts + wind * lasts * lasts * 6.0, ground).xzy;
    if (i < ${DROPS + PUFFS}.0) {
      vKind = 1.0;
      float age = fract(time * 0.3 + own);
      p = landing + vec3(cos(turn), 0.0, sin(turn)) * (0.1 + height * 0.09) * own;
      p.y += height * 0.45 * hash(own + 3.0) * (1.0 - age * 0.5) + 0.1;
      p.xz += wind * age * 25.0;
      mvPosition = modelViewMatrix * vec4(p, 1.0);
      mvPosition.xy += position.xy * (0.15 + height * 0.13) * (0.6 + age);
      vAlpha = 0.16 * age * (1.0 - age) * 4.0 * min(1.0, s * 2.0);
    } else {
      vKind = 2.0;
      p = landing + vec3(position.x, 0.0, position.y) * (0.25 + height * 0.11 + look.x * lasts);
      p.y += 0.02;
      mvPosition = modelViewMatrix * vec4(p, 1.0);
      vAlpha = 0.5 * min(1.0, s * 2.0);
      if (s < 0.12) vAlpha = 0.0;
    }
  }
  float high = max(0.0, p.y - source.y);
  // Lamps shine from below: strongest at the nozzle, fading towards the top.
  float reach = 0.6 + throwing.y * throwing.y * 0.03;
  vColour = mix(vec3(1.0, 1.05, 1.1), vec3(0.05, 0.06, 0.09), night) + lamp(look.w, time) * night * (0.25 + 1.5 * exp(-high / reach));
  gl_Position = projectionMatrix * mvPosition;
  #include <logdepthbuf_vertex>
  #include <fog_vertex>
}`;
const JET_FRAGMENT = `
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
uniform float time;
varying vec2 vAt;
varying float vKind, vAlpha;
varying vec3 vColour;
void main() {
  #include <logdepthbuf_fragment>
  float r = length(vAt);
  float shape = vKind < 0.5 ? (1.0 - vAt.x * vAt.x) * (1.0 - vAt.y * vAt.y)
    : vKind < 1.5 ? pow(max(0.0, 1.0 - r), 2.0) * 1.6
    : max(0.0, 1.0 - r) * (0.75 + 0.25 * sin(r * 13.0 - time * 7.0 + vAt.x * 2.0));
  float alpha = shape * vAlpha;
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(vColour, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

/** All fountains of the city. Squares of 250 m are built when first approached, three draw calls each. */
export class Fountains {
  readonly group = new THREE.Group();
  private tiles = new Map<string, Tile>();
  private uniforms = { time: { value: 0 }, night: { value: 0 }, wind: { value: new THREE.Vector2() } };
  private running = true;
  private stone = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide });
  private water = waterMaterial(this.uniforms);
  private spray = new THREE.ShaderMaterial({ uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...this.uniforms }, vertexShader: JET_VERTEX, fragmentShader: JET_FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true });
  private quads = new THREE.BufferGeometry();

  constructor(list: Fountain[]) {
    const n = DROPS + PUFFS + 1;
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    this.quads.setAttribute('position', new THREE.BufferAttribute(new Float32Array(Array.from({ length: n }, (_, i) => corners.flatMap(c => [...c, i])).flat()), 3));
    this.quads.setIndex(Array.from({ length: n }, (_, i) => [0, 1, 2, 0, 2, 3].map(k => i * 4 + k)).flat());
    for (const f of list) {
      const [x, z] = (f.p ?? f.j)!.map(v => Math.floor(v / 10 / TILE));
      const key = `${x}_${z}`;
      let tile = this.tiles.get(key);
      if (!tile) this.tiles.set(key, (tile = { x: (x + 0.5) * TILE, z: (z + 0.5) * TILE, list: [], tall: false }));
      tile.list.push(f);
      tile.tall ||= f.d === 'show';
    }
  }

  /** `wind` is where it blows to and how hard, the same vector that bends the trees. True when the picture has changed. */
  update(now: number, view: { x: number; z: number; distance: number }, wind: THREE.Vector2) {
    this.uniforms.time.value = now / 1000;
    this.uniforms.wind.value.copy(wind);
    let moving = false;
    for (const tile of this.tiles.values()) {
      const away = Math.hypot(tile.x - view.x, tile.z - view.z, view.distance);
      if (away < FAR && !tile.stone) {
        this.build(tile);
        moving = true;
      }
      if (!tile.stone) continue;
      tile.stone.visible = away < FAR;
      tile.water!.visible = this.running && away < FAR;
      tile.jets!.visible = this.running && away < (tile.tall ? FAR : NEAR);
      moving ||= tile.jets!.visible;
    }
    return moving;
  }

  /** Month 1-12, night 0-1. */
  setMoment(month: number, night: number) {
    this.running = month >= SEASON[0] && month <= SEASON[1];
    this.uniforms.night.value = night;
  }

  private build(tile: Tile) {
    const solid: THREE.BufferGeometry[] = [];
    const surface: THREE.BufferGeometry[] = [];
    const flood = (ring: P2[], y: number, hue: number) => {
      const g = sheet(ring, y);
      surface.push(g.setAttribute('hue', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count).fill(hue), 1)));
    };
    const add = (outline: P2[], f: Fountain, hue: number) => {
      const { solid: pieces, water } = basin(outline, f.d === 'cotton' ? '#4b4a49' : f.d ? '#5d4a45' : PALETTE[Math.floor(hue * PALETTE.length)]);
      solid.push(...pieces);
      // No lamps under still or dirty water.
      if (!f.off) flood(water, LEVEL, f.d === 'calm' ? -1 : hue);
    };
    const jets = tile.list.flatMap(f => {
      const own = jetsOf(f, tile.x, tile.z);
      const local = (p: Points) => Array.from({ length: p.length / 2 }, (_, i): P2 => [p[i * 2] / 10 - tile.x, p[i * 2 + 1] / 10 - tile.z]);
      const ring = f.p && local(f.p);
      const spots = local(f.j ?? []);
      const hue = own[0]?.hue ?? 0.5;
      if (f.w === undefined && ring) add(ring, f, hue);
      else if (f.w === undefined && spots.length === 1) add(circle(...spots[0], ROUND, 24), f, hue);
      // Steel gratings around jets that come out of the paving.
      else if (f.w === undefined) solid.push(...spots.map(([x, z]) => painted(new THREE.CylinderGeometry(0.28, 0.28, 0.04, 12).translate(x, 0.02, z), '#6d7173')));
      if (f.d === 'cotton' && ring) {
        const { cx, cz } = boxOf(ring);
        solid.push(...cotton(cx, cz));
      }
      if (f.d === 'arch' && ring) {
        const { cx, cz, ux, uz, long, wide } = boxOf(ring);
        const r = wide * ARCH;
        for (const k of [-0.6, 0, 0.6]) {
          const [x, z] = [cx + ux * long * k, cz + uz * long * k];
          solid.push(...[painted(drum(r + 0.6, r + 0.2, 0.05, 0.6, 40), '#3f4142'), painted(drum(r + 0.5, r + 0.5, 0.6, 0.68, 40), '#74797a')].map(g => g.translate(x, 0, z)));
          flood(circle(x, z, r + 0.45, 40), 0.74, hue + 0.5);
        }
      }
      return own;
    });
    const place = <T extends THREE.Mesh>(mesh: T, order: number) => {
      mesh.position.set(tile.x, 0, tile.z);
      mesh.renderOrder = order;
      this.group.add(mesh);
      return mesh;
    };
    const none = () => new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(0), 3));
    tile.stone = place(new THREE.Mesh(solid.length ? mergeGeometries(solid) : none(), this.stone), 0);
    tile.stone.castShadow = tile.stone.receiveShadow = true;
    tile.water = place(new THREE.Mesh(surface.length ? mergeGeometries(surface) : none(), this.water), 1);
    tile.water.receiveShadow = true;

    const g = new THREE.InstancedBufferGeometry();
    g.setIndex(this.quads.index);
    g.setAttribute('position', this.quads.getAttribute('position'));
    g.instanceCount = jets.length;
    const four = (pick: (j: (typeof jets)[number]) => number[]) => new THREE.InstancedBufferAttribute(new Float32Array(jets.flatMap(pick)), 4);
    g.setAttribute('source', four(j => [j.x, j.y, j.z, j.phase]));
    g.setAttribute('throwing', four(j => [j.vx, j.vy, j.vz, j.drop]));
    g.setAttribute('look', four(j => [j.spread, j.pulse, j.size, j.hue]));
    const box = new THREE.Box3();
    for (const j of jets) box.expandByPoint(new THREE.Vector3(j.x, 0, j.z)).expandByPoint(new THREE.Vector3(j.x, j.y + (j.vy * j.vy) / (2 * GRAVITY), j.z));
    // Room for arcs and for what the wind carries off.
    g.boundingSphere = box.expandByScalar(8).getBoundingSphere(new THREE.Sphere());
    tile.jets = place(new THREE.Mesh(g, this.spray), 2);
  }
}
