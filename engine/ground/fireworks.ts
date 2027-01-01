import * as THREE from 'three';
import { air } from '../sky/air.ts';

// The midnight fireworks. Which shell flies when is a programme that depends on the time alone, so the same second always shows the same
// sky. It is kept here in plain numbers, and the shader only draws what it is told: every star as a streak between two moments of its flight.

/** One shell breaking in the sky. */
export interface Burst {
  /** Seconds: when it breaks. */
  t: number;
  /** Seconds: when it leaves the ground. */
  launched: number;
  at: [x: number, y: number, z: number];
  from: [x: number, y: number, z: number];
  kind: string;
  colour: [r: number, g: number, b: number];
  /** Radius when the stars burn out, metres. */
  size: number;
  crackle: boolean;
}

type RGB = Burst['colour'];
type Sites = [x: number, z: number][];
type Power = number | ((t: number) => number);

/** As the salts burn: strontium, barium, copper, sodium, calcium; charcoal gives gold and titanium silver. */
const C = {
  red: [1, 0.1, 0.07], green: [0.14, 1, 0.24], blue: [0.16, 0.36, 1], yellow: [1, 0.8, 0.14], orange: [1, 0.46, 0.08], purple: [0.7, 0.24, 1],
  aqua: [0.1, 0.92, 0.8], pink: [1, 0.3, 0.55], gold: [1, 0.6, 0.18], silver: [0.92, 0.95, 1], lemon: [1, 0.93, 0.62],
} satisfies Record<string, RGB>;
const PALETTE: RGB[] = Object.values(C);
/** A volley is of the loud colours; there is gold enough in the willows that close it. */
const VIVID: RGB[] = [C.red, C.green, C.blue, C.purple, C.red, C.green, C.blue, C.purple, C.aqua, C.pink];
const THEMES: [RGB, RGB][] = [[C.red, C.silver], [C.green, C.gold], [C.blue, C.lemon], [C.purple, C.yellow], [C.gold, C.red], [C.aqua, C.pink], [C.orange, C.blue], [C.silver, C.red], [C.pink, C.green], [C.yellow, C.purple]];

/** Kinds of shell: how long the stars burn (s), how long the sparks they shed glow (s), how fast they sink in the end (m/s), and the figure: 0 a ball, 1 a ring, 2 a ball in a ring, 3 a palm, 4 stars that split in four. */
export const KINDS = {
  peony: [2.6, 0.16, 11, 0],
  chrysanthemum: [3, 0.42, 11, 0],
  kamuro: [5.6, 1.5, 30, 0],
  palm: [3.2, 0.75, 17, 3],
  ring: [2.4, 0.14, 10, 1],
  saturn: [2.6, 0.14, 10, 2],
  crossette: [2.7, 0.2, 10, 4],
  twocolour: [3, 0.16, 11, 0],
  strobe: [3.6, 0.03, 9, 0],
} as const;
type Kind = keyof typeof KINDS;
/** What the stars do besides burning: crackle at the end, twinkle, change colour, and whether the ball has a heart of the second colour. */
const [CRACKLE, STROBE, CHANGE, PISTIL] = [1, 2, 4, 8];

interface Shell extends Burst {
  /** The colour of the heart, of the ring, or the one the stars change to. */
  second: RGB;
  /** The least power, at launch, for it to fly. */
  needs: number;
  life: number;
  trail: number;
  fall: number;
  figure: number;
  flags: number;
  /** Seconds from the break until nothing of it is left. */
  lasts: number;
  /** Its own luck, 0 to 1. */
  seed: number;
  /** Brightness of the comet it rises as; none when it rides the rocket of another. */
  comet: number;
  /** Which square fired it. */
  site: number;
}

/** Repeatable luck from whole numbers, 0 to 1: the same in every browser, which the sine of a shader is not. */
function luck(a: number, b: number, c: number) {
  let h = Math.imul(a + 1, 0x9e3779b1) ^ Math.imul(b + 1, 0x85ebca6b) ^ Math.imul(c + 1, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 2 ** 32;
}

/** The show goes in acts of this many seconds: single shells, pairs and fans, a volley closed by golden willows, and a pause. */
const ACT = 36;
/** It comes round with the hour, as the clock of the shaders does. */
const ACTS = 3600 / ACT;
const HEROES: Kind[] = ['chrysanthemum', 'saturn', 'twocolour', 'crossette', 'palm', 'peony', 'ring', 'strobe', 'kamuro', 'chrysanthemum'];
const PAIRS: Kind[] = ['peony', 'ring', 'chrysanthemum', 'palm', 'twocolour', 'strobe', 'saturn'];
const FANS: Kind[] = ['peony', 'strobe', 'palm', 'crossette'];
const VOLLEY: Kind[] = ['peony', 'peony', 'chrysanthemum', 'ring', 'crossette', 'strobe', 'saturn', 'twocolour', 'palm'];
const FILL: Kind[] = ['kamuro', 'chrysanthemum', 'peony', 'palm', 'twocolour'];

interface Piece {
  /** Seconds into the act when it breaks. */
  at: number;
  needs: number;
  kind: Kind;
  size: number;
  colour: RGB;
  second: RGB;
  flags: number;
  /** Metres to the side of the middle of the square, along the line the cue is laid on. */
  side?: number;
  /** Radians off the vertical: the shells of a fan are thrown apart. */
  lean?: number;
  height?: number;
  /** Only the square whose turn it is fires it, whatever the power. */
  alone?: boolean;
  /** All squares join at once and not one by one. */
  together?: boolean;
  /** The second break of the shell before it. */
  rides?: boolean;
}

/** Every shell that act `k` may fire, by the time of its break. Seconds are counted from the start of the hour. */
function act(sites: Sites, k: number): Shell[] {
  const n = ((k % ACTS) + ACTS) % ACTS;
  const [first, other] = THEMES[Math.floor(luck(n, 0, 0) * THEMES.length)];
  const list: Shell[] = [];
  let cue = 0;
  const r = (salt: number) => luck(n, cue, salt);
  const pick = <T,>(from: readonly T[], salt: number) => from[Math.floor(r(salt) * from.length)];
  /** Colours and habits of a shell: of the theme of the act, or any at all in a volley. */
  const dress = (kind: Kind, any = false) => {
    let [colour, second] = any ? [pick(VIVID, 20), pick(PALETTE, 21)] : r(22) < 0.6 ? [first, other] : [other, first];
    if (kind === 'kamuro' || (kind === 'palm' && r(23) < (any ? 0.25 : 0.6))) colour = C.gold;
    // Crackling flashes are drawn in place of the streaks, so only stars with short ones crackle.
    const crackle = KINDS[kind][1] < 0.25 && kind !== 'strobe' && r(24) < 0.3;
    const twinkle = kind === 'strobe' || (kind === 'peony' && !crackle && r(25) < 0.3);
    const heart = (kind === 'peony' || kind === 'chrysanthemum') && r(26) < 0.5;
    return { kind, colour, second, flags: (crackle ? CRACKLE : 0) | (twinkle ? STROBE : 0) | (kind === 'twocolour' ? CHANGE : 0) | (heart ? PISTIL : 0) };
  };
  /** One cue is answered by every square: the same shells, each square in its turn as the power grows. */
  const fire = (make: () => Piece[]) => {
    cue++;
    const pieces = make();
    sites.forEach(([x, z], site) => {
      const own = (salt: number) => luck(n, cue * 16 + site, salt);
      const rank = (site + cue - 1 + n) % sites.length;
      const turn = own(1) * Math.PI * 2;
      const [ax, az] = [Math.cos(turn), Math.sin(turn)];
      const [cx, cz] = [x + (own(2) - 0.5) * 30, z + (own(3) - 0.5) * 30];
      pieces.forEach((p, i) => {
        // The last act of the hour stops early: the hour begins under an empty sky.
        if ((p.alone && rank) || (n === ACTS - 1 && p.at > 20)) return;
        const [burn, trail, fall, figure] = KINDS[p.kind];
        const life = burn * (0.6 + p.size / 190);
        const crackle = !!(p.flags & CRACKLE);
        const height = p.height ?? 100 + p.size * 1.6 + (own(4 + i) - 0.5) * 20;
        const [side, lean] = [p.side ?? 0, p.lean ?? 0];
        const rider = p.rides ? list.at(-1)! : null;
        const from: Burst['at'] = rider?.from ?? [cx + ax * side * 0.3, 0, cz + az * side * 0.3];
        const out = side * 0.7 + Math.sin(lean) * height;
        const t = k * ACT + p.at;
        list.push({
          t, launched: rider?.launched ?? t - 1.5 - height / 750,
          at: [from[0] + ax * out, Math.cos(lean) * height, from[2] + az * out], from,
          kind: p.kind, colour: p.colour, size: p.size, crackle,
          second: p.second, needs: p.needs + (rank / sites.length) ** 0.85 * (p.together ? 0.3 : 0.97 - p.needs),
          life, trail, fall, figure, flags: p.flags, lasts: Math.max(life + 3.2 * trail, crackle ? life * 1.3 + 0.1 : 0),
          seed: own(20 + i), comet: rider ? 0 : 0.7 + 0.3 * own(30 + i), site,
        });
      });
    });
  };

  // Single big shells; the first of an act alone over one square, a third of a second into it.
  [2.2, 4.6, 7, 9.4].forEach((at, i) => fire(() => {
    const look = dress(i ? pick(HEROES, 1) : pick(HEROES.slice(0, 6), 1));
    const [size, height] = [i ? 82 + r(2) * 40 : 112 + r(2) * 13, 0];
    const whole = { ...look, at, needs: 0, size, alone: !i };
    // Now and then a shell breaks twice: a small crackling one first, and the big one half a second later and higher.
    if (!i || look.kind === 'kamuro' || r(3) > 0.25) return [whole];
    const low = 100 + size * 1.6 + height;
    return [{ ...whole, ...dress('peony'), at: at - 0.5, size: size * 0.4, colour: look.second, flags: CRACKLE, height: low - 30 }, { ...whole, height: low, rides: true }];
  }));
  // Pairs side by side, and fans: five small shells thrown apart from one mortar, the middle one first.
  [12, 14, 16, 18, 20].forEach((at, i) => fire(() => {
    if (i % 2) {
      const [look, size, height] = [dress(pick(FANS, 1)), 30 + r(2) * 9, 150 + r(3) * 35];
      return [0, 1, 2, 3, 4].map(j => ({ ...look, at: at + Math.abs(j - 2) * 0.13, needs: [0.6, 0.25, 0, 0.25, 0.6][j], size, height, lean: (j - 2) * 0.3 }));
    }
    const [look, size] = [dress(pick(PAIRS, 1)), 56 + r(2) * 22];
    return [-1, 1].map(j => ({ ...look, at, needs: j < 0 ? 0 : 0.2, size, height: 100 + size * 1.6, side: j * (size * 1.35 + 12) }));
  }));
  // The volley from all squares at once, closed by golden willows.
  for (let i = 0; i < 14; i++) fire(() => [{ ...dress(pick(VOLLEY, 1), true), at: 21.6 + i * 0.45, needs: [0, 0.55, 0.3, 0.8, 0.15, 0.65, 0.4, 0.9][i % 8], size: 46 + r(2) * 46, side: (r(3) - 0.5) * 250, together: true }]);
  fire(() => [-1, 1].map(j => ({ ...dress('kamuro'), at: 28.3 + (j > 0 ? 0.4 : 0), needs: j < 0 ? 0 : 0.45, size: 110 + r(2 + j) * 15, side: j * 105 })));
  // The pause, which only a finale fills.
  for (let i = 0; i < 7; i++) fire(() => [{ ...dress(pick(FILL, 1), true), at: 29.6 + i * 0.85, needs: 0.72 + r(4) * 0.24, size: 70 + r(2) * 45, side: (r(3) - 0.5) * 230 }]);
  return list.sort((a, b) => a.t - b.t);
}

const acts = new WeakMap<Sites, Map<number, Shell[]>>();
function shells(sites: Sites, t0: number, t1: number, power: Power) {
  let known = acts.get(sites);
  if (!known) acts.set(sites, (known = new Map()));
  if (known.size > ACTS * 2) known.clear();
  const at = typeof power === 'function' ? power : () => power;
  const out: Shell[] = [];
  for (let k = Math.floor(t0 / ACT); k * ACT < t1; k++) {
    let list = known.get(k);
    if (!list) known.set(k, (list = act(sites, k)));
    for (const s of list) if (s.t >= t0 && s.t < t1 && s.needs <= at(s.launched)) out.push(s);
  }
  return out;
}

/**
 * Every shell that breaks from `t0` to `t1`, seconds of the hour, in order: exactly those the shader draws.
 * `from` are the squares they are fired from; `power` runs from 0, a shell now and then, through 0.5, the usual show, to 1, a finale that
 * fills the sky. A shell takes the power of the moment it is launched, about two seconds before it breaks.
 */
export function bursts(from: [x: number, z: number][], t0: number, t1: number, power: number | ((t: number) => number)): Burst[] {
  return shells(from, t0, t1, power).map(({ t, launched, at, from, kind, colour, size, crackle }) => ({ t, launched, at, from, kind, colour, size, crackle }));
}

/** How many broken shells and how many rising ones the shader can draw at once. */
export const [BURSTS, COMETS] = [72, 32];
/** The longest a shell is seen after its break and the longest it climbs, seconds. */
const [KEEP, CLIMB] = [14, 2.1];
const ROWS = 10;
/** Smoke of a burst hangs for so many seconds, in so many puffs. */
const [SMOKE, PUFFS] = [12, 3];
/** A comet is a head, a tail of this many pieces less one, and loose sparks. */
const [TAIL, LOOSE] = [10, 24];
const COMET = TAIL + LOOSE;
/** A light wind carries the whole burst, metres a second. */
const WIND = [3.2, 0, 1.4];
/** A shell lights the city: at this many metres it gives half its light. */
const REACH = 260;
const smooth = (x: number, from: number, to: number) => THREE.MathUtils.smoothstep(x, from, to);

const VERTEX = (arms: number, segs: number) => `#include <common>
#include <logdepthbuf_pars_vertex>
uniform highp sampler2D shells; uniform vec2 screen; uniform vec3 wind;
attribute vec2 id;
varying vec4 tint; varying vec3 shape;
const float ARMS = ${arms}.0, SEGS = ${segs}.0, TAIL = ${TAIL}.0, LOOSE = ${LOOSE}.0, Q = 7.0;
float luck(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
vec3 luck3(float n) { return vec3(luck(n), luck(n + 0.37), luck(n + 0.71)) - 0.5; }
float lncosh(float x) { return x + log(0.5 + 0.5 * exp(-2.0 * x)); }
vec3 onBall(float i, float n, float turn) {
  float up = 1.0 - 2.0 * (i + 0.5) / n, a = i * 2.39996 + turn;
  return vec3(cos(a), 0.0, sin(a)) * sqrt(1.0 - up * up) + vec3(0.0, up, 0.0);
}
// A star thrown out of the shell: the air stops it as the square of its speed, and then it sinks at a steady one.
vec3 flown(vec3 d, vec3 split, float parts, float s, float size, float life, float fall) {
  float whole = log(1.0 + Q * life);
  vec3 p = d * size * log(1.0 + Q * min(s, parts)) / whole;
  if (s > parts) p += split * size * log(1.0 + Q * (s - parts)) / whole;
  p.y -= fall * fall / 9.8 * lncosh(9.8 * s / fall);
  return p;
}
// The light of a star while it burns: up in a blink, steady, and out in the last fifth.
float lit(float s, float burn) { return smoothstep(0.0, 0.1, s) * (1.0 - smoothstep(0.8, 1.0, s / burn)); }
// The shell slows down as it climbs and sways a little.
vec3 climb(vec3 from, vec3 to, float u, float seed) {
  u = clamp(u, 0.0, 1.0);
  return mix(from, to, u * (2.0 - u)) + vec3(sin(u * 11.0 + seed * 40.0), 0.0, cos(u * 9.0 + seed * 23.0)) * 6.0 * u * (1.0 - u);
}
void main() {
  tint = vec4(0.0); shape = vec3(0.0);
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  int slot = int(id.x);
  // A streak from a to b, so many metres wide and never thinner than so many pixels; glow is its brightness at either end.
  vec3 a, b, colour; float wide, least; vec2 glow;
  if (id.y < ARMS * (SEGS + 1.0)) {
    vec4 s0 = texelFetch(shells, ivec2(slot, 0), 0), s4 = texelFetch(shells, ivec2(slot, 4), 0);
    float t = s0.w;
    if (t < 0.0 || t >= s4.y) return;
    vec4 s1 = texelFetch(shells, ivec2(slot, 1), 0), s2 = texelFetch(shells, ivec2(slot, 2), 0), s3 = texelFetch(shells, ivec2(slot, 3), 0);
    float size = s1.w, life = s2.w, figure = s3.x, trail = s3.y, fall = s3.z, seed = s4.x, arm = mod(id.y, ARMS), seg = floor(id.y / ARMS);
    int flags = int(s3.w);
    vec3 d, split = vec3(0.0); float parts = 99.0, turn = seed * 6.2832; bool second = false;
    if (figure == 3.0) {
      // A palm: eight thick boughs, the stars of each strung along it.
      float bough = mod(arm, 8.0), yaw = bough / 8.0 * 6.2832 + turn, tilt = 0.7 + 0.45 * luck(bough + seed);
      d = normalize(vec3(cos(yaw) * sin(tilt), cos(tilt), sin(yaw) * sin(tilt)) + luck3(arm + seed) * 0.07) * (0.45 + 0.55 * floor(arm / 8.0) / (ARMS / 8.0 - 1.0));
    } else if (figure == 4.0) {
      // Four stars fly as one and then break into a cross.
      float parent = floor(arm / 4.0), piece = mod(arm, 4.0);
      d = normalize(onBall(parent, ARMS / 4.0, turn) + luck3(parent + seed) * 0.16);
      vec3 e1 = normalize(cross(d, vec3(0.31, 0.9, 0.23))), e2 = cross(d, e1);
      split = (piece < 2.0 ? e1 : e2) * (mod(piece, 2.0) < 1.0 ? 0.42 : -0.42) + d * 0.1;
      d *= 0.7;
      parts = life * (0.36 + 0.08 * luck(parent + seed));
    } else if (figure == 1.0 || (figure == 2.0 && arm >= ARMS * 0.6)) {
      float angle = arm / ARMS * 6.2832 * (figure == 1.0 ? 1.0 : 2.5);
      vec3 axis = normalize(vec3(cos(turn) * 0.75, 0.6, sin(turn) * 0.75)), e1 = normalize(cross(axis, vec3(0.0, 1.0, 0.0))), e2 = cross(axis, e1);
      d = (e1 * cos(angle) + e2 * sin(angle)) * (0.97 + 0.05 * luck(arm + seed));
      second = figure == 2.0;
    } else {
      // Stars lie against the wall of the shell, so they fly as a hollow ball; a real one is never quite even.
      d = normalize(onBall(arm, ARMS, turn) + luck3(arm + seed) * 0.16) * (0.94 + 0.06 * luck(arm * 1.7 + seed));
      if (figure == 2.0) d *= 0.55;
      else if ((flags & ${PISTIL}) != 0 && mod(arm, 4.0) == 3.0) { d *= 0.42; second = true; }
    }
    // Every star burns out in its own time.
    float burn = life * (0.84 + 0.16 * luck(arm * 2.3 + seed)), s = min(t, burn);
    vec3 centre = s0.xyz + wind * t;
    colour = second ? s2.rgb : s1.rgb;
    if ((flags & ${CRACKLE}) != 0 && seg > 0.0 && t > life * 0.78) {
      // Crackle: white flashes where the stars went out.
      float when = life * (0.8 + 0.5 * luck(arm * 1.31 + seg * 17.7 + seed)), age = t - when;
      if (age < 0.0 || age > 0.1) return;
      a = b = centre + flown(d, split, parts, min(when, burn), size, life, fall) + luck3(arm * 0.7 + seg * 3.1 + seed) * size * 0.22;
      colour = vec3(1.0, 0.95, 0.8);
      glow = vec2(1.0 - age / 0.1);
      wide = 2.2; least = 2.2;
    } else {
      float done = s / burn, blink = 1.0;
      if ((flags & ${CHANGE}) != 0) {
        // The star dims for a moment as one salt gives way to the other.
        colour = mix(s1.rgb, s2.rgb, smoothstep(0.4, 0.52, done));
        blink = 1.0 - 0.7 * exp(-pow((done - 0.46) / 0.05, 2.0));
      }
      if ((flags & ${STROBE}) != 0 && done > 0.35) {
        blink = luck(arm * 3.7 + floor(t * 14.0) + seed) > 0.55 ? 1.5 : 0.05;
        colour = mix(colour, vec3(0.95, 0.97, 1.0), 0.8);
      }
      if (seg == 0.0) {
        if (t >= burn) return;
        a = b = centre + flown(d, split, parts, s, size, life, fall);
        glow = vec2(lit(s, burn) * blink);
        wide = (4.5 + size * 0.03) * (figure == 3.0 ? 1.3 : 1.0); least = 3.2;
      } else {
        // The sparks a star sheds stay where they were shed, sink slowly and go out.
        float span = min(s, 3.2 * trail);
        vec2 then = s - span * pow(vec2(seg - 1.0, seg) / SEGS, vec2(1.5)), age = t - then;
        a = centre + flown(d, split, parts, then.x, size, life, fall) - vec3(0.0, 1.2 * age.x, 0.0);
        b = centre + flown(d, split, parts, then.y, size, life, fall) - vec3(0.0, 1.2 * age.y, 0.0);
        glow = vec2(lit(then.x, burn), lit(then.y, burn)) * exp(-age / trail) * blink;
        // Charcoal glitters and cools to orange.
        if (trail > 0.3) glow *= 0.55 + 0.9 * luck(arm * 7.1 + seg * 3.3 + floor(t * 18.0));
        colour = mix(colour, vec3(1.0, 0.5, 0.15), (0.2 + 0.45 * smoothstep(0.4, 1.5, trail)) * clamp(age.y / (2.5 * trail), 0.0, 1.0));
        if ((flags & ${CRACKLE}) != 0) glow *= 1.0 - smoothstep(0.68, 0.78, t / life);
        wide = (2.0 + size * 0.01) * (figure == 3.0 ? 1.8 : 1.0); least = 2.0;
      }
    }
  } else {
    float j = id.y - ARMS * (SEGS + 1.0);
    vec4 c0 = texelFetch(shells, ivec2(slot, 5), 0), c1 = texelFetch(shells, ivec2(slot, 6), 0), c2 = texelFetch(shells, ivec2(slot, 7), 0);
    float up = c0.w, rise = c1.w, seed = fract(c1.x * 0.013 + c1.z * 0.017);
    if (c2.w <= 0.0 || up < 0.0 || up >= rise) return;
    // It burns out just before the break, or the whole tail would pile up into one white blot.
    float strength = c2.w * (1.0 - smoothstep(0.8, 0.98, up / rise));
    colour = c2.rgb;
    if (j == 0.0) {
      // The mortar flashes as the shell leaves it.
      float off = smoothstep(0.0, 0.14, up);
      a = b = climb(c0.xyz, c1.xyz, up / rise, seed);
      glow = vec2(mix(1.0, strength, off));
      wide = mix(16.0, 3.4, off); least = 2.6;
    } else if (j < TAIL) {
      vec2 then = max(up - vec2(j - 1.0, j) * 0.035, 0.0);
      a = climb(c0.xyz, c1.xyz, then.x / rise, seed);
      b = climb(c0.xyz, c1.xyz, then.y / rise, seed);
      glow = strength * exp(-vec2(j - 1.0, j) * 0.4);
      wide = 1.7; least = 1.5;
    } else {
      // Sparks fall off the comet: each is shed anew every 0.7 s.
      float i = j - TAIL, every = 0.7, first = (i + luck(i + seed)) / LOOSE * every, born = floor((up - first) / every) * every + first;
      if (born < 0.0) return;
      float age = up - born, before = max(age - 0.05, 0.0);
      vec3 start = climb(c0.xyz, c1.xyz, born / rise, seed), speed = vec3((luck(i + born) - 0.5) * 9.0, -3.0 - 6.0 * luck(i * 1.9 + born), (luck(i * 2.7 + born) - 0.5) * 9.0);
      a = start + speed * age - vec3(0.0, 4.9 * age * age, 0.0);
      b = start + speed * before - vec3(0.0, 4.9 * before * before, 0.0);
      glow = vec2(strength * pow(1.0 - age / every, 1.5) * (0.4 + luck(i + floor(up * 20.0))));
      colour = vec3(1.0, 0.7, 0.35);
      wide = 0.8; least = 1.3;
    }
  }
  vec4 pa = projectionMatrix * viewMatrix * vec4(a, 1.0), pb = projectionMatrix * viewMatrix * vec4(b, 1.0);
  if (max(glow.x, glow.y) < 0.004 || min(pa.w, pb.w) < 1.0) return;
  vec2 along = (pb.xy / pb.w - pa.xy / pa.w) * screen * 0.5;
  float run = length(along);
  along = run > 0.01 ? along / run : vec2(1.0, 0.0);
  gl_Position = mix(pa, pb, position.x);
  // Thinner than its least width it would flicker, so it is drawn that wide and as much fainter.
  float across = 0.25 * wide * screen.y * projectionMatrix[1][1] / gl_Position.w, thick = max(across, least * 0.5), end = position.x * 2.0 - 1.0;
  gl_Position.xy += (end * along + position.y * vec2(-along.y, along.x)) * thick / (screen * 0.5) * gl_Position.w;
  shape = vec3(end * (run * 0.5 + thick) / thick, position.y, run * 0.5 / thick);
  tint = vec4(colour, mix(glow.x, glow.y, position.x) * (least < 2.5 ? clamp(across / thick, 0.45, 1.0) : 1.0));
  #include <logdepthbuf_vertex>
}`;

const FRAGMENT = `#include <logdepthbuf_pars_fragment>
varying vec4 tint; varying vec3 shape;
void main() {
  #include <logdepthbuf_fragment>
  float d = length(vec2(max(abs(shape.x) - shape.z, 0.0), shape.y));
  // A white-hot core in a soft glow of the colour of the salt.
  float core = smoothstep(0.5, 0.05, d), a = tint.a * (core + 0.4 * pow(max(1.0 - d, 0.0), 2.0));
  if (a < 0.003) discard;
  gl_FragColor = vec4(mix(tint.rgb, vec3(1.0), core * 0.55), min(a, 1.0));
}`;

const HAZE_VERTEX = `#include <common>
#include <logdepthbuf_pars_vertex>
uniform highp sampler2D shells; uniform vec3 wind, airFireTint[4]; uniform vec4 airFire[4]; uniform float calm;
attribute vec2 id;
varying vec4 tint; varying vec3 place;
float luck(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
void main() {
  tint = vec4(0.0); place = vec3(position.xy, 0.0);
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  int slot = int(id.x);
  vec3 centre; float radius;
  if (id.y == 0.0) {
    vec4 s0 = texelFetch(shells, ivec2(slot, 0), 0), s1 = texelFetch(shells, ivec2(slot, 1), 0), s2 = texelFetch(shells, ivec2(slot, 2), 0), s4 = texelFetch(shells, ivec2(slot, 4), 0);
    float t = s0.w, size = s1.w, life = s2.w;
    if (t < 0.0 || t >= s4.y) return;
    // The flash of the break, small and nearly white, grows into the soft glow of the burning stars.
    float grown = log(1.0 + 7.0 * min(t, life)) / log(1.0 + 7.0 * life), flash = exp(-t / 0.08) * (1.0 - calm), burn = smoothstep(0.0, 0.15, t) * (1.0 - smoothstep(0.7, 1.05, t / life));
    centre = s0.xyz + wind * t;
    radius = size * (0.3 + 0.95 * grown) + 12.0;
    tint = vec4(mix(s1.rgb, vec3(1.0, 0.96, 0.88), flash * 0.75), flash * 0.95 + burn * 0.13);
  } else {
    vec4 m0 = texelFetch(shells, ivec2(slot, 8), 0), m1 = texelFetch(shells, ivec2(slot, 9), 0);
    float t = m0.w, size = m1.y, seed = m1.x + id.y * 0.37;
    if (t < 0.25 || t >= ${SMOKE}.0) return;
    // Smoke hangs where the stars burned: it swells, thins out, sinks a little and goes with the wind.
    centre = m0.xyz + wind * t + (vec3(luck(seed), luck(seed + 0.2), luck(seed + 0.4)) - 0.5) * size * (0.7 + 0.03 * t) - vec3(0.0, size * 0.1 + 0.5 * t, 0.0);
    radius = size * (0.5 + 0.04 * t);
    // It is seen by the light of the shells that burn near it, and faintly by the glow of the city.
    vec3 lit = vec3(0.035, 0.036, 0.045);
    if (airFire[0].w > 0.0) for (int i = 0; i < 4; i++) {
      vec3 to = airFire[i].xyz - centre;
      lit += airFireTint[i] * 0.5 / (1.0 + dot(to, to) / 22500.0);
    }
    tint = vec4(lit, smoothstep(0.25, 2.0, t) * pow(1.0 - t / ${SMOKE}.0, 1.5) * 0.26 * min(size / 70.0, 1.0));
    place.z = 1.0 + seed * 17.0;
  }
  vec4 eye = viewMatrix * vec4(centre, 1.0);
  // From within it would cover the whole picture for nothing.
  tint.a *= smoothstep(radius * 0.25, radius * 1.2, -eye.z);
  if (tint.a < 0.003) return;
  eye.xy += position.xy * radius;
  gl_Position = projectionMatrix * eye;
  #include <logdepthbuf_vertex>
}`;

const HAZE_FRAGMENT = `#include <logdepthbuf_pars_fragment>
varying vec4 tint; varying vec3 place;
float luck(vec2 p) { p = fract(p * vec2(0.1031, 0.103)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(luck(i), luck(i + vec2(1, 0)), f.x), mix(luck(i + vec2(0, 1)), luck(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  #include <logdepthbuf_fragment>
  float d = length(place.xy);
  if (place.z < 0.5) {
    // Light is added to what is behind it.
    gl_FragColor = vec4(tint.rgb * tint.a * max(exp(-d * d * 5.0) - 0.0067, 0.0), 0.0);
  } else {
    // Smoke hides a little of what is behind it: ragged at the edge, thick in the middle.
    float ragged = 0.6 * noise(place.xy * 2.2 + place.z) + 0.4 * noise(place.xy * 5.0 - place.z), a = tint.a * smoothstep(1.0, 0.15, d + (ragged - 0.5) * 0.9);
    gl_FragColor = vec4(tint.rgb * a, a);
  }
}`;

/** The fireworks over the squares `sites`. On a phone (`light`) every shell has fewer stars and shorter streaks. */
export class Salute {
  /** What the shaders are told: a column for every shell in the air. Rows 0 to 4 are a broken shell, 5 to 7 a rising one, 8 and 9 the smoke of one. */
  readonly data = new Float32Array(BURSTS * ROWS * 4);
  /** Sparks, and behind them the glow and the smoke. */
  readonly group = new THREE.Group();
  private map = new THREE.DataTexture(this.data, BURSTS, ROWS, THREE.RGBAFormat, THREE.FloatType);
  private sites: Sites;
  /** When the power was changed, and to what. */
  private past: [time: number, power: number][] = [];
  private seen = -1;
  private calm = { value: 0 };
  private firing = false;
  private sparks: THREE.InstancedBufferGeometry;
  /** Streaks of one broken shell. */
  private stars: number;

  constructor(sites: Sites, light = false) {
    this.sites = sites;
    const [arms, segs] = light ? [64, 5] : [144, 10];
    const stars = arms * (segs + 1);
    // Comets first, then shell after shell: only as many shells are drawn as are in the air.
    const id = new Float32Array((COMETS * COMET + BURSTS * stars) * 2);
    for (let i = 0; i < COMETS * COMET; i++) id.set([Math.floor(i / COMET), stars + (i % COMET)], i * 2);
    for (let i = 0; i < BURSTS * stars; i++) id.set([Math.floor(i / stars), i % stars], (COMETS * COMET + i) * 2);
    this.stars = stars;
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 0, 1, 0, 1, 1, 0], 3));
    geometry.setIndex([0, 1, 2, 2, 1, 3]);
    geometry.setAttribute('id', new THREE.InstancedBufferAttribute(id, 2));
    geometry.instanceCount = id.length / 2;
    const uniforms = { shells: { value: this.map }, screen: { value: new THREE.Vector2(1, 1) }, wind: { value: new THREE.Vector3(...WIND) }, calm: this.calm, airFire: air.airFire, airFireTint: air.airFireTint };
    const sparks = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX(arms, segs), fragmentShader: FRAGMENT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    sparks.onBeforeRender = renderer => void renderer.getDrawingBufferSize(uniforms.screen.value);
    this.sparks = geometry;

    // One square that faces the camera for the glow of every broken shell and for every puff of its smoke.
    const squares = new THREE.InstancedBufferGeometry();
    squares.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
    squares.setIndex([0, 1, 2, 2, 1, 3]);
    squares.setAttribute('id', new THREE.InstancedBufferAttribute(Float32Array.from({ length: BURSTS * (1 + PUFFS) * 2 }, (_, i) => (i % 2 ? (i >> 1) % (1 + PUFFS) : Math.floor((i >> 1) / (1 + PUFFS)))), 2));
    squares.instanceCount = BURSTS * (1 + PUFFS);
    // Colours come multiplied by their opacity: with none, light is only added; with some, smoke hides what is behind.
    const haze = new THREE.Mesh(squares, new THREE.ShaderMaterial({ uniforms, vertexShader: HAZE_VERTEX, fragmentShader: HAZE_FRAGMENT, transparent: true, depthWrite: false, premultipliedAlpha: true }));
    haze.renderOrder = 40;
    sparks.renderOrder = 41;
    for (const mesh of [haze, sparks]) mesh.frustumCulled = false;
    this.group.add(haze, sparks);
    this.on = false;
  }

  get on() {
    return this.firing;
  }

  /** Off, it still stands in the scene and draws nothing: so its shaders are made ready with the city and not in the first second of the year. */
  set on(firing: boolean) {
    this.firing = firing;
    for (const { geometry } of this.group.children as THREE.Mesh<THREE.InstancedBufferGeometry>[]) geometry.instanceCount = firing ? geometry.getAttribute('id').count : 0;
    if (!firing) this.dark();
  }

  /**
   * Tells the shader what is in the air at `time`, seconds of the hour. `calm` is for those who asked for less motion: nothing blinks.
   * The city is lit by the squares nearest to `eye`, the place that is looked at.
   */
  update(time: number, power: number, calm = false, eye = { x: 0, z: 0 }) {
    // A shell in the air keeps the power it was launched at, so turning the power never makes a burst appear or vanish in mid-air.
    if (time < this.seen || time - this.seen > 1) this.past = [];
    this.seen = time;
    if (this.past.at(-1)?.[1] !== power) this.past.push([time, power]);
    while (this.past.length > 1 && this.past[1][0] < time - KEEP) this.past.shift();
    const past = this.past;
    const then = (t: number) => past.reduce((was, [at, value]) => (at <= t ? value : was), past[0][1]);
    const { data } = this;
    const put = (row: number, slot: number, x: number, y: number, z: number, w: number) => {
      const i = (row * BURSTS + slot) * 4;
      [data[i], data[i + 1], data[i + 2], data[i + 3]] = [x, y, z, w];
    };
    let [broken, rising, smoking] = [0, 0, 0];
    const lit: { glow: number; flash: number; s: Shell }[] = [];
    this.calm.value = +calm;
    // The newest first: should the sky ever hold more than can be drawn, the oldest embers go.
    for (const s of shells(this.sites, time - KEEP, time + CLIMB, then).reverse()) {
      const age = time - s.t;
      if (age >= 0 && age < SMOKE && smoking < BURSTS) {
        put(8, smoking, ...s.at, age);
        put(9, smoking++, s.seed, s.size, 0, 0);
      }
      if (age >= 0 && age < s.lasts && broken < BURSTS) {
        put(0, broken, ...s.at, age);
        put(1, broken, ...s.colour, s.size);
        put(2, broken, ...s.second, s.life);
        put(3, broken, s.figure, s.trail, s.fall, calm ? s.flags & ~(CRACKLE | STROBE) : s.flags);
        put(4, broken++, s.seed, s.lasts, 0, 0);
        // The light it gives: a flash at the break, then steady while the stars burn; the embers of charcoal glow on a little.
        const big = (s.size / 100) ** 2;
        const flash = calm ? 0 : big * 2.5 * Math.exp(-age / 0.09);
        const glow = big * (smooth(age, 0, 0.1) * (1 - smooth(age / s.life, 0.75, 1.05)) + (s.trail > 0.3 ? 0.3 * Math.exp(-Math.max(age - s.life, 0) / s.trail) : 0));
        if (glow + flash > 0.01) lit.push({ glow, flash, s });
      } else if (age < 0 && time >= s.launched && s.comet && rising < COMETS) {
        put(5, rising, ...s.from, time - s.launched);
        put(6, rising, ...s.at, s.t - s.launched);
        put(7, rising++, 1, 0.82, 0.55, s.comet);
      }
    }
    this.light(lit, eye);
    for (let i = broken; i < BURSTS; i++) data[i * 4 + 3] = -1;
    for (let i = rising; i < COMETS; i++) data[(7 * BURSTS + i) * 4 + 3] = 0;
    for (let i = smoking; i < BURSTS; i++) data[(8 * BURSTS + i) * 4 + 3] = -1;
    this.map.needsUpdate = true;
    if (this.firing) this.sparks.instanceCount = COMETS * COMET + broken * this.stars;
    return { broken, rising };
  }

  /** Every square lights the city as one lamp, hung where its shells burn; the shader has room for four, so the nearest ones. */
  private light(lit: { glow: number; flash: number; s: Shell }[], eye: { x: number; z: number }) {
    this.dark();
    const squares = this.sites.map(([x, z]) => ({ far: Math.hypot(x - eye.x, z - eye.z), glow: 0, flash: 0, at: [0, 0, 0], steady: [0, 0, 0], white: [0, 0, 0] }));
    for (const { glow, flash, s } of lit) {
      const square = squares[s.site];
      const colour = s.flags & CHANGE && this.seen - s.t > s.life * 0.46 ? s.second : s.colour;
      square.glow += glow;
      square.flash += flash;
      for (let k = 0; k < 3; k++) {
        square.at[k] += s.at[k] * (glow + flash);
        square.steady[k] += colour[k] * glow;
        // The flash of the break is nearly white.
        square.white[k] += (colour[k] + ([1, 0.95, 0.85][k] - colour[k]) * 0.6) * flash;
      }
    }
    // One shell lights the city in full, but a sky full of fire not much more: the eye gets used to it, and the night stays a night.
    // The flashes have a limit of their own, higher up, so that every break is still seen to flash over a volley.
    const most = (x: number, limit: number) => (x ? 1 / (x ** 4 + limit ** 4) ** 0.25 : 0) * limit;
    squares.filter(q => q.glow + q.flash > 0).sort((a, b) => a.far - b.far).slice(0, 4).forEach((q, i) => {
      const [steady, flash] = [1.3 * most(1.3 * q.glow, 1.8), 1.15 * most(1.15 * q.flash, 3.4)];
      air.airFire.value.set([...q.at.map(v => v / (q.glow + q.flash)), REACH ** 2], i * 4);
      air.airFireTint.value.set(q.steady.map((v, k) => v * steady + q.white[k] * flash), i * 3);
    });
  }

  /** No light on the city: the show is over. */
  dark() {
    // An idle light has a reach, or the shader would divide by nothing; only the first says whether there is any light at all.
    air.airFire.value.fill(0).set([1], 7);
    air.airFire.value.set([1], 11);
    air.airFire.value.set([1], 15);
    air.airFireTint.value.fill(0);
  }
}
