import * as THREE from 'three';
import { aside, like } from '../aside.ts';

// What the surfaces of a hall are made of, and how light plays on them. Nothing here asks a lamp: how much light falls on a place, of what
// colour and from where, was worked out beforehand (tools/metro/light.ts) and comes with the shape. Polished things show the hall around
// them: it is drawn once from its middle, and every ray finds the wall, the ceiling or the floor that it would meet.

/** Looks that a station may be made of: the check of a station and the one who works out the light know them by these names. */
export type SkinName = 'Stone' | 'Relief' | 'Plaster' | 'Metal' | 'Glass' | 'Glow';

/** Makes a picture. `before`: its colour until it has come; without it a grey that has no slopes. */
export type Picture = (() => THREE.Texture | Promise<THREE.Texture>) & { before?: string; /** Its name among the pictures of the station. */ page?: string };

export interface Skin {
  /** 0 a mirror, 1 chalk. */
  rough: number;
  /** How much is thrown back by what one looks at straight: 0.04 stone, glaze and glass. Metal does it with its own colour. */
  shine?: number;
  /** 1, or less for paint and oxide that throw some light to all sides. */
  metal?: number;
  /** A lamp: so many times its own colour. */
  glow?: number;
  /** Seen through, 0 to 1. */
  clear?: number;
  /** Shows the hall like still water, where the computer is strong enough: only for a level floor. */
  mirror?: true;
  /**
   * GLSL that knows its place by `uv`, metres along the surface, and may change `tint`, `n` (which way it looks), `rough`, `shine`, `metal`,
   * `shade` (own shadow), `glow`, `clear` and `gloss` (0 takes all reflections away, as from mortar between polished slabs); `lean` is added to `n` at the end: how one slab or tile lies a little askew. At hand: `across` and `up`, the axes of uv; `point`, metres in one point of the screen;
   * `place` in the hall; grains(uv), four kinds of spots, a metre to a picture.
   */
  code?: string;
  /** Functions for it. */
  more?: string;
  /** Pictures for it, uniform sampler2D by the same name. They are made when they are first needed and may come later; until then it is an even grey without slopes. */
  pictures?: Record<string, Picture>;
  /** Both sides are seen. */
  both?: true;
  /** Lies on a wall, as letters do: throws no shadow when the light is worked out, or the few corners of the wall behind it would spread it far about. */
  thin?: true;
}

/** A part of a station with walls of its own: reflections are found in its box. */
export class Room {
  readonly uniforms: Record<string, THREE.IUniform>;
  private target: THREE.WebGLCubeRenderTarget | null = null;
  readonly low: THREE.Vector3;
  readonly high: THREE.Vector3;
  readonly heart: THREE.Vector3;
  /** `step`: the hall is the same again every so many metres along x. `heart`: where it is looked at from, by default the middle at the height of the eyes. */
  constructor(low: number[], high: number[], { step = 0, heart }: { step?: number; heart?: number[] } = {}) {
    [this.low, this.high] = [new THREE.Vector3(...low), new THREE.Vector3(...high)];
    this.heart = heart ? new THREE.Vector3(...heart) : new THREE.Vector3((low[0] + high[0]) / 2, low[1] + Math.min(1.9, (high[1] - low[1]) / 2), (low[2] + high[2]) / 2);
    this.uniforms = {
      around: { value: null }, aroundSize: { value: 0 }, low: { value: this.low }, high: { value: this.high }, heart: { value: this.heart }, bay: { value: step },
    };
  }
  /** Looks around from the middle, once. `hall` is all that stands still, `among` the scene it is seen in. */
  reflect(renderer: THREE.WebGLRenderer, hall: THREE.Object3D, among: THREE.Scene, size = 512) {
    this.target ??= new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const eye = new THREE.CubeCamera(0.05, 200, this.target), stage = like(among);
    eye.position.copy(this.heart);
    const home = hall.parent;
    stage.add(hall);
    // What is seen in a mirror has no mirrors itself.
    this.uniforms.aroundSize.value = 0;
    aside(stage, () => eye.update(renderer, stage));
    stage.remove(hall);
    home?.add(hall);
    this.uniforms.around.value = this.target.texture;
    this.uniforms.aroundSize.value = size;
  }
  dispose() {
    this.target?.dispose();
    this.target = null;
  }
}

let spots: THREE.DataTexture | null = null;
/** Four kinds of spots that go on without a seam: crystals, clouds, veins, dust. One picture for all stations. */
export function grains(size = 512) {
  if (spots) return spots;
  const out = new Uint8Array(size * size * 4);
  const dice = (x: number, y: number, seed: number) => {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const smooth = (t: number) => t * t * (3 - 2 * t);
  // What the dice say at the crossings of a net of `n` lines is asked for a hundred times over: it is written down once.
  const nets = new Map<number, Float64Array>();
  const net = (n: number, seed: number) => {
    let all = nets.get(n * 1000 + seed);
    if (!all) {
      all = new Float64Array(n * n);
      for (let y = 0, k = 0; y < n; y++) for (let x = 0; x < n; x++) all[k++] = dice(x, y, seed);
      nets.set(n * 1000 + seed, all);
    }
    return all;
  };
  const round = (v: number, n: number) => ((v % n) + n) % n;
  /** Smooth spots, `n` of them along a side. */
  const soft = (u: number, v: number, n: number, seed: number) => {
    const all = net(n, seed), x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), a = smooth(x - i), b = smooth(y - j);
    const left = round(i, n), right = round(i + 1, n), top = round(j, n) * n, low = round(j + 1, n) * n;
    return (all[top + left] * (1 - a) + all[top + right] * a) * (1 - b) + (all[low + left] * (1 - a) + all[low + right] * a) * b;
  };
  const clouds = (u: number, v: number, from: number, times: number, seed: number) => {
    let sum = 0, all = 0, part = 1;
    for (let k = 0, n = from; k < times; k++, n *= 2, part *= 0.55) {
      sum += soft(u, v, n, seed + k) * part;
      all += part;
    }
    return sum / all;
  };
  const cells = size / 4, [across, down, kind] = [11, 12, 13].map(seed => net(cells, seed));
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const u = i / size, v = j / size, k = (j * size + i) * 4;
    // A crystal is the nearest of the seeds strewn about.
    const x = u * cells, y = v * cells, column = Math.floor(x), row = Math.floor(y);
    let near = 9, which = 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const p = column + a, q = row + b, seed = ((q + cells) % cells) * cells + ((p + cells) % cells), dx = p + across[seed] - x, dy = q + down[seed] - y, away = dx * dx + dy * dy;
      if (away < near) {
        near = away;
        which = kind[seed];
      }
    }
    const bend = clouds(u, v, 4, 4, 40) - 0.5, line = clouds(u + bend * 0.16, v + bend * 0.22, 5, 4, 60);
    out[k] = which * 255;
    out[k + 1] = THREE.MathUtils.clamp((clouds(u, v, 4, 6, 20) - 0.5) * 2 + 0.5, 0, 1) * 255;
    out[k + 2] = Math.max(0, 1 - Math.abs(line - 0.5) * 16) ** 1.5 * 255;
    out[k + 3] = THREE.MathUtils.clamp((clouds(u, v, 32, 4, 80) - 0.5) * 2 + 0.5, 0, 1) * 255;
  }
  spots = Object.assign(new THREE.DataTexture(out, size, size), { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 8, needsUpdate: true });
  return spots;
}

const nothing = new Map<string, THREE.DataTexture>();
/** What is shown instead of a picture that has not come yet: one colour, or grey, level and open to the light. */
function even(css = '') {
  const [r, g, b] = css ? new THREE.Color(css).toArray().map(v => v * 255) : [128, 128, 255];
  if (!nothing.has(css)) nothing.set(css, Object.assign(new THREE.DataTexture(new Uint8Array([r, g, b, 128]), 1, 1), { needsUpdate: true }));
  return nothing.get(css)!;
}

const VERTEX = `
attribute vec3 light;
attribute vec3 lead;
varying vec3 vPlace, vOut, vTint, vLight, vLead;
varying vec2 vUv;
uniform float bright;
#include <common>
#include <fog_pars_vertex>
#ifdef MIRROR
uniform mat4 mirrorMatrix;
varying vec4 vMirror;
#endif
void main() {
  vec4 at = vec4(position, 1.0);
  vec3 to = normal;
  #ifdef USE_INSTANCING
  at = instanceMatrix * at;
  to = mat3(instanceMatrix) * to;
  #endif
  at = modelMatrix * at;
  vPlace = at.xyz;
  vOut = mat3(modelMatrix) * to;
  vTint = color;
  vUv = uv;
  // Written down as a root, so that the dark is as fine as the bright.
  vLight = light * light * bright;
  vLead = lead;
  #ifdef MIRROR
  vMirror = mirrorMatrix * at;
  #endif
  vec4 mvPosition = viewMatrix * at;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const PIXEL = `
uniform float skinRough, skinShine, skinMetal, skinGlow, skinClear, bay, aroundSize;
uniform vec3 low, high, heart;
uniform samplerCube around;
uniform sampler2D spots;
varying vec3 vPlace, vOut, vTint, vLight, vLead;
varying vec2 vUv;
#include <common>
#include <fog_pars_fragment>
#ifdef MIRROR
uniform sampler2D mirror;
uniform float mirrored;
varying vec4 vMirror;
#endif
vec2 uv, dx, dy;
float point;
vec3 place, across, up;
float dice(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
vec4 grains(vec2 at, float scale) { return textureGrad(spots, at * scale, dx * scale, dy * scale); }
/** The line between two slabs: 1 on it. \`from\` metres away, \`wide\` metres; fades with its width when it is thinner than a point. */
float seam(float from, float wide) {
  float soft = max(point, wide);
  return (1.0 - smoothstep(wide * 0.5, wide * 0.5 + soft, from)) * min(1.0, wide * 1.6 / soft);
}
/** A bevelled slab has its own place in the stone: \`at\` metres from its corner, \`id\` which one it is. */
vec2 quarry(vec2 at, vec2 id) { return (dice(id) > 0.5 ? at : -at.yx) + vec2(dice(id + 31.7), dice(id + 77.1)) * 17.0; }
/** What a stone is multiplied by where its crystals, clouds and veins are. Crystals, black and light, and a cloud here and there: */
float granite(vec2 at) {
  vec4 g = grains(at, 1.9), f = grains(at.yx + 0.37, 5.3);
  return 1.0 + (g.r * 0.6 + f.r * 0.4 - 0.5) * 0.9 + (smoothstep(0.86, 0.98, g.r) - 0.1) * 0.8 - smoothstep(0.84, 0.95, f.r) * 0.35 + (g.g - 0.5) * 0.18;
}
float marble(vec2 at) {
  vec4 g = grains(at, 0.55), f = grains(at.yx * vec2(1.0, 1.35) + 0.61, 1.45);
  return 1.0 + (g.g - 0.5) * 0.42 + (f.a - 0.5) * 0.1 - g.b * 0.26 - f.b * 0.12;
}
/** Layers, shells and small holes. */
float limestone(vec2 at) {
  vec4 g = grains(at * vec2(0.5, 1.0), 0.8), f = grains(at, 2.6);
  return 1.0 + (g.g - 0.5) * 0.34 + (f.g - 0.5) * 0.14 - smoothstep(0.78, 0.95, f.a) * 0.16;
}
/** Slopes and shadows out of a picture made by relief.ts. */
void carve(sampler2D slopes, vec2 at, vec2 ddx, vec2 ddy, float deep, inout vec3 n, inout float shade) {
  vec4 g = textureGrad(slopes, at, ddx, ddy);
  vec2 lean = (g.xy * 2.0 - 1.0) * deep;
  n += across * lean.x + up * lean.y;
  shade *= mix(1.0, g.z, min(1.0, deep));
}
/** What is seen of the hall from \`from\` along \`ray\`. */
vec3 hall(vec3 from, vec3 ray, float rough) {
  if (bay > 0.0) from.x = heart.x + mod(from.x - heart.x + bay * 0.5, bay) - bay * 0.5;
  // Niches and hollows lie outside of the box: they look out of its side.
  from.yz = clamp(from.yz, low.yz + 0.04, high.yz - 0.04);
  vec3 safe = ray + vec3(1e-4) * (step(0.0, ray) * 2.0 - 1.0), far = (mix(low, high, step(0.0, ray)) - from) / safe;
  float way = min(far.y, far.z);
  if (bay <= 0.0) way = min(way, far.x);
  way = clamp(way, 0.02, 70.0);
  vec3 to = from + ray * way - heart;
  float spread = rough * rough * 1.1 * way / max(0.5, length(to));
  return textureLod(around, to, log2(max(1.0, spread * aroundSize * 0.64))).rgb;
}
MORE
void main() {
  uv = vUv;
  dx = dFdx(uv);
  dy = dFdy(uv);
  point = max(length(dx), length(dy));
  place = vPlace;
  vec3 tint = vTint, own = normalize(gl_FrontFacing ? vOut : -vOut), n = own;
  float rough = skinRough, shine = skinShine, metal = skinMetal, glow = skinGlow, clear = skinClear, shade = 1.0;
  vec3 lean = vec3(0.0);
  float gloss = 1.0;
  {
    vec3 ex = dFdx(vPlace), ey = dFdy(vPlace);
    float way = dx.x * dy.y - dx.y * dy.x < 0.0 ? -1.0 : 1.0;
    across = (ex * dy.y - ey * dx.y) * way;
    up = (ey * dx.x - ex * dy.x) * way;
    across /= max(1e-9, length(across));
    up /= max(1e-9, length(up));
  }
  // In a room of its own: what a station calls its numbers does not meet the names out here.
  {
  CODE
  }
  n = normalize(n);
  // Where the surface turns within one point of the screen, the point shows a wider piece of the hall: else it would sparkle.
  vec3 nx = dFdx(n), ny = dFdy(n);
  rough = sqrt(min(1.0, rough * rough + min(0.5, sqrt(dot(nx, nx) + dot(ny, ny)) * 0.55)));
  n = normalize(n + lean);
  // A bump that is turned to the light gets more of it than the flat place it stands on.
  float flatly = max(dot(own, vLead), 0.12), turned = max(dot(n, vLead), 0.0);
  vec3 lit = vLight * shade * clamp(turned / flatly, 0.0, 3.0);
  vec3 look = normalize(vPlace - cameraPosition);
  float facing = clamp(-dot(look, n), 0.0, 1.0);
  vec3 straight = mix(vec3(shine), tint, metal), back = (straight + (max(vec3(1.0 - rough), straight) - straight) * pow(1.0 - facing, 5.0)) * gloss;
  vec3 seen;
  if (aroundSize > 0.0) seen = hall(vPlace, reflect(look, n), rough); else seen = lit * 0.6;
  #ifdef MIRROR
  if (mirrored > 0.0) {
    // Small slopes of the stone throw the picture up and down much further than aside, the more so the lower one looks.
    vec2 spot = vMirror.xy / vMirror.w + (n.xz - own.xz) * 0.9, size = vec2(textureSize(mirror, 0));
    float slope = rough * rough * 1.9 * mirrored, aside = slope * max(0.12, facing), lod = max(0.0, log2(max(aside, slope * 0.55) * size.x));
    seen = vec3(0.0);
    for (int i = 0; i < 7; i++) {
      float t = (float(i) - 3.0) / 3.0, part = i == 3 ? 0.24 : abs(t) < 0.5 ? 0.19 : abs(t) < 0.9 ? 0.12 : 0.07;
      seen += textureLod(mirror, clamp(spot + vec2(0.0, t * slope * 1.9), 0.002, 0.998), lod).rgb * part;
    }
  }
  #endif
  vec3 colour = tint * lit * (1.0 - metal) * (1.0 - back) + seen * back * mix(1.0, shade, 0.6) + tint * glow;
  gl_FragColor = vec4(colour, 1.0 - clear * (1.0 - max(back.r, max(back.g, back.b))));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

/** One look of a hall. Made without a window as well: the one who works out the light reads the same stations. */
export class SkinMaterial extends THREE.ShaderMaterial {
  readonly skin: Skin;
  constructor(name: SkinName, skin: Skin, room: Room, bright: THREE.IUniform<number>) {
    const { rough, shine = 0.04, metal = 0, glow = 0, clear = 0, mirror, code = '', more = '', pictures = {}, both } = skin;
    super({
      name, vertexColors: true, fog: true, transparent: clear > 0, depthWrite: clear === 0, side: both ? THREE.DoubleSide : THREE.FrontSide,
      defines: mirror ? { MIRROR: '' } : {},
      uniforms: {
        ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...room.uniforms, bright,
        skinRough: { value: rough }, skinShine: { value: shine }, skinMetal: { value: metal }, skinGlow: { value: glow }, skinClear: { value: clear }, spots: { value: null },
        ...(mirror && { mirror: { value: null }, mirrorMatrix: { value: new THREE.Matrix4() }, mirrored: { value: 0 } }),
        ...Object.fromEntries(Object.keys(pictures).map(key => [key, { value: null }])),
      },
      vertexShader: VERTEX,
      fragmentShader: PIXEL.replace('MORE', () => Object.keys(pictures).map(key => `uniform sampler2D ${key};\n`).join('') + more).replace('CODE', () => code),
    });
    this.skin = skin;
  }
  /** Pictures are drawn only where there is a screen to show them. */
  ready() {
    if (this.uniforms.spots.value) return this;
    this.uniforms.spots.value = grains();
    for (const [key, make] of Object.entries(this.skin.pictures ?? {})) {
      this.uniforms[key].value = even(make.before);
      const made = make(), hang = (texture: THREE.Texture) => { if (this.gone) texture.dispose(); else this.uniforms[key].value = texture; };
      if (made instanceof THREE.Texture) hang(made); else this.coming.push(made.then(hang, (error: unknown) => console.error(`no picture ${key}`, error)));
    }
    return this;
  }
  /** Pictures that are still being made. */
  readonly coming: Promise<void>[] = [];
  private gone = false;
  override dispose() {
    this.gone = true;
    for (const key of Object.keys(this.skin.pictures ?? {})) if (![...nothing.values()].includes(this.uniforms[key].value as THREE.DataTexture)) (this.uniforms[key].value as THREE.Texture | null)?.dispose();
    super.dispose();
  }
}

/** Polished slabs of one stone. */
export interface Slabs {
  /** Metres along uv, and how far every next row is moved: 0.5 half a slab, 'wild' anyhow. */
  size: [number, number];
  shift?: number | 'wild';
  /** Width of the seam, metres, and its colour by what the stone is multiplied. */
  seam?: number;
  dark?: number;
  kind: 'granite' | 'marble' | 'limestone' | 'plain';
  /** Strength of the drawing, 1 is usual. */
  drawn?: number;
  /** How much slabs differ from one another, and how far a slab may lean, radians: reflections break at the seams. */
  vary?: number;
  lean?: number;
}
/** For `more`: star8(p, half_) says how deep a place lies within a star of two squares, `half_` of their side, metres; below zero outside of it. Floors of oriental halls are laid so. */
export const STAR = 'float star8(vec2 p, float half_) { p = abs(p); return half_ - min(max(p.x, p.y), (p.x + p.y) * 0.70711); }\n';
/**
 * For `more`: where a look at a surface meets the relief that is sunk into it, `deep` metres from the highest places to the lowest. Heights are
 * the alpha of a picture made by relief.ts, of which one repeat takes `size` metres. From aside what stands out hides what lies behind it.
 */
export const SUNK = `vec2 sunk(sampler2D slopes, vec2 at, vec2 ddx, vec2 ddy, vec2 size, float deep) {
  vec3 ray = normalize(vPlace - cameraPosition);
  vec2 slip = vec2(dot(ray, across), dot(ray, up)) / max(0.14, -dot(ray, normalize(vOut))) * deep / size;
  // So far away that the whole slip is less than a point.
  if (deep < point * 0.7) return at;
  float was = 0.0;
  for (int i = 1; i <= 16; i++) {
    float t = float(i) / 16.0;
    if (1.0 - textureGrad(slopes, at + slip * t, ddx, ddy).a > t) { was = t; continue; }
    // Somewhere between these two: halved four times, so that steep sides do not break into steps.
    for (int k = 0; k < 4; k++) { float half_ = (was + t) * 0.5; if (1.0 - textureGrad(slopes, at + slip * half_, ddx, ddy).a > half_) was = half_; else t = half_; }
    return at + slip * t;
  }
  return at + slip;
}
`;
/** A number as GLSL wants it. */
export const float = (v: number) => (Number.isInteger(v) ? `${v}.0` : String(v));
/** Code for Skin: no two slabs near each other have the same drawing. */
export function slabs({ size: [w, h], shift = 0, seam = 0.003, dark = 0.45, kind, drawn = 1, vary = 0.07, lean = 0.0016 }: Slabs) {
  const row = shift === 'wild' ? 'dice(vec2(row, 7.0))' : `row * ${float(shift)}`;
  return `{
    vec2 size = vec2(${float(w)}, ${float(h)});
    float row = floor(uv.y / size.y);
    vec2 cell = vec2(uv.x / size.x + ${row}, uv.y / size.y), id = floor(cell), in_ = (cell - id) * size, from = min(in_, size - in_);
    float a = dice(id), b = dice(id + 31.7), c = dice(id + 77.1);
    ${kind === 'plain' ? '' : `tint *= mix(1.0, ${kind}(quarry(in_, id)), ${float(drawn)});`}
    tint *= 1.0 + (c - 0.5) * 2.0 * ${float(vary)};
    lean += (across * (a - 0.5) + up * (b - 0.5)) * 2.0 * ${float(lean)};
    float line = max(seam(from.x, ${float(seam)}), seam(from.y, ${float(seam)}));
    tint *= mix(1.0, ${float(dark)}, line);
    gloss *= 1.0 - line;
  }`;
}

/** Blocks of stone in rows, two lengths by turns, as on most walls behind the tracks. `tones`: three colours as GLSL wants them, the third is rare. */
export function blocks({ high = 0.3, short = 0.42, pair = 1.24, tones: [a, b, c], drawn = 0.55, vary = 0.1, seam = 0.003, kind = 'marble' }: { high?: number; short?: number; pair?: number; tones: [string, string, string]; drawn?: number; vary?: number; seam?: number; kind?: 'marble' | 'limestone' | 'granite' }) {
  return `{
    float row = floor(place.y / ${float(high)}), on = uv.x + dice(vec2(row, sign(place.z))) * ${float(pair)}, wide = ${float(short)} + ${float(pair - short * 2)} * dice(vec2(floor(on / ${float(pair)}), row));
    float in_ = mod(on, ${float(pair)}), second = step(wide, in_);
    vec2 id = vec2(floor(on / ${float(pair)}) * 2.0 + second, row + sign(place.z) * 40.0), at = vec2(in_ - second * wide, place.y - row * ${float(high)}), full = vec2(mix(wide, ${float(pair)} - wide, second), ${float(high)}), from = min(at, full - at);
    float a = dice(id + 2.0), b = dice(id + 5.0);
    tint *= mix(mix(vec3(${a}), vec3(${b}), smoothstep(0.3, 0.85, a)), vec3(${c}), smoothstep(0.8, 0.97, b) * 0.85) * mix(1.0, ${kind}(quarry(at, id)), ${float(drawn)}) * (1.0 + (dice(id + 9.0) - 0.5) * 2.0 * ${float(vary)});
    lean += (across * (dice(id + 3.0) - 0.5) + up * (b - 0.5)) * 0.02;
    float line = max(seam(from.x, ${float(seam)}), seam(from.y, ${float(seam)}));
    tint *= 1.0 - 0.5 * line;
    gloss *= 1.0 - line;
  }`;
}
