import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AXLES } from '../models/axles.ts';
import type { Part } from '../models/many.ts';
import { HELM } from '../people/motions.ts';
import type { Car } from './cars.ts';

// The inside of a car: where its driver sits, the wheel in their hands, and windows one can look through. Cars made for this city have real glass and
// seats; the windows of all others are only painted dark, so they are opened here, and behind them stand simple seats.

/** The middle of the steering wheel: ahead of the middle of the car, above the ground and to the left, metres. */
export type Helm = [ahead: number, up: number, left: number];
const HELMS: Partial<Record<string, Helm>> = {
  cobalt: [0.5, 0.93, 0.35], gentra: [0.43, 0.9, 0.33], onix: [0.46, 0.9, 0.35], matiz: [0.43, 0.945, 0.33], spark: [0.32, 1.01, 0.34], tracker: [0.46, 1.03, 0.36], damas: [1.02, 1.17, 0.32], uaz452: [1.35, 1.5, 0.4],
  kamaz: [3.12, 1.98, 0.62], tanker: [3.09, 1.98, 0.62], tipper: [2.62, 1.66, 0.58], isuzu: [2.12, 1.6, 0.55], zil: [0.72, 1.78, 0.5], engine: [1.65, 1.93, 0.5], sprinter: [1.62, 1.48, 0.45], ambulance: [1.62, 1.48, 0.45],
};
/** Where it is in this model. Of most it is reckoned: from the front axle, and from the roof over the seats, under which a head has to fit. */
export function helmOf(model: string, size: Car['size'], parts: Part[]): Helm {
  const known = HELMS[model.split('-')[0]];
  if (known) return known;
  const ahead = 0.45 + ((AXLES[model]?.[0][0] ?? 1.32) - 1.32) / 2;
  return [ahead, (roofOver(parts, ahead - 0.55, 0.3) || size[1] - 0.06) - 0.5, size[2] / 5];
}
/** How high the highest surface over this place is, 0 when there is none. */
function roofOver(parts: Part[], x: number, z: number) {
  let roof = 0;
  for (const { geometry } of parts) {
    const p = geometry.getAttribute('position'), { index } = geometry, corner = (i: number) => index?.getX(i) ?? i;
    for (let i = 0; i + 2 < (index?.count ?? p.count); i += 3) {
      const [a, b, c] = [corner(i), corner(i + 1), corner(i + 2)], [ax, az, bx, bz, cx, cz] = [p.getX(a), p.getZ(a), p.getX(b), p.getZ(b), p.getX(c), p.getZ(c)];
      const all = (bx - ax) * (cz - az) - (cx - ax) * (bz - az), v = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / all, w = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / all;
      if (v >= 0 && w >= 0 && v + w <= 1) roof = Math.max(roof, p.getY(a) * (1 - v - w) + p.getY(b) * v + p.getY(c) * w);
    }
  }
  return roof;
}
/** From how bright to how bright a painted window is. Where the body is a part of its own no paint of it can be taken for glass. */
const [PANE, APART] = [0.03, 0.12], PANES: Partial<Record<string, [number, number]>> = { v2107: [0, 0.04], niva: [0, 0.045], sprinter: [0, 0.06], ambulance: [0, 0.06], tipper: [0.75, 2], engine: [0.15, 0.24] };
/** The part windows are painted on, and how bright people are seen in the cabin: painted windows darken them, real glass does so itself, more than an eye would; lorries have neither. */
const PAINTED = ['rest', 'PaletteMaterial001', 'blinn1SG'], LIGHT = { painted: 0.55, glass: 2.6, open: 1.1 };
/** What one has to know of a car to seat people in it: where its steering wheel is, whether it needs seats, whether there are some behind the first two, and how bright it is inside. */
export interface Cabin { helm: Helm; bare: boolean; behind: boolean; light: number }
/** Makes the cabin of a model ready for people: its windows can be looked through from now on. Null for what has no such place. `tint`: the name of the part that is the body alone. */
export function cabinOf(model: string, size: Car['size'] | undefined, parts: Part[], tint: string | null): Cabin | null {
  const painted = parts.find(p => PAINTED.includes(p.material.name)), glass = parts.filter(p => p.material.name === 'Glass'), lorry = !size;
  if (!HELMS[model] && !(size && (painted || glass.length))) return null;
  const all = size ?? [6, 2.8, 2.3], helm = helmOf(model, all, parts);
  if (painted) glazed(painted, model, all, helm, parts.some(p => p.material.name === tint));
  // Light enough to see who sits there.
  for (const { material } of glass) material.opacity = 0.6;
  return { helm, bare: !!painted, behind: !lorry && all[0] > 3.4, light: painted ? LIGHT.painted : glass.length ? LIGHT.glass : LIGHT.open };
}

const turn = new THREE.Matrix4();
/** The wheel lies in its plane with the middle at the origin: right, up, and towards the driver. */
const PLANE = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(Math.sin(HELM.leans), Math.cos(HELM.leans), 0), new THREE.Vector3(-Math.cos(HELM.leans), Math.sin(HELM.leans), 0));
/** Puts the steering wheel of a car that stands as `car` into `out`; `steer` from -1, all the way to the left, to 1. */
export const helmAt = (out: THREE.Matrix4, car: THREE.Matrix4, [x, y, z]: Helm, steer: number) =>
  out.makeTranslation(x, y, -z).premultiply(car).multiply(PLANE).multiply(turn.makeRotationZ(-steer * HELM.turns));
/** And the hips of whoever holds it, or of those in the other seats: `row` 0 in front, 1 behind, `side` -1 on the left, 1 on the right. */
export const seatAt = (out: THREE.Matrix4, car: THREE.Matrix4, [x, y, z]: Helm, row = 0, side = -1) =>
  out.makeTranslation(x - HELM.ahead - row * 0.86, y - HELM.up + row * 0.02, side * z).premultiply(car);

const DARK = new THREE.MeshStandardMaterial({ color: '#17181a', roughness: 0.6 });
export function steeringWheel(): Part[] {
  const spoke = (round: number) => new THREE.BoxGeometry(0.16, 0.032, 0.014).translate(0.09, 0, -0.008).rotateZ(round);
  const geometry = mergeGeometries([new THREE.TorusGeometry(HELM.radius, 0.0155, 6, 22), new THREE.CylinderGeometry(0.06, 0.07, 0.035, 10).rotateX(Math.PI / 2).translate(0, 0, -0.01), spoke(0), spoke(Math.PI), spoke(-Math.PI / 2)]);
  return [{ geometry, material: DARK }];
}
/** Seats for a car that has none: the middle is between the hips of those in front, one metre across is one between their middles. */
export function simpleSeats(): Part[] {
  const soft = (long: number, high: number, wide: number, x: number, y: number, z: number, lean = 0) => {
    const shape = new THREE.SphereGeometry(0.5, 8, 6), p = shape.getAttribute('position');
    // A ball pressed into the shape of a cushion.
    for (let i = 0; i < p.count; i++) p.setXYZ(i, ...([p.getX(i), p.getY(i), p.getZ(i)].map(v => (Math.sign(v) * Math.abs(v * 2) ** 0.55) / 2) as [number, number, number]));
    shape.computeVertexNormals();
    return shape.scale(long, high, wide).rotateZ(lean).translate(x, y, z);
  };
  const front = [-0.5, 0.5].flatMap(z => [soft(0.15, 0.66, 0.75, -0.21, 0.21, z, 0.32), soft(0.1, 0.16, 0.36, -0.35, 0.59, z, 0.2)]);
  return [{ geometry: mergeGeometries([...front, soft(0.16, 0.62, 2, -1.08, 0.2, 0, 0.35), soft(0.3, 0.2, 2, 0.6, 0.27, 0)]), material: new THREE.MeshStandardMaterial({ color: '#26282b', roughness: 0.9 }) }];
}

/**
 * Opens the painted windows of a car: what stands in the cabin is seen through them. Where the paint above the belt is as dark as glass the surface lies as
 * deep as the far side of the cabin for everybody else who is drawn, so that the driver and the seats stand before it.
 */
function glazed(part: Part, model: string, [long, high, wide]: Car['size'], [helm, rim]: Helm, apart: boolean) {
  const { material } = part, [least, most] = PANES[model] ?? [0, apart ? APART : PANE], before = material.onBeforeCompile, name = material.customProgramCacheKey();
  const [from, to] = [new THREE.Vector3(['tipper', 'engine'].includes(model) ? helm - 1.2 : -long / 2 + 0.4, rim - 0.5, -wide / 2 + 0.09), new THREE.Vector3(helm + 0.55, high - 0.07, wide / 2 - 0.09)];
  material.customProgramCacheKey = () => `${name} panes`;
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, { cabinFrom: { value: from }, cabinTo: { value: to }, pane: { value: new THREE.Vector4(rim - 0.15, most, helm + 0.8, wide / 2) }, least: { value: least } });
    shader.vertexShader = shader.vertexShader.replace('void main() {', 'varying vec3 vAt, vFrom;\nvoid main() {').replace('#include <project_vertex>', `#include <project_vertex>
      mat4 stands = modelMatrix;
      #ifdef USE_INSTANCING
        stands = modelMatrix * instanceMatrix;
      #endif
      vAt = position;
      vFrom = (cameraPosition - stands[3].xyz) * mat3(stands);`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt, vFrom;\nuniform vec3 cabinFrom, cabinTo;\nuniform vec4 pane;\nuniform float least;\nuniform mat4 projectionMatrix;').replace('#include <map_fragment>', `#include <map_fragment>
      #ifndef USE_LOGARITHMIC_DEPTH_BUFFER
        gl_FragDepth = gl_FragCoord.z;
      #endif
      float paint = dot(sampledDiffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
      if (vAt.y > pane.x && vAt.x < pane.z && abs(vAt.z) < pane.w && paint < pane.y && paint >= least) {
        if (least > 0.0) diffuseColor.rgb = vec3(0.01);
        vec3 ahead = normalize(vAt - vFrom), walls = mix(cabinFrom, cabinTo, step(0.0, ahead)) - vAt;
        vec3 far = walls / (ahead + step(abs(ahead), vec3(1e-5)) * 1e-5);
        float deep = max(0.0, min(far.x, min(far.y, far.z)));
        // Through the window on the other side one sees the day outside.
        vec3 out_ = vAt + ahead * deep;
        diffuseColor.rgb += step(far.y, deep) < 0.5 ? vec3(0.05, 0.055, 0.06) * smoothstep(pane.x + 0.02, pane.x + 0.1, out_.y) : vec3(0.0);
        vec4 there = projectionMatrix * vec4(-vViewPosition * (1.0 + deep / length(vViewPosition)), 1.0);
        #if defined(USE_LOGARITHMIC_DEPTH_BUFFER)
          gl_FragDepth = log2(1.0 + there.w) * logDepthBufFC * 0.5;
        #elif defined(USE_REVERSED_DEPTH_BUFFER)
          gl_FragDepth = there.z / there.w;
        #else
          gl_FragDepth = there.z / there.w * 0.5 + 0.5;
        #endif
      }`);
  };
}
