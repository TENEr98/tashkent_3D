import * as THREE from 'three';
import { city } from '../city.ts';
import { KINDS, type TreeKind } from './planting.ts';

/** Of each kind: two colours of dry leaves, and how light the green ones are in the pictures. Who has no dry ones is green all year. */
const LEAVES: Record<TreeKind, { dry?: [string, string]; light: number }> = {
  plane: { dry: ['#a98d45', '#80552f'], light: 0.169 },
  poplar: { dry: ['#cfae3a', '#a8923c'], light: 0.125 },
  elm: { dry: ['#b3a047', '#85783c'], light: 0.118 },
  apricot: { dry: ['#cf9038', '#b65a34'], light: 0.158 },
  spruce: { light: 0.087 },
  maple: { dry: ['#d29a35', '#b34f2b'], light: 0.156 },
};
/** The year of a tree of which the city says nothing, see Greenery. */
const YEAR = [3.5, 4.4, 9.9, 11, 10.5, 11.7];
const { smoothstep } = THREE.MathUtils;

/** Colours of dry leaves for the shader, two of each kind, brighter by as much as green leaves are dark. */
export const dryLeaves = () => KINDS.flatMap(k => (LEAVES[k].dry ?? ['#fff', '#fff']).map(c => new THREE.Color(c).multiplyScalar(1 / LEAVES[k].light)));

/** Counted from 1, with its days as a share. */
export const monthOf = (date: string) => Number(date.slice(5, 7)) + (Number(date.slice(8, 10)) - 1) / 31;

/** For every kind: share of twigs with leaves, share of those that have turned (up to 2: all are old and brown), how young the leaves are, share in blossom. `date` as 2026-12-31. */
export function season(date: string): THREE.Vector4[] {
  const month = monthOf(date);
  return KINDS.map(kind => {
    if (!LEAVES[kind].dry) return new THREE.Vector4(1, 0, 0, 0);
    const [bud, out, turn, turned, fall, fallen] = city.trees?.year[kind] ?? YEAR;
    const [opens, open, sheds, shed] = city.trees?.blossom?.[kind] ?? [99, 99, 99, 99];
    return new THREE.Vector4(
      smoothstep(month, bud, out) * (1 - smoothstep(month, fall, fallen)),
      month < bud ? 2 : smoothstep(month, turn, turned) + smoothstep(month, turned, turned + 0.8),
      1 - smoothstep(month, out, out + 1.3),
      smoothstep(month, opens, open) * (1 - smoothstep(month, sheds, shed)),
    );
  });
}

/** How thick the leaves of every kind lie on the ground, 0 to 1. They begin to fall as soon as they turn; from the end of November the yard
 * keepers rake them away, and by the middle of winter they are gone. */
export const fallen = (date: string) => KINDS.map(kind => {
  const at = monthOf(date), [, , turn, , , bare] = city.trees?.year[kind] ?? YEAR;
  const month = at < 6 ? at + 12 : at;
  return LEAVES[kind].dry ? (1 - Math.exp(-3.4 * smoothstep(month, turn, bare))) * (1 - smoothstep(month, bare, bare + 1.3)) * (1 - 0.85 * smoothstep(month, 11.8, 12.5)) : 0;
});
/** What covers a lawn and ground that nobody waters. */
export function grass(date: string): [lawn: THREE.Color, wild: THREE.Color] {
  const rows = city.trees?.grass ?? [[3.5, '#b5a67c', '#b4bda0'], [4.5, '#a9c987', '#b4bda0'], [10.5, '#a9c987', '#b4bda0'], [11.5, '#b5a67c', '#b4bda0']];
  // The year goes round: after the last comes the first.
  const month = monthOf(date), next = Math.max(0, rows.findIndex(([m]) => m > month));
  const [a, b] = [rows.at(next - 1)!, rows[next]];
  const [length, gone] = [b[0] - a[0], month - a[0]].map(v => (v + 12) % 12);
  return [1, 2].map(i => new THREE.Color(a[i]).lerp(new THREE.Color(b[i]), gone / length)) as [THREE.Color, THREE.Color];
}

// ---------- shaders ----------

/** The far trees are pictures of the simple models, taken from so many sides and at so many slopes. */
export const SIDES = 8;
export const SLOPES = 4;
const SLOPE = (25 * Math.PI) / 180;
/** Pictures of three trees lie side by side. */
export const ACROSS = 3;

const COMMON = `
  uniform vec4 season[6];
  /** Which of the pictures: bark, a twig with leaves, a bare one, one in blossom; -1 for a bare twig that is one too many. */
  float layerOf(vec4 leaf, float share) {
    if (leaf.x < 5.5) return leaf.x;
    vec4 now = season[int(leaf.x) - 6];
    float luck = leaf.z / 256.0;
    if (now.w > 0.0 && fract(luck * 7.13) < now.w) return 16.0;
    return luck < now.x ? leaf.x : fract(luck * 3.77) < share ? leaf.x + 6.0 : -1.0;
  }`;
const PAINT = `
  /** Bare twigs, and the same with needles: finer than a point of the screen from a little way off. */
  bool isBare(float layer) { return layer > 11.5 && layer != 16.0; }
  bool isThin(float layer) { return isBare(layer) || layer == ${6 + KINDS.indexOf('spruce')}.0; }
  uniform mediump sampler2DArray pictures;
  uniform vec4 season[6];
  uniform vec3 dry[12];
  uniform float snow;
  /** Colour of bark or leaves at this time of the year. \`up\`: how much the surface looks to the sky. */
  vec3 paint(vec3 colour, float layer, float sky, float luck, float up) {
    int kind = int(mod(layer, 6.0) + 0.5);
    if (layer < 5.5) {
      // Thin branches are smoother and paler, those of a plane nearly white.
      colour *= kind == 0 ? mix(vec3(0.86), vec3(1.5, 1.44, 1.3), luck) : mix(vec3(1.0), vec3(1.12), luck);
    } else if (layer < 11.5) {
      vec4 now = season[kind];
      float light = dot(colour, vec3(0.28, 0.62, 0.1));
      float mine = fract(luck * 13.7);
      float old = clamp(now.y - 1.0, 0.0, 1.0);
      vec3 gone = mix(dry[kind * 2], dry[kind * 2 + 1], max(fract(luck * 31.1), old)) * light * (1.0 - 0.35 * old);
      colour *= mix(vec3(1.0), vec3(1.5, 1.35, 0.75), now.z);
      colour = mix(colour, gone, smoothstep(0.0, 0.35, now.y * 1.35 - mine));
    } else if (layer != 16.0) colour *= 0.72;
    float lies = layer < 5.5 ? smoothstep(0.25, 0.7, up) : smoothstep(0.25, 0.8, up * 0.5 + sky * 0.5) * (layer > 11.5 ? 0.45 : 0.85);
    return mix(colour, vec3(0.82, 0.86, 0.92), snow * lies);
  }`;
/** Bends with the real wind: the trunk as a whole, branches the more the further out, twigs tremble. */
const WIND = `
  uniform float time;
  uniform vec2 breeze;
  vec3 windAt(vec3 p, vec3 foot, float tall, float tremble, float luck) {
    float force = length(breeze);
    vec3 away = p - foot;
    float gust = sin(time * 1.1 + foot.x * 0.05 + foot.z * 0.04) + 0.4 * sin(time * 2.7 + foot.x * 0.11);
    float high = clamp(away.y / tall, 0.0, 1.0);
    vec3 push = vec3(breeze.x, 0.0, breeze.y) * (0.45 + 0.45 * gust) * high * high * tall * 0.55;
    float reach = length(away.xz);
    push += force * reach * high * 0.45 * vec3(sin(time * 1.7 + dot(p, vec3(0.31, 0.2, 0.17))), 0.6 * sin(time * 2.1 + dot(p, vec3(0.23, 0.33, 0.29))), sin(time * 1.9 + dot(p, vec3(0.19, 0.24, 0.35))));
    return push + tremble * (0.015 + force * 0.7) * vec3(sin(time * 7.0 + luck * 50.0), sin(time * 6.1 + luck * 90.0), sin(time * 8.3 + luck * 70.0));
  }`;
const DITHER = 'float ditherAt(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }';
/** How much lighter the leaves of each kind, and bare twigs, have to be in the simple models and in the pictures to look as they do close by, where a crown throws shadows on itself: measured side by side, with the sun before and behind the viewer. */
const TONES = `
  const float SIMPLE[6] = float[6](0.65, 0.55, 0.72, 0.89, 0.82, 0.73);
  const float CARD[6] = float[6](1.0, 0.95, 1.2, 1.12, 1.75, 1.05);
  const float BARE_SIMPLE = 0.81, BARE_CARD = 1.5;`;
/** Depth is written by vertices, not by every pixel: triangles are small, and hidden leaves need not be drawn. */
const DEPTH = `#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
  if (vIsPerspective > 0.5) gl_Position.z = (log2(max(1e-6, vFragDepth)) * logDepthBufFC - 1.0) * gl_Position.w;
#endif`;

/** Everything a tree of the near and the middle distance needs to know about itself. */
const MODEL_PARS = `
  ${COMMON}
  ${WIND}
  uniform vec3 eye, sunWay;
  uniform float near, reach;
  attribute vec4 leaf;
  varying vec4 vTwig;
  varying vec2 vPicture, vShow;`;
/** The same with twigs: a tree close by, one further off, and a bush or a vine, which is the same from everywhere. */
type Step = 'full' | 'simple' | 'bush';
const modelPlace = (step: Step) => `
  ${step === 'bush' ? `
  #ifdef USE_INSTANCING
    vec4 placed = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
    vec3 mine = vec3(fract(instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.61), 3.0, 0.0);
  #else
    vec4 placed = modelMatrix * vec4(transformed, 1.0);
    vec3 mine = vec3(0.5, 3.0, 0.0);
  #endif
  vec3 foot = vec3(placed.x, 0.0, placed.z);` : `
  vec4 placed = batchingMatrix * vec4(transformed, 1.0);
  vec3 mine = getBatchingColor(getIndirectIndex(gl_DrawID)).xyz;
  vec3 foot = batchingMatrix[3].xyz;`}
  placed.xyz += windAt(placed.xyz, foot, mine.y, leaf.x > 5.5 ? leaf.w / 255.0 : 0.0, leaf.z / 255.0);
  vTwig = vec4(layerOf(leaf, ${step === 'full' ? '0.6' : '1.0'}), leaf.y / 255.0, leaf.z / 255.0, mine.x);
  vPicture = uv;
  float away = distance(eye, foot + vec3(0.0, mine.y * 0.5, 0.0));
  vShow = vec2(smoothstep(0.82, 1.0, away / near), smoothstep(0.85, 1.0, away / (reach * (mine.y * 0.6 + 7.0))));
  vec4 mvPosition = viewMatrix * placed;
  gl_Position = projectionMatrix * mvPosition;`;
/** From the full model to the simple one twig after twig goes over, from 0 to 1, each with its own luck: a whole crown in dots would look like a grid. */
const GOING = 'clamp((vShow.x * 1.3 - vTwig.z) / 0.3, 0.0, 1.0)';
/** Whom the vertices leave out as a whole, and the dots that are left out where one step fades into the next. */
const HIDDEN = { full: `${GOING} >= 1.0`, simple: `${GOING} <= 0.0 || vShow.y >= 1.0`, bush: 'false' };
const FADED = { full: `dither <= ${GOING}`, simple: `dither > ${GOING} || dither <= vShow.y`, bush: 'false' };
const CLIPPED = 'gl_Position = vec4(2.0, 2.0, 2.0, 1.0);';
/** A map of shadows that reaches further than this from its middle, metres, is too coarse for single twigs. */
export const SHARP = 100;

/** A far tree: a card that turns to whoever looks, upright, with its foot on the ground. Six corners: below the foot, at it, the top. */
const CARD_PARS = `
  ${WIND}
  uniform vec3 eye;
  uniform float near, reach;
  uniform vec3 shapes[18];
  attribute vec4 spot;
  attribute vec4 look;
  varying vec2 vPlane, vShow;
  flat varying vec4 vRows, vTile;
  flat varying vec3 vTo, vShape;
  varying float vSeed;
  /** Lowest and highest line of a picture taken at a slope. */
  vec2 rows(vec3 shape, float slope) {
    return vec2(min(0.0, shape.z * cos(slope) - shape.x * sin(slope)) - shape.y * 0.012, shape.y * cos(slope) + shape.x * (1.0 - cos(slope)) + shape.y * 0.012);
  }`;
const CARD_PLACE = `
  int number = int(look.y * 255.0 + 0.5);
  vec3 shape = shapes[number] * vec3(spot.z, spot.w, spot.w);
  vec3 base = vec3(spot.x, 0.0, spot.y);
  // Most of the city is out of the picture: no more work for those trees.
  vec4 middle = projectionMatrix * viewMatrix * vec4(base + vec3(0.0, shape.y * 0.5, 0.0), 1.0);
  if (any(greaterThan(abs(middle.xy), middle.ww + shape.y * vec2(projectionMatrix[0][0], projectionMatrix[1][1])))) { ${CLIPPED} return; }
  // The sun looks from everywhere the same way.
  vec3 to = projectionMatrix[2][3] == 0.0 ? vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]) : normalize(cameraPosition - base - vec3(0.0, shape.y * 0.5, 0.0));
  float slope = asin(clamp(to.y, 0.0, 0.9995));
  float s = min(slope / ${SLOPE.toFixed(6)}, ${SLOPES - 1}.0), s0 = min(floor(s), ${SLOPES - 2}.0);
  vec2 low = rows(shape, s0 * ${SLOPE.toFixed(6)}), next = rows(shape, (s0 + 1.0) * ${SLOPE.toFixed(6)});
  // Between two slopes a picture is pressed or drawn out, so that foot and top stay where they are.
  vec2 fit = clamp(cos(min(slope, 1.3)) / vec2(cos(s0 * ${SLOPE.toFixed(6)}), cos((s0 + 1.0) * ${SLOPE.toFixed(6)})), 0.4, 2.5);
  float from = min(low.x * fit.x, next.x * fit.y), upTo = max(low.y * fit.x, next.y * fit.y);
  vec3 right = normalize(vec3(to.z, 0.0, -to.x) + vec3(0.00001, 0.0, 0.0)), up = cross(to, right);
  vPlane = vec2(position.x * shape.x, position.y < 0.5 ? from : position.y < 1.5 ? 0.0 : upTo);
  float steep = clamp(tan(slope), 0.02, 2.2);
  vec3 stands = base + right * vPlane.x + up * vPlane.y + to * (vPlane.y < 0.0 ? min(shape.x, -vPlane.y / steep) : vPlane.y * steep);
  stands += windAt(stands, base, shape.y, 0.0, 0.0) * step(1.5, position.y);
  vRows = vec4(1.0 / (fit.x * (low.y - low.x)), -low.x / (low.y - low.x), 1.0 / (fit.y * (next.y - next.x)), -next.x / (next.y - next.x));
  float side = (atan(to.z, to.x) / 6.28318531 + look.x) * ${SIDES}.0 + ${SIDES}.0;
  vTile = vec4(floor(side), fract(side), s0, s - s0);
  vShape = vec3(shape.xy, float(number));
  vTo = to;
  vSeed = look.z;
  float away = distance(eye, base + vec3(0.0, shape.y * 0.5, 0.0));
  vShow = vec2(smoothstep(0.82, 1.0, away / near), smoothstep(0.85, 1.0, away / (reach * (shape.y * 0.6 + 7.0))));
  vec4 mvPosition = viewMatrix * vec4(stands, 1.0);
  gl_Position = projectionMatrix * mvPosition;`;
const CARD_LOOK = `
  uniform sampler2D views;
  uniform vec4 season[6];
  varying vec2 vPlane, vShow;
  flat varying vec4 vRows, vTile;
  flat varying vec3 vTo, vShape;
  varying float vSeed;
  /** Picks one of the four nearest pictures for every pixel, mostly the nearest. Colours are multiplied by how much is covered. */
  float blown;
  vec4 viewOf(float a, float b) {
    float slope = step(1.0 - smoothstep(0.2, 0.8, vTile.w), a), side = step(1.0 - smoothstep(0.25, 0.75, vTile.y), b);
    vec2 row = slope > 0.5 ? vRows.zw : vRows.xy;
    vec2 wide = vec2(0.5 / vShape.x, row.x);
    vec2 at = vec2(vPlane.x * wide.x + 0.5, vPlane.y * row.x + row.y);
    if (at.y < 0.0 || at.y > 1.0) return vec4(0.0);
    vec2 cell = vec2(mod(vTile.x + side, ${SIDES}.0) + ${SIDES}.0 * mod(vShape.z, ${ACROSS}.0), vTile.z + slope + ${SLOPES}.0 * floor(vShape.z / ${ACROSS}.0));
    vec2 all = vec2(${SIDES * ACROSS}.0, ${(SLOPES * KINDS.length * 3) / ACROSS}.0);
    // Never so coarse that neighbouring pictures run into each other.
    vec2 dx = clamp(dFdx(vPlane) * wide, -0.07, 0.07), dy = clamp(dFdy(vPlane) * wide, -0.07, 0.07);
    blown = 1.0 - clamp(length(fwidth(vPlane * wide)) * float(textureSize(views, 0).x) / ${SIDES * ACROSS}.0 - 0.7, 0.0, 1.0);
    return textureGrad(views, (cell + clamp(at, 0.004, 0.996)) / all, dx / all, dy / all);
  }`;

export type Shared = Record<'time' | 'near' | 'reach' | 'snow', { value: number }> & { breeze: { value: THREE.Vector2 }; eye: { value: THREE.Vector3 }; sunWay: { value: THREE.Vector3 }; season: { value: THREE.Vector4[] }; dry: { value: THREE.Color[] }; shapes: { value: THREE.Vector3[] }; views: { value: THREE.Texture | null } };

const swap = (text: string, pairs: [from: string, to: string][]) => pairs.reduce((all, [from, to]) => {
  if (!all.includes(from)) throw new Error(`three.js has changed: ${from}`);
  return all.replace(from, () => to);
}, text);

/** Leaves let light through: they shine when the sun is behind them, and are never quite dark on the far side. `sun`: how much reaches a leaf from the front and through it. */
const leafLight = (sun: string) => {
  const chunk = THREE.ShaderChunk.lights_lambert_pars_fragment.replace(
    /float dotNL[\s\S]+?BRDF_Lambert\( material\.diffuseColor \);/,
    `float facing = dot(geometryNormal, directLight.direction);
    float through = pow(saturate(-dot(geometryViewDir, directLight.direction)), 4.0);
    reflectedLight.directDiffuse += directLight.color * (${sun}) * BRDF_Lambert(material.diffuseColor);`,
  );
  if (!chunk.includes('through')) throw new Error('three.js has changed its Lambert light');
  return chunk;
};
const MODEL_SUN = 'leafy > 0.5 ? vec3(saturate(facing * 0.78 + 0.22)) + vec3(1.0, 1.1, 0.35) * (through * 0.8 + 0.12 * saturate(-facing)) : vec3(saturate(facing))';
/** Fitted so that a picture is as bright as the model it was taken from, wherever the sun and the viewer are. */
const CARD_SUN = 'vec3(saturate(facing * 0.72 + 0.28)) * 0.48 + vec3(1.0, 1.1, 0.35) * (leafy * (through * 0.27 + 0.12 * saturate(-facing)))';
const BOTH_SIDES = THREE.ShaderChunk.normal_fragment_begin.replace(/float faceDirection = [^;]+;/, 'float faceDirection = 1.0;');

/** What is made of branches and twigs, see treeGeometry; the models close by also have rough bark. Without `pictures` nothing is seen yet. */
export function modelLooks(shared: Shared, pictures: { value: THREE.Texture | null }, step: Step) {
  const uniforms = { ...shared, pictures };
  const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, alphaTest: 0.45, alphaToCoverage: true });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = swap(shader.vertexShader, [
      ['#include <common>', `#include <common>\n${MODEL_PARS}\nuniform float logDepthBufFC;`],
      ['#include <project_vertex>', `${modelPlace(step)}\nif (vTwig.x < 0.0 || ${HIDDEN[step]}) { ${CLIPPED} }`],
      ['#include <logdepthbuf_vertex>', `#include <logdepthbuf_vertex>\n${DEPTH}`],
      // The shadows are those of pictures, which would cut a crown in two: it asks for its shadow from the side of the sun, as the pictures do.
      // Only a full model in the sharp map throws a shadow of its own, twig by twig, also on itself.
      ['#include <worldpos_vertex>', `vec4 worldPosition = placed;
        #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
          ${step === 'full' ? `
          mat4 map = directionalShadowMatrix[0];
          vec2 inMap = abs((map * vec4(foot, 1.0)).xy - 0.5);
          if (max(inMap.x, inMap.y) > 0.4 || length(vec3(map[0][0], map[1][0], map[2][0])) < ${(0.5 / SHARP).toFixed(6)} || vShow.x > 0.5)` : ''}
          worldPosition.xyz += sunWay * mine.z * 1.3;
        #endif`],
    ]);
    shader.fragmentShader = swap(shader.fragmentShader, [
      ['#include <common>', `#include <common>\nfloat leafy;\n${TONES}\n${PAINT}\n${DITHER}\nvarying vec4 vTwig;\nvarying vec2 vPicture, vShow;`],
      ['#include <lights_lambert_pars_fragment>', leafLight(MODEL_SUN)],
      ['#include <logdepthbuf_fragment>', ''],
      ['#include <map_fragment>', `
        float dither = ditherAt(gl_FragCoord.xy);
        if (${FADED[step]}) discard;
        float layer = floor(vTwig.x + 0.5);
        vec4 texel = texture(pictures, vec3(vPicture, layer));
        bool thin = isThin(layer);
        leafy = layer < 5.5 || isBare(layer) ? 0.0 : 1.0;
        if (layer > 5.5) {
          // Small pictures lose thin things: what is far away is made up for.
          vec2 size = vPicture * float(textureSize(pictures, 0).x);
          float coarse = max(0.0, 0.5 * log2(max(dot(dFdx(size), dFdx(size)), dot(dFdy(size), dFdy(size)))));
          float covers = texel.a * (1.0 + coarse * (isBare(layer) ? 0.5 : thin ? 0.8 : 0.3)), crisp = smoothstep(alphaTest, alphaTest + max(0.001, fwidth(covers)), covers);
          // Bare twigs far off are finer than a pixel: they cover a part of it.
          diffuseColor.a = thin ? mix(crisp, min(1.0, covers + (ditherAt(gl_FragCoord.yx + vTwig.z * 97.0) - 0.5) * 0.25), min(1.0, coarse)) : crisp;
          if (diffuseColor.a < 0.03) discard;
        }
        diffuseColor.rgb = paint(texel.rgb, layer, vTwig.y, vTwig.z, dot(normalize(vNormal), viewMatrix[1].xyz)) * ${step === 'simple' ? 'mix(BARE_SIMPLE, SIMPLE[int(mod(layer, 6.0) + 0.5)], leafy) * ' : ''}(0.84 + 0.32 * vTwig.w) * vec3(0.94 + 0.12 * fract(vTwig.w * 7.0), 1.0, 1.0);`],
      ['#include <color_fragment>', ''],
      ['#include <alphatest_fragment>', ''],
      ['#include <normal_fragment_begin>', BOTH_SIDES],
      ['#include <normal_fragment_maps>', step === 'full' ? `
        if (layer < 5.5) {
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1);
          normal = normalize(abs(det) * normal - sign(det) * 0.022 * (dFdx(texel.a) * r1 + dFdy(texel.a) * r2));
        }` : ''],
      ['#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= mix(vec3(1.0), mix(vec3(0.52, 0.6, 0.44), vec3(1.0), vTwig.y), season[int(mod(layer, 6.0) + 0.5)].x); // light under a crown is green'],
    ]);
  };
  material.customProgramCacheKey = () => `tree ${step}`;
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide, alphaTest: 0.45 });
  depth.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = swap(shader.vertexShader, [
      ['#include <common>', `#include <common>\n${MODEL_PARS}`],
      ['#include <project_vertex>', `${modelPlace(step)}\nif (vTwig.x < 0.0 || ${step === 'bush' ? 'false' : 'vShow.x > 0.5'}) { ${CLIPPED} }`],
    ]);
    shader.fragmentShader = swap(shader.fragmentShader, [
      ['#include <common>', '#include <common>\nuniform mediump sampler2DArray pictures;\nvarying vec4 vTwig;\nvarying vec2 vPicture;'],
      ['#include <map_fragment>', 'if (vTwig.x > 5.5) diffuseColor.a = texture(pictures, vec3(vPicture, floor(vTwig.x + 0.5))).a * 1.3;'],
    ]);
  };
  depth.customProgramCacheKey = () => `tree depth ${step}`;
  return { material, depth };
}

export function cardLooks(shared: Shared) {
  const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, alphaToCoverage: true });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, shared);
    shader.vertexShader = swap(shader.vertexShader, [
      ['#include <common>', `#include <common>\n${CARD_PARS}\nuniform vec3 sunWay;\nuniform float logDepthBufFC;`],
      ['#include <project_vertex>', `${CARD_PLACE}\nif (vShow.y <= 0.0) { ${CLIPPED} }`],
      ['#include <logdepthbuf_vertex>', `#include <logdepthbuf_vertex>\n${DEPTH}`],
      // Asked for its shadow a crown further towards the sun, or it would stand in its own.
      ['#include <worldpos_vertex>', 'vec4 worldPosition = vec4(stands + sunWay * shape.x * 1.3, 1.0);'],
    ]);
    shader.fragmentShader = swap(shader.fragmentShader, [
      ['#include <common>', `#include <common>\nfloat leafy;\n${TONES}\n${CARD_LOOK}\n${DITHER}`],
      ['#include <lights_lambert_pars_fragment>', leafLight(CARD_SUN)],
      ['#include <logdepthbuf_fragment>', ''],
      ['#include <map_fragment>', `
        float dither = ditherAt(gl_FragCoord.xy);
        if (dither > vShow.y) discard;
        vec4 seen = viewOf(ditherAt(gl_FragCoord.xy + 31.7), ditherAt(gl_FragCoord.yx + 11.3));
        if (seen.a < 0.06) discard;
        int kind = int(vShape.z / 3.0 + 0.1);
        leafy = season[kind].x;
        float dense = kind == ${KINDS.indexOf('spruce')} ? 0.0 : leafy; // thin twigs cover a part of a point, leaves the whole of it or nothing
        diffuseColor = vec4(seen.rgb / seen.a * mix(BARE_CARD, CARD[kind], leafy) * (0.84 + 0.32 * vSeed) * vec3(0.94 + 0.12 * fract(vSeed * 7.0), 1.0, 0.92), mix(min(1.0, seen.a * 1.25), smoothstep(0.3, 0.75, seen.a), blown * dense));
        if (diffuseColor.a < 0.03) discard;`],
      ['#include <normal_fragment_begin>', `
        // As round as a crown.
        vec3 right = normalize(vec3(vTo.z, 0.0, -vTo.x) + vec3(0.00001, 0.0, 0.0)), up = cross(vTo, right);
        vec2 off = vec2(vPlane.x / vShape.x, (vPlane.y - vShape.y * 0.55 * up.y) / (vShape.y * 0.5 * up.y + vShape.x * vTo.y));
        off *= min(1.0, 0.96 / max(length(off), 0.001));
        vec3 normal = normalize((viewMatrix * vec4(right * off.x + up * off.y + vTo * sqrt(1.0 - dot(off, off)) + vec3(0.0, 0.25, 0.0), 0.0)).xyz);
        vec3 nonPerturbedNormal = normal;`],
    ]);
  };
  material.customProgramCacheKey = () => 'far trees';
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  depth.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, shared);
    shader.vertexShader = swap(shader.vertexShader, [
      ['#include <common>', `#include <common>\n${CARD_PARS}`],
      // Shadows are those of the pictures, except under the trees close by; in a map of a whole quarter these would be lost as well.
      ['#include <project_vertex>', `${CARD_PLACE}\nif (vShow.x <= 0.5 && projectionMatrix[0][0] > ${(1 / SHARP).toFixed(6)}) { ${CLIPPED} }`],
    ]);
    shader.fragmentShader = swap(shader.fragmentShader, [
      ['#include <common>', `#include <common>\n${CARD_LOOK}\n${DITHER}`],
      ['#include <map_fragment>', 'if (viewOf(0.5, 0.5).a < 0.25 + 0.4 * ditherAt(gl_FragCoord.xy)) discard;'],
    ]);
  };
  depth.customProgramCacheKey = () => 'far trees depth';
  return { material, depth };
}

/** Photographs one model from all sides at once: every instance is one picture of the sheet. */
export const filmLook = (shared: Shared, map: THREE.Texture) => new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  uniforms: { ...shared, pictures: { value: map }, shape: { value: new THREE.Vector3() } } as unknown as Record<string, THREE.IUniform>,
  vertexShader: `${COMMON}
    uniform vec3 shape;
    attribute vec4 leaf;
    varying vec4 vTwig; varying vec3 vUp; varying vec2 vPicture;
    void main() {
      float side = float(gl_InstanceID % ${SIDES}) * ${(2 * Math.PI / SIDES).toFixed(6)}, row = float(gl_InstanceID / ${SIDES}), slope = row * ${SLOPE.toFixed(6)};
      vec3 from = vec3(cos(side), 0.0, sin(side)), to = vec3(from.x * cos(slope), sin(slope), from.z * cos(slope));
      float low = min(0.0, shape.z * cos(slope) - shape.x * sin(slope)) - shape.y * 0.012, high = shape.y * cos(slope) + shape.x * (1.0 - cos(slope)) + shape.y * 0.012;
      vec2 at = vec2(dot(position, vec3(from.z, 0.0, -from.x)) / shape.x * 0.5 + 0.5, (dot(position, vec3(-sin(slope) * from.x, cos(slope), -sin(slope) * from.z)) - low) / (high - low));
      vTwig = vec4(layerOf(leaf, 1.0), leaf.y / 255.0, leaf.z / 255.0, 0.0);
      vPicture = uv;
      vUp = normal;
      vec2 place = (vec2(float(gl_InstanceID % ${SIDES}), row) + clamp(at, 0.002, 0.998)) / vec2(${SIDES}.0, ${SLOPES}.0);
      // From -40 to 40 metres before and behind the trunk; the city may keep its depth the other way round, see card.ts.
      float depth = -dot(position, to) / 80.0;
      #ifdef USE_REVERSED_DEPTH_BUFFER
        depth = 0.5 - 0.5 * depth;
      #endif
      gl_Position = vec4(place * 2.0 - 1.0, depth, 1.0);
    }`,
  fragmentShader: `${PAINT}
    ${DITHER}
    varying vec4 vTwig; varying vec3 vUp; varying vec2 vPicture;
    void main() {
      float layer = floor(vTwig.x + 0.5);
      vec4 texel = texture(pictures, vec3(vPicture, layer));
      if (isThin(layer) ? texel.a * 1.7 < ditherAt(gl_FragCoord.xy + vTwig.z * 97.0) : layer > 5.5 && texel.a < 0.4) discard;
      // A picture knows nothing of the shadows inside a crown, so they are painted on: some twigs are lit, others not, the fewer the deeper they sit.
      float up = normalize(vUp).y, mine = fract(vTwig.z * 5.3), lit = smoothstep(mine - 0.15, mine + 0.15, 0.85 * pow(vTwig.y, 0.28));
      float shade = mix(1.0, mix(0.22, 1.15, lit) * (1.0 + 0.1 * up), season[int(mod(layer, 6.0) + 0.5)].x);
      gl_FragColor = vec4(paint(texel.rgb, layer, vTwig.y, vTwig.z, up) * shade, 1.0);
    }`,
});

/** A round heap of leaves under every tree, seen from straight above. The trees are those of the cards. */
export const heapLook = (shared: Shared) => new THREE.ShaderMaterial({
  depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  uniforms: { shapes: shared.shapes, colours: { value: KINDS.flatMap(k => (LEAVES[k].dry ?? ['#fff', '#fff']).map(c => new THREE.Color(c))) }, thick: { value: KINDS.map(() => 0) }, map: { value: new THREE.Vector3(0, 0, 1) } },
  vertexShader: `uniform vec3 shapes[18], colours[12], map;
    uniform float thick[6];
    attribute vec4 spot, look;
    varying vec2 vAt; varying vec4 vLeaves;
    void main() {
      int number = int(look.y * 255.0 + 0.5), kind = number / 3;
      vAt = position.xy;
      vLeaves = vec4(mix(colours[kind * 2], colours[kind * 2 + 1], fract(look.z * 7.0)), thick[kind]);
      // The wind carries them further than the crown is wide.
      vec2 at = spot.xy + position.xy * (shapes[number].x * spot.z * 1.3 + 3.0);
      gl_Position = vec4(vec2(at.x - map.x, map.y - at.y) / map.z * 2.0, 0.0, 1.0);
    }`,
  fragmentShader: `varying vec2 vAt; varying vec4 vLeaves;
    void main() {
      float thick = vLeaves.a * (1.0 - smoothstep(0.25, 1.0, length(vAt)));
      gl_FragColor = vec4(vLeaves.rgb * thick, thick);
    }`,
});
