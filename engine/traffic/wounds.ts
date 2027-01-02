import * as THREE from 'three';
import type { Part } from '../models/many.ts';
import { DENTS, SCAR, unhurt } from './crash.ts';

// How dents look. Every car has one number, `hurt`: the line of a small picture that holds its dents, 0 for a whole one. The video card presses the
// metal in towards where the blow went, creases it, scratches the paint, cracks the glass and puts out a lamp that was hit.

/** So many hurt cars are remembered at once; who was hurt longest ago is made whole for a new one, far away first. */
const MOST = 64;

export class Wounds {
  private lines = new Map<number, number>();
  private numbers = new Float32Array(MOST * DENTS * SCAR);
  readonly picture: THREE.DataTexture;
  constructor() {
    this.picture = new THREE.DataTexture(this.numbers, (DENTS * SCAR) / 4, MOST, THREE.RGBAFormat, THREE.FloatType);
    this.picture.needsUpdate = true;
  }
  /** The line of this car, 0 when nothing has happened to it. */
  of(car: number) {
    return this.lines.get(car) ?? 0;
  }
  /** Its dents, to be changed: a new line when it has none yet. */
  open(car: number): Float32Array {
    let line = this.lines.get(car);
    if (!line) {
      // The first line stays empty: it is for those who are whole.
      line = this.lines.size + 1 < MOST ? this.lines.size + 1 : this.oldest();
      this.lines.set(car, line);
      this.at(line).set(unhurt());
    }
    this.picture.needsUpdate = true;
    return this.at(line);
  }
  /** Made whole again. */
  mend(car: number) {
    const line = this.lines.get(car);
    if (!line) return;
    this.at(line).fill(0);
    this.picture.needsUpdate = true;
  }
  private at = (line: number) => this.numbers.subarray(line * DENTS * SCAR, (line + 1) * DENTS * SCAR);
  private oldest() {
    const [car, line] = [...this.lines].find(([name]) => name !== OWN)!;
    this.lines.delete(car);
    return line;
  }
}
/** The car of the visitor. Those of the traffic go by their rank, and those that stand by the place where they stood first. */
export const OWN = -1;
export const wounds = new Wounds();

const FOLD = (wheels: boolean) => `
attribute float hurt;
uniform sampler2D wounds;
varying float vHurt;
varying vec3 vPlace;
vec3 fold() {
  vec3 shift = vec3(0.0);
  vHurt = 0.0;
  vPlace = position;
  if (hurt < 0.5${wheels ? ' || wheel > 0.5' : ''}) return shift;
  for (int i = 0; i < ${DENTS}; i++) {
    vec4 dent = texelFetch(wounds, ivec2(i * 2, int(hurt + 0.5)), 0);
    if (dent.w < 0.001) continue;
    vec4 way = texelFetch(wounds, ivec2(i * 2 + 1, int(hurt + 0.5)), 0);
    vec3 to = position - dent.xyz;
    to.y *= 0.7;
    float near = 1.0 - length(to) / (0.3 + dent.w * 2.2);
    if (near <= 0.0) continue;
    float crease = 0.75 + 0.5 * abs(fract(position.x * 2.9 + position.z * 3.7 + way.z) - 0.5) - 0.5 * abs(fract(position.y * 4.3 - position.z * 2.3) - 0.5);
    shift += vec3(way.x, -0.15, way.y) * dent.w * smoothstep(0.0, 0.8, near) * crease;
    vHurt = max(vHurt, smoothstep(0.0, 0.7, near) * min(1.0, 0.25 + dent.w * 5.0));
  }
  return shift;
}`;
// Crumpled metal is flat pieces with sharp edges between them: folds in four directions, each finer than the one before.
const SHOWN = `
varying float vHurt;
varying vec3 vPlace;
float speck(vec2 at) { return fract(sin(dot(floor(at), vec2(12.9898, 78.233))) * 43758.5453); }
const mat4x3 FOLDS = mat4x3(2.1, 1.3, 1.9, -1.7, 2.9, 2.3, 3.7, -3.1, 4.3, -6.3, 5.1, 7.9);
vec4 folds(vec3 p) { return abs(fract(p * FOLDS) - 0.5); }`;
const BENT = `
{
  vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), px = dFdx(vPlace), py = dFdy(vPlace);
  if (vHurt > 0.01) {
    // First as the pressed in metal lies now, then the folds.
    vec3 lies = cross(sx, sy);
    lies *= dot(lies, normal) < 0.0 ? -1.0 : 1.0;
    normal = normalize(mix(normal, normalize(lies), smoothstep(0.05, 0.5, vHurt) * 0.8));
    vec3 rise = FOLDS * (sign(fract(vPlace * FOLDS) - 0.5) * vec4(0.1, 0.07, 0.045, 0.024) * vHurt);
    vec3 a = cross(sy, normal), b = cross(normal, sx);
    float area = dot(sx, a);
    normal = normalize(abs(area) * normal - sign(area) * (dot(rise, px) * a + dot(rise, py) * b));
  }
}`;
const LOOKS: Record<string, string> = {
  // Cracks run out from where it was hit.
  Glass: `if (vHurt > 0.05) {
    float web = smoothstep(0.93, 1.0, max(abs(sin(vPlace.y * 23.0 + vPlace.z * 17.0 + sin(vPlace.x * 9.0) * 2.0)), abs(sin(vPlace.x * 19.0 - vPlace.y * 21.0 + sin(vPlace.z * 11.0) * 2.0))));
    diffuseColor = mix(diffuseColor, vec4(0.86, 0.9, 0.91, 0.85), web * smoothstep(0.1, 0.5, vHurt));
  }`,
  // The paint comes off in strokes along the side and breaks along the folds; where it was hit hardest a piece is gone and one looks into the dark.
  '': `if (vHurt > 0.02) {
    vec4 at = folds(vPlace);
    float edge = smoothstep(0.48, 0.499, max(at.x, at.y)) * smoothstep(0.3, 0.7, vHurt) * step(0.4, speck(vPlace.xy * 14.0 + vPlace.z * 9.0)) * 0.6;
    float along = vPlace.x + vPlace.z, luck = speck(vec2(vPlace.y * 150.0 + sin(along * 3.0) * 2.0, 1.0));
    float bare = smoothstep(0.35, 0.8, vHurt) * smoothstep(0.0, 0.5, sin(along * (4.0 + luck * 9.0) + luck * 40.0)) * luck;
    float gone = smoothstep(0.86, 0.95, vHurt) * step(0.34, at.y + 0.12 * at.w) * step(at.x + 0.3 * at.z, 0.24);
    diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - 0.35 * vHurt), vec3(0.3, 0.31, 0.32), max(edge, bare * 0.7));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.015), gone);
  }`,
};

/** The same part, but it can be dented. `hurt` of every car comes with it. */
export function dentable(part: Part, wheels: boolean): Part {
  const { material } = part, before = material.onBeforeCompile, name = material.customProgramCacheKey();
  material.customProgramCacheKey = () => `${name} dents`;
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.uniforms.wounds = { value: wounds.picture };
    shader.vertexShader = shader.vertexShader.replace('void main() {', `${FOLD(wheels)}\nvoid main() {`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += fold();');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>${SHOWN}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>${BENT}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${LOOKS[material.name] ?? LOOKS['']}`);
  };
  return part;
}
/** For lamps: those that were hit go out. */
export const BROKEN = {
  common: `
attribute float hurt;
uniform sampler2D wounds;
bool broken() {
  if (hurt < 0.5) return false;
  for (int i = 0; i < ${DENTS}; i++) {
    vec4 dent = texelFetch(wounds, ivec2(i * 2, int(hurt + 0.5)), 0);
    if (dent.w > 0.07 && distance(position.xz, dent.xz) < 0.15 + dent.w * 1.6) return true;
  }
  return false;
}`,
  vertex: 'if (broken()) transformed *= 0.0;',
};
