import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, part } from '../models/models.ts';
import { CYCLE, GREEN, WALK_AFTER, WALK_BEFORE, YELLOW } from './lights.ts';

// The posts of the traffic lights, after photographs of those put up in Tashkent since 2025: galvanised, with an arm over the lanes, black heads in a white
// frame and a board that counts the seconds. The lamps and the figures are drawn by the video card from the clock of the city, so thousands of them cost nothing.

/** How far the arms reach over the road, metres to the left; below nought to the right, for posts between the carriageways. */
export const REACHES = [3.6, 5.6, 8.2, -3.6, -5.6, -8.2] as const;
const [ZINC, BLACK, WHITE] = ['#aeb5b9', '#15171a', '#e9ecee'];
/** Heights of the arm and of the middle of the low head. */
const [ARM, LOW] = [5.3, 3.1];
/** The post and the arm stand behind what hangs on them. */
const BEHIND = 0.2;
/** Heads over the road, from the post outwards: the far one always, a second one over wide roads. */
const heads = (reach: number) => (Math.abs(reach) > 7 ? [reach * 0.45, reach] : [reach]);
/** The board with the seconds hangs a little inwards from the far head. */
const board = (reach: number) => reach - Math.sign(reach) * 1.25;
const rod = (from: [number, number], to: [number, number], thick: number) => {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]], long = Math.hypot(dx, dy);
  return new THREE.CylinderGeometry(thick, thick, long, 7, 1, true).rotateZ(-Math.atan2(dx, dy)).translate((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, BEHIND);
};
/** A black head of `lenses` with a hood over each. Its face looks towards -z. */
function head(x: number, y: number, lenses: number, framed: boolean) {
  const high = lenses * 0.35 + 0.04, shape = (out: number) => {
    const s = new THREE.Shape(), [w, h, r] = [0.2 + out, high / 2 + (framed ? 0.1 : 0) + out, framed ? 0.2 + out : 0.05];
    s.moveTo(-w + r, -h).lineTo(w - r, -h).quadraticCurveTo(w, -h, w, -h + r).lineTo(w, h - r).quadraticCurveTo(w, h, w - r, h).lineTo(-w + r, h).quadraticCurveTo(-w, h, -w, h - r).lineTo(-w, -h + r).quadraticCurveTo(-w, -h, -w + r, -h);
    return s;
  };
  const plate = (out: number, z: number, deep: number, css: string) => part(new THREE.ExtrudeGeometry(shape(out), { depth: deep, bevelEnabled: false, curveSegments: 4 }).translate(x, y, z), css);
  return [
    ...(framed ? [plate(0.025, 0.03, 0.02, WHITE)] : []), plate(0, 0, 0.03, BLACK), part(box(0.34, high, 0.2, x, y, 0.1), BLACK),
    // A hood is half a tube, longer above than below.
    ...Array.from({ length: lenses }, (_, i) => {
      const hood = new THREE.CylinderGeometry(0.165, 0.165, 0.26, 10, 1, true, -1.9, 3.8).rotateX(-Math.PI / 2), p = hood.getAttribute('position');
      for (let k = 0; k < p.count; k++) if (p.getZ(k) < 0) p.setZ(k, p.getZ(k) + 0.14 * (1 - (p.getY(k) + 0.165) / 0.33));
      const inner = hood.clone(), { index } = inner;
      for (let k = 0; index && k < index.count; k += 3) { const a = index.getX(k); index.setX(k, index.getX(k + 1)); index.setX(k + 1, a); }
      inner.computeVertexNormals();
      return [hood, inner].map(g => part(g.translate(x, y + ((lenses - 1) / 2 - i) * 0.35, -0.13), BLACK));
    }).flat(),
  ];
}
/** Post at the origin with the arm over the road towards +x; the lamps look towards -z. */
export const signalPost = (reach: number) =>
  mergeGeometries([
    part(new THREE.CylinderGeometry(0.085, 0.12, 6.2, 8).translate(0, 3.1, BEHIND + 0.08), ZINC), part(new THREE.CylinderGeometry(0.24, 0.24, 0.05, 8).translate(0, 0.03, BEHIND + 0.08), ZINC),
    part(rod([0, ARM], [reach, ARM], 0.055), ZINC), part(rod([0, 6.05], [reach * 0.8, 5.95], 0.045), ZINC), part(rod([0, 6.1], [reach * 0.55, ARM], 0.012), ZINC),
    ...heads(reach).flatMap(x => head(x, ARM, 3, true)), ...head(0, LOW, 3, false),
    part(box(0.8, 0.66, 0.09, board(reach), ARM, 0.02), BLACK), part(box(0.8, 0.02, 0.24, board(reach), ARM + 0.34, -0.13), BLACK), ...[-0.4, 0.4].map(d => part(box(0.02, 0.5, 0.16, board(reach) + d, ARM + 0.08, -0.1), BLACK)),
    // The sensor that counts the cars.
    part(box(0.13, 0.13, 0.2, reach - Math.sign(reach) * 0.55, ARM + 0.02, -0.12), WHITE),
  ]);
/** For those on foot: two sections on a low post. */
export const walkPost = () => mergeGeometries([part(new THREE.CylinderGeometry(0.05, 0.06, 2.9, 7).translate(0, 1.45, 0.25), ZINC), ...head(0, 2.45, 2, false)]);

/** What the patches of a head are, as the video card knows them. */
const PART = { red: 0, yellow: 1, green: 2, tens: 3, ones: 4, upper: 5, lower: 6 } as const;
/** A flat patch that looks towards -z, its middle at x, y, z. */
function patch(part: keyof typeof PART, x: number, y: number, z: number, wide: number, high = wide) {
  const shape = new THREE.PlaneGeometry(wide, high).rotateY(Math.PI).translate(x, y, z), uv = shape.getAttribute('uv');
  shape.setAttribute('tile', new THREE.BufferAttribute(new Float32Array(Array.from({ length: uv.count }, (_, i) => [uv.getX(i) * 2 - 1, uv.getY(i) * 2 - 1, PART[part]]).flat()), 3));
  return shape;
}
/** The three lenses of a head whose middle is at x, y. */
const lenses = (x: number, y: number) => (['red', 'yellow', 'green'] as const).map((kind, i) => patch(kind, x, y + 0.35 - i * 0.35, -0.005, 0.3));
/** Everything on such a post that shines. */
export const lampsOfPost = (reach: number) =>
  mergeGeometries([...heads(reach).flatMap(x => lenses(x, ARM)), ...lenses(0, LOW), patch('tens', board(reach) + 0.175, ARM, -0.03, 0.27, 0.5), patch('ones', board(reach) - 0.175, ARM, -0.03, 0.27, 0.5)]);
/** Above who stands or the seconds left to walk, below who walks or the seconds left to wait. */
export const lampsOfWalk = () => mergeGeometries([patch('upper', 0, 2.45 + 0.175, -0.005, 0.3), patch('lower', 0, 2.45 - 0.175, -0.005, 0.3)]);

/** Lit by `clock`, seconds of the day; each post brings its own `green`, the second of the cycle at which its road gets green. */
export function lampLook(clock: { value: number }) {
  const look = new THREE.MeshBasicMaterial({ toneMapped: false });
  look.onBeforeCompile = shader => {
    shader.uniforms.clock = clock;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 tile;\nattribute float green;\nvarying vec3 vTile;\nvarying float vGreen;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTile = tile;\nvGreen = green;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vTile;
varying float vGreen;
uniform float clock;
const int BARS[10] = int[10](63, 6, 91, 79, 102, 109, 125, 7, 127, 111);
/** How much of a bar of a figure lies here: the seven bars from the top one round to the left, the middle one last. */
float bar(vec2 p, vec2 a, vec2 b) { vec2 to = b - a; float along = clamp(dot(p - a, to) / dot(to, to), 0.06, 0.94); return 1.0 - smoothstep(0.13, 0.2, length(p - a - to * along)); }
float figure(vec2 p, int n) {
  p *= vec2(1.0, 1.8);
  vec2 a = vec2(-0.7, 1.5), b = vec2(0.7, 1.5), c = vec2(0.7, 0.0), d = vec2(0.7, -1.5), e = vec2(-0.7, -1.5), f = vec2(-0.7, 0.0);
  int on = BARS[n];
  float ink = 0.0;
  if ((on & 1) != 0) ink = max(ink, bar(p, a, b));
  if ((on & 2) != 0) ink = max(ink, bar(p, b, c));
  if ((on & 4) != 0) ink = max(ink, bar(p, c, d));
  if ((on & 8) != 0) ink = max(ink, bar(p, d, e));
  if ((on & 16) != 0) ink = max(ink, bar(p, e, f));
  if ((on & 32) != 0) ink = max(ink, bar(p, f, a));
  if ((on & 64) != 0) ink = max(ink, bar(p, f, c));
  return ink;
}
float limb(vec2 p, vec2 a, vec2 b, float thick) { vec2 to = b - a; return 1.0 - smoothstep(thick, thick + 0.08, length(p - a - to * clamp(dot(p - a, to) / dot(to, to), 0.0, 1.0))); }
/** A little man who stands, or who walks with legs that move. */
float man(vec2 p, float stride) {
  float ink = 1.0 - smoothstep(0.17, 0.24, length(p - vec2(0.0, 0.66)));
  ink = max(ink, limb(p, vec2(0.0, 0.3), vec2(0.0, -0.08), 0.13));
  for (float side = -1.0; side < 2.0; side += 2.0) {
    ink = max(ink, limb(p, vec2(side * 0.06, -0.12), vec2(side * (0.1 + 0.34 * stride), -0.86), 0.07));
    vec2 elbow = vec2(side * (0.25 + 0.1 * stride), 0.08);
    ink = max(ink, max(limb(p, vec2(side * 0.13, 0.33), elbow, 0.05), limb(p, elbow, vec2(side * 0.27 + 0.2 * stride, -0.16 + 0.1 * stride), 0.05)));
  }
  return ink;
}`).replace('#include <color_fragment>', `#include <color_fragment>
{
  const vec3 RED_ = vec3(1.0, 0.1, 0.07), YELLOW_ = vec3(1.0, 0.62, 0.0), GREEN_ = vec3(0.08, 0.9, 0.42), OFF = vec3(0.012);
  float t = mod(clock - vGreen, ${CYCLE}.0);
  bool go = t < ${GREEN}.0, soon = !go && t < ${GREEN + YELLOW}.0;
  vec3 shines = go ? GREEN_ : soon ? YELLOW_ : RED_;
  float left = ceil((go ? ${GREEN}.0 : soon ? ${GREEN + YELLOW}.0 : ${CYCLE}.0) - t);
  int part = int(vTile.z + 0.5);
  vec2 p = vTile.xy;
  vec3 colour = OFF;
  if (part < 3) {
    float far = length(p);
    if (far > 1.0) discard;
    bool on = part == (go ? 2 : soon ? 1 : 0);
    vec3 glass = part == 0 ? RED_ : part == 1 ? YELLOW_ : GREEN_;
    // Rows of small diodes behind the glass, a little dimmer towards the rim.
    vec2 dot_ = fract(p * 5.5) - 0.5;
    float grain = mix(1.0, 1.25 - dot(dot_, dot_) * 2.4, clamp(1.5 - fwidth(p.x) * 9.0, 0.0, 1.0));
    colour = on ? shines * grain * (1.08 - 0.35 * far * far) : glass * 0.05 + 0.01;
  } else if (part < 5) {
    int n = int(left);
    n = part == 3 ? n / 10 : n % 10;
    colour = mix(OFF, shines, part == 3 && n == 0 ? 0.0 : figure(p, n));
  } else {
    // On foot one goes while the cars stand, and the last seconds blink.
    float from = ${GREEN + YELLOW + WALK_AFTER}.0, to = ${CYCLE - WALK_BEFORE}.0;
    bool walk = t >= from && t < to;
    float rest = ceil(walk ? to - t : t < from ? from - t : ${CYCLE}.0 - t + from);
    bool blink = walk && rest < 5.0 && fract(t * 1.5) > 0.5;
    int n = int(rest);
    // Two figures side by side on one round glass.
    float count = figure(vec2((abs(p.x) - 0.4) * 3.0 * sign(p.x), p.y * 1.75), p.x < 0.0 ? n / 10 : n % 10) * (p.x < 0.0 && n < 10 ? 0.0 : 1.0);
    if (length(p) > 1.0) discard;
    if (part == 5) colour = walk ? mix(OFF, GREEN_, count) : mix(OFF, RED_, man(p * 1.15, 0.0));
    else colour = walk ? mix(OFF, GREEN_, blink ? 0.0 : man(p * 1.15, 0.55 + 0.45 * sin(clock * 7.0))) : mix(OFF, RED_, count);
  }
  diffuseColor.rgb = colour;
}`);
  };
  return look;
}
