import * as THREE from 'three';
import type { Patience } from '../patience.ts';

// What every material of the city shares: haze, the light of street lamps, fallen leaves, and two shadow maps. It is written into the
// shader chunks of three.js, so nothing has to be added to a material by hand.

/** Shared by reference: three.js gives each material its own copy of vectors, textures and arrays, but not of plain objects. */
export const air = {
  /** Towards the sun or the glow it has left, and how strongly the haze is tinted there. */
  airSun: { value: { x: 0, y: 1, z: 0, w: 0 } },
  /** Colour of the haze on that side, as on the screen. */
  airGlow: { value: { r: 1, g: 1, b: 1 } },
  /** Middle of the map of lamp light, x and z, its size in metres, and the brightness of the lamps. */
  airLamps: { value: { x: 0, y: 0, z: 1, w: 0 } },
  /** From the place in the sharp shadow map to the one in the wide map: shift and scale. Both look the same way, so vertices need to be turned only once. */
  airWide: { value: { x: 0, y: 0, z: 0, w: 1 } },
  lampMap: { value: { length: 1, 0: null as THREE.Texture | null } },
  /** Middle of the map of fallen leaves, x and z, its size in metres, and whether there are any. */
  airLeaves: { value: { x: 0, y: 0, z: 1, w: 0 } },
  /** Their colour multiplied by how thick they lie, see Trees.rake. */
  leafMap: { value: { length: 1, 0: null as THREE.Texture | null } },
  /** x: how much of the ground is under snow, 0 to 1. */
  airSnow: { value: { x: 0, y: 0 } },
  /** Fireworks: where four lights hang in the sky, metres, and the square of the distance at which each gives half its light. The first has none when the sky is dark. */
  airFire: { value: new Float32Array(16) },
  /** Their colours times their strength. */
  airFireTint: { value: new Float32Array(12) },
  /** x: 1 while a picture is drawn that something else will show, 0 for the screen; y: 1 when it goes without haze. See aside(). */
  airAside: { value: { x: 0, y: 0 } },
};
Object.assign(THREE.UniformsLib.fog, air);
for (const { uniforms } of Object.values(THREE.ShaderLib)) if ('fogColor' in uniforms) Object.assign(uniforms, air);

/** The same haze lies over the city and along the foot of the sky. */
export const HAZE = `uniform vec3 fogColor, airGlow; uniform vec4 airSun;
vec3 haze(vec3 toward) { return mix(fogColor, airGlow, airSun.w * pow(max(dot(toward, airSun.xyz), 0.0), 5.0) * exp(-3.0 * abs(toward.y))); }`;

const chunk = THREE.ShaderChunk as Record<string, string>;
chunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vCity;\n#endif';
chunk.fog_vertex = '#ifdef USE_FOG\nvCity = cameraPosition + transpose(mat3(viewMatrix)) * mvPosition.xyz;\n#endif';
chunk.fog_pars_fragment = `#ifdef USE_FOG
uniform float fogNear, fogFar; uniform vec4 airLamps, airWide, airLeaves, airFire[4]; uniform vec3 airFireTint[4]; uniform vec2 airSnow, airAside; uniform sampler2D lampMap[1], leafMap[1]; varying vec3 vCity;
${HAZE}
float cityLuck(vec2 p) { p = fract(p * vec2(0.1031, 0.103)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float cityNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(cityLuck(i), cityLuck(i + vec2(1, 0)), f.x), mix(cityLuck(i + vec2(0, 1)), cityLuck(i + vec2(1, 1)), f.x), f.y);
}
#endif`;
chunk.fog_fragment = `#ifdef USE_FOG
{
  vec3 ray = vCity - cameraPosition;
  float away = length(ray);
  // The air thins out with height: one looks down through less of it than along the streets.
  float a = max(cameraPosition.y, 0.0) / 900.0, b = max(vCity.y, 0.0) / 900.0;
  float thick = abs(b - a) < 0.001 ? exp(-a) : (exp(-a) - exp(-b)) / (b - a);
  vec3 veil = haze(ray / max(away, 0.001));
  if (airAside.x > 0.5) veil = sRGBTransferEOTF(vec4(veil, 1.0)).rgb;
  gl_FragColor.rgb = mix(gl_FragColor.rgb, veil, (1.0 - exp(-1.7 * thick * max(away - fogNear * 0.3, 0.0) / fogFar)) * (1.0 - airAside.y));
}
#endif`;
// Light is written down for the eye on a screen, and as it is in a picture for something else. One shader does both, see aside().
chunk.tonemapping_fragment = `#ifdef TONE_MAPPING
#ifdef USE_FOG
if (airAside.x < 0.5)
#endif
gl_FragColor.rgb = toneMapping(gl_FragColor.rgb);
#endif`;
chunk.colorspace_fragment = `#ifdef USE_FOG
if (airAside.x < 0.5)
#endif
gl_FragColor = linearToOutputTexel(gl_FragColor);`;
/** Leaves and snow lie on what is UNDER_SKY: floors, and streets where cars leave nothing lying, are not. Leaves are drawn one by one close by, further off as the colour they have together. */
chunk.normal_fragment_maps += `
#if defined(USE_FOG) && defined(UNDER_SKY)
if (airLeaves.w > 0.0 || airSnow.x > 0.0) {
  float grain = length(fwidth(vCity.xz));
  float level = smoothstep(0.7, 0.9, dot(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
  // Thin snow has melted here and there.
  float thin = airSnow.x > 0.0 ? 0.45 * cityNoise(vCity.xz * 0.4) + 0.3 * cityNoise(vCity.xz * 1.9) + 0.15 * cityNoise(vCity.xz * 9.0) : 1.0;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.84, 0.9), level * smoothstep(thin - 0.06, thin + 0.06, airSnow.x));
  vec2 at = vec2(vCity.x - airLeaves.x, airLeaves.y - vCity.z) / airLeaves.z;
  float here = airLeaves.w * level * (1.0 - smoothstep(0.42, 0.5, max(abs(at.x), abs(at.y))));
  vec4 fallen = here > 0.0 ? texture2D(leafMap[0], at + 0.5) * here : vec4(0.0);
  if (fallen.r > 0.004) {
    vec2 on = vCity.xz;
    float thick = fallen.a * (0.25 + 0.9 * cityNoise(on * 0.9));
    vec3 colour = fallen.rgb / fallen.a, tint = colour * 0.9;
    float cover = 0.0;
    if (grain < 0.07) for (int i = 0; i < 4; i++) {
      float turn = 0.7 + float(i) * 1.3;
      vec2 p = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * mod(on, 500.0) * (6.0 + float(i) * 0.8), cell = floor(p);
      vec4 luck = fract(sin(vec4(dot(cell, vec2(12.99, 78.23)), dot(cell, vec2(39.35, 11.13)), dot(cell, vec2(73.16, 52.24)), dot(cell, vec2(26.65, 91.19))) + float(i)) * 4375.85);
      vec2 q = (p - cell - 0.5 - (luck.yz - 0.5) * 0.5) / (0.45 + 0.5 * luck.y);
      q = vec2(q.x * cos(luck.w * 6.3) - q.y * sin(luck.w * 6.3), q.x * sin(luck.w * 6.3) + q.y * cos(luck.w * 6.3));
      float leaf = step(luck.x, thick) * smoothstep(grain * 9.0 + 0.02, 0.0, abs(q.x) - 0.2 * (1.0 - q.y * q.y * 5.0) * (1.0 + 0.25 * sin(q.y * 38.0)));
      tint = mix(tint, colour * mix(vec3(0.5, 0.4, 0.36), vec3(1.25, 1.2, 1.0), luck.z) * (0.8 + 0.2 * smoothstep(0.0, 0.05, abs(q.x))), leaf);
      cover = max(cover, leaf);
    }
    diffuseColor.rgb = mix(diffuseColor.rgb, tint, mix(cover, 1.0 - pow(1.0 - 0.2 * clamp(thick, 0.0, 1.0), 4.0), smoothstep(0.025, 0.065, grain)));
  }
}
#endif`;
chunk.lights_fragment_end += `
#ifdef USE_FOG
if (airLamps.w > 0.0) {
  vec2 at = vec2(vCity.x - airLamps.x, airLamps.y - vCity.z) / airLamps.z;
  float edge = max(abs(at.x), abs(at.y));
  // Lamps hang eight metres up: they light the ground, whoever is on it and the foot of the walls.
  float reach = (1.0 - smoothstep(3.5, 9.5, vCity.y)) * (1.0 - smoothstep(0.42, 0.5, edge)) * (0.62 + 0.38 * dot(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
  // Where lamps stand close together their light adds up slower and slower, as it does for the eye.
  if (reach > 0.0) reflectedLight.directDiffuse += diffuseColor.rgb * (1.0 - exp(-1.5 * texture2D(lampMap[0], at + 0.5).rgb)) * reach * airLamps.w;
  #ifdef STANDARD
  // Wet asphalt mirrors the lamps: where the reflected ray passes their height there may be one.
  if (roughnessFactor < 0.5 && vCity.y < 0.6 && edge < 0.45) {
    vec3 mirrored = normalize(vCity - cameraPosition);
    vec2 there = at + 0.5 + vec2(mirrored.x, -mirrored.z) * min(7.0 / max(-mirrored.y, 0.05), 70.0) / airLamps.z;
    vec3 lamp = texture2D(lampMap[0], there).rgb;
    reflectedLight.directSpecular += lamp * lamp * lamp * (0.35 + 0.65 * pow(1.0 + mirrored.y, 3.0)) * 0.5 * airLamps.w * step(abs(there.x - 0.5), 0.5) * step(abs(there.y - 0.5), 0.5);
  }
  #endif
}
// Fireworks light what faces them, the nearer the more, and a little of everything else through the smoke. They are no lights of
// three.js: a light more or less would have every material of the city compiled anew at midnight.
if (airFire[0].w > 0.0) {
  vec3 facing = normal * mat3(viewMatrix), glare = vec3(0.0);
  for (int i = 0; i < 4; i++) {
    vec3 to = airFire[i].xyz - vCity;
    float far = dot(to, to);
    glare += airFireTint[i] * (0.12 + 0.88 * max(dot(facing, to) * inversesqrt(far), 0.0)) / (1.0 + far / airFire[i].w);
  }
  reflectedLight.directDiffuse += diffuseColor.rgb * glare;
}
#endif`;

// Two lights stand for one sun: the first has the shadows close by, the second those of the whole neighbourhood and no light of its own.
const begin = chunk.lights_fragment_begin;
const from = begin.indexOf('directionalLightShadow = directionalLightShadows[ i ];');
const lit = begin.indexOf('RE_Direct( directLight', from);
const end = begin.indexOf(';', lit) + 1;
if (from < 0 || lit < 0) throw new Error('three.js has changed its shadows');
chunk.lights_fragment_begin = `${begin.slice(0, from)}
#if NUM_DIR_LIGHT_SHADOWS == 2
  #if UNROLLED_LOOP_INDEX == 0
  if (directLight.visible && receiveShadow) {
    vec4 wide = vec4(vDirectionalShadowCoord[0].xy * airWide.w + airWide.xy, vDirectionalShadowCoord[0].z + airWide.z, 1.0);
    vec2 near = abs(vDirectionalShadowCoord[0].xy - 0.5), far = abs(wide.xy - 0.5);
    float close = 1.0 - smoothstep(0.42, 0.49, max(near.x, near.y)), known = 1.0 - smoothstep(0.42, 0.49, max(far.x, far.y));
    float shade = 1.0;
    if (close < 1.0 && known > 0.0) shade = mix(1.0, getShadow(directionalShadowMap[1], directionalLightShadows[1].shadowMapSize, 1.0, directionalLightShadows[1].shadowBias, directionalLightShadows[1].shadowRadius, wide), known);
    if (close > 0.0) shade = mix(shade, getShadow(directionalShadowMap[0], directionalLightShadows[0].shadowMapSize, 1.0, directionalLightShadows[0].shadowBias, directionalLightShadows[0].shadowRadius, vDirectionalShadowCoord[0]), close);
    directLight.color *= shade;
  }
  #endif
#else
${begin.slice(from, begin.indexOf('#endif', from))}
#endif
#endif
#if NUM_DIR_LIGHT_SHADOWS != 2 || UNROLLED_LOOP_INDEX == 0
${begin.slice(lit, end)}
#endif${begin.slice(end)}`;

const turn = 'shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );\n\t\t\tvDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;';
if (!chunk.shadowmap_vertex.includes(turn)) throw new Error('three.js has changed its shadows');
chunk.shadowmap_vertex = chunk.shadowmap_vertex.replace(turn, `\n#if NUM_DIR_LIGHT_SHADOWS != 2 || UNROLLED_LOOP_INDEX == 0\n${turn}\n#endif\n`);

const between = new THREE.Matrix4();
/** To be called when the shadow maps of a frame are drawn. */
export function relate(sharp: THREE.Matrix4, wide: THREE.Matrix4) {
  const e = between.copy(sharp).invert().premultiply(wide).elements;
  Object.assign(air.airWide.value, { x: e[12], y: e[13], z: e[14], w: e[0] });
}

const LOOKS = ['zenith', 'horizon', 'glow', 'sun'] as const;
/** By the sine of the height of the sun: colours, strength of the sun and of the sky, exposure of the camera, tint of the haze towards the sun. */
const SKY: [height: number, zenith: string, horizon: string, glow: string, sun: string, light: number, sky: number, exposure: number, tint: number][] = [
  [-0.32, '#070c1f', '#1c2644', '#1c2644', '#ff6a2a', 0, 1.05, 1.5, 0],
  [-0.16, '#101b40', '#31365c', '#5a3a4a', '#ff6a2a', 0, 0.95, 1.45, 0.6],
  [-0.05, '#2f4482', '#8f7c98', '#e07b4a', '#ff6a2a', 0, 1.25, 1.45, 1],
  [0.03, '#44619e', '#e0a07e', '#ff9238', '#ff7a30', 5.5, 0.95, 1.4, 1],
  [0.16, '#4682c2', '#e8cda6', '#ffc677', '#ffac62', 5.4, 0.8, 1.15, 0.95],
  [0.4, '#2f78c4', '#cadcea', '#e9e6d8', '#ffe6c4', 4.6, 0.75, 1.02, 0.6],
  [1, '#246dbd', '#c0d9ec', '#dbe6ea', '#fff5e6', 4.8, 0.72, 0.98, 0.4],
];
const ROWS = SKY.map(([height, zenith, horizon, glow, sun, light, sky, exposure, tint]) => ({ height, zenith: new THREE.Color(zenith), horizon: new THREE.Color(horizon), glow: new THREE.Color(glow), sun: new THREE.Color(sun), light, sky, exposure, tint }));

/** The sky at a height of the sun, with nothing jumping on the way. Mornings are cooler and pinker than evenings. */
export function skyAt(height: number, morning: boolean) {
  const i = Math.max(1, ROWS.findIndex((r, n) => n > 0 && (height < r.height || n === ROWS.length - 1)));
  const [a, b] = [ROWS[i - 1], ROWS[i]];
  const t = THREE.MathUtils.clamp((height - a.height) / (b.height - a.height), 0, 1);
  const mixed = { light: 0, sky: 0, exposure: 0, tint: 0 };
  for (const k of ['light', 'sky', 'exposure', 'tint'] as const) mixed[k] = THREE.MathUtils.lerp(a[k], b[k], t);
  const colours = Object.fromEntries(LOOKS.map(k => [k, a[k].clone().lerp(b[k], t)])) as Record<(typeof LOOKS)[number], THREE.Color>;
  const dawn = morning ? 1 - THREE.MathUtils.smoothstep(Math.abs(height - 0.05), 0.05, 0.4) : 0;
  colours.glow.lerp(new THREE.Color('#ffc9bd'), dawn * 0.55);
  colours.horizon.lerp(new THREE.Color('#c3cbe0'), dawn * 0.4);
  colours.sun.lerp(new THREE.Color('#ffd9c8'), dawn * 0.35);
  return { ...mixed, ...colours };
}

/** O'clock when shop number `n` of a house shuts, in quarters of an hour; ALWAYS for one in eight, which never does. */
export const ALWAYS = 30;
export function closing(hash: number, n: number) {
  const luck = Math.abs(Math.sin((hash % 9973) * 12.9898 + n * 78.233) * 43758.5453) % 1;
  return luck < 0.125 ? ALWAYS : 20 + Math.round(((luck - 0.125) / 0.875) * 10) / 4;
}
/** Is there light in a shop that shuts at `closes`? They open between eight and half past nine. The shader of shop fronts says the same. */
export const trading = (closes: number, hour: number) => closes === ALWAYS || (hour >= 8 + ((closes * 7) % 1) * 1.5 && hour < closes);
export const TRADING = `float trading(float closes, float hour) { return max(step(${ALWAYS - 1}.0, closes), step(8.0 + fract(closes * 7.0) * 1.5, hour) * step(hour, closes - 0.001)); }`;

/** Share of flats with somebody awake at every hour, 0 to 24, of offices at work, of shops lit. */
const AWAKE = [
  [0.26, 0.14, 0.08, 0.05, 0.06, 0.14, 0.34, 0.4, 0.3, 0.2, 0.18, 0.18, 0.18, 0.18, 0.18, 0.2, 0.26, 0.36, 0.45, 0.5, 0.5, 0.47, 0.42, 0.34],
  [0.05, 0.04, 0.03, 0.03, 0.03, 0.04, 0.08, 0.25, 0.6, 0.75, 0.75, 0.75, 0.7, 0.72, 0.75, 0.75, 0.75, 0.72, 0.55, 0.38, 0.26, 0.17, 0.11, 0.07],
  [0.12, 0.08, 0.08, 0.08, 0.08, 0.1, 0.2, 0.5, 0.9, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.9, 0.6, 0.25],
];
export const awake = (hour: number) => {
  const [i, t] = [Math.floor(hour) % 24, hour % 1];
  return AWAKE.map(row => row[i] + (row[(i + 1) % 24] - row[i]) * t) as [homes: number, offices: number, shops: number];
};

/** Kinds of light: lamps of avenues, of yards, of parks, over doors, from shops. How far they reach, metres, and their colour. */
export const LAMPS = [[22, '#ffe3bd'], [17, '#ffae5a'], [12, '#ffd59a'], [6.5, '#ffd9a0'], [8, '#e9efff']] as const;
const TINTS = LAMPS.map(([, css]) => new THREE.Color(css));
const SHOP = 4;
/** One lamp in fifty is out, one in seventy flickers. */
export const health = (x: number, z: number) => {
  const luck = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;
  return luck < 0.02 ? 'dead' : luck < 0.034 ? 'sick' : 'well';
};

const still = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
/** Brightness of a sick lamp: it sinks and comes back in small steps, slowly enough not to be a flash. */
export function sickly(now: number) {
  if (still?.matches) return 1;
  const s = now / 1000;
  return Math.round(4 * (0.65 + 0.35 * Math.sin(s * 2.6) * Math.sin(s * 0.7))) / 4;
}

/** Light of the lamps near the viewer, drawn from above into one picture that all materials read. */
export class LampLight {
  private target: THREE.WebGLRenderTarget;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0, 20);
  private spots: THREE.InstancedMesh;
  private drawn = '';

  constructor(spot: THREE.Texture, light: boolean) {
    this.target = new THREE.WebGLRenderTarget(light ? 512 : 1024, light ? 512 : 1024, { type: THREE.HalfFloatType, depthBuffer: false });
    air.lampMap.value[0] = this.target.texture;
    this.spots = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: spot, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, toneMapped: false }), 6000);
    this.spots.frustumCulled = false;
    this.spots.setColorAt(0, new THREE.Color());
    this.scene.add(this.spots);
    this.camera.up.set(0, 0, -1);
  }

  /** `spots`: x, z, kind, ... in city metres, by square, a hundredth of the closing hour added to the kind of a shop; `version` changes with them; `shops`: how bright those are. False when it is not ready and has to be asked for again. */
  update(renderer: THREE.WebGLRenderer, x: number, z: number, distance: number, now: number, version: number, shops: number, hour: number, cells: Iterable<{ x: number; z: number; spots: number[] }>, patience?: Patience) {
    // Steps, so that the picture is drawn again now and then and not on every move.
    const size = 500 * 2 ** Math.max(0, Math.ceil(Math.log2((distance * 2.4) / 500)));
    const [cx, cz] = [x, z].map(v => Math.round(v / (size / 8)) * (size / 8));
    const weak = distance > 300 ? 1 : sickly(now);
    const key = `${size}_${cx}_${cz}_${version}_${weak}_${shops.toFixed(1)}_${Math.floor(hour * 4)}`;
    if (key === this.drawn) return true;
    this.drawn = key;
    const [matrix, tint] = [new THREE.Matrix4(), new THREE.Color()];
    let count = 0;
    for (const cell of cells) {
      if (Math.abs(cell.x + 500 - cx) > size / 2 + 520 || Math.abs(cell.z + 500 - cz) > size / 2 + 520) continue;
      const { spots } = cell;
      for (let i = 0; i < spots.length && count < this.spots.instanceMatrix.count; i += 3) {
        const kind = Math.floor(spots[i + 2]);
        if (kind === SHOP && !trading(Math.round((spots[i + 2] % 1) * 400) / 4, hour)) continue;
        const [reach] = LAMPS[kind];
        if (Math.abs(spots[i] - cx) > size / 2 + reach || Math.abs(spots[i + 1] - cz) > size / 2 + reach) continue;
        const state = kind < 3 ? health(spots[i], spots[i + 1]) : 'well';
        if (state === 'dead') continue;
        this.spots.setMatrixAt(count, matrix.makeScale(reach, 1, reach).setPosition(spots[i], 0, spots[i + 1]));
        this.spots.setColorAt(count++, tint.copy(TINTS[kind]).multiplyScalar(kind === SHOP ? shops * 0.8 : state === 'sick' ? weak : 1));
      }
    }
    this.spots.instanceColor!.needsUpdate = true;
    this.spots.count = count;
    this.spots.instanceMatrix.needsUpdate = true;
    Object.assign(this.camera, { left: -size / 2, right: size / 2, top: size / 2, bottom: -size / 2 });
    this.camera.updateProjectionMatrix();
    this.camera.position.set(cx, 10, cz);
    this.camera.lookAt(cx, 0, cz);
    Object.assign(air.airLamps.value, { x: cx, y: cz, z: size });
    renderer.setRenderTarget(this.target);
    // Not ready yet: it is tried again with the next picture.
    if (!patience) renderer.render(this.scene, this.camera);
    else if (patience.render(this.scene, this.camera)) this.drawn = '';
    renderer.setRenderTarget(null);
    return !!this.drawn;
  }

  dispose() {
    this.target.dispose();
  }
}
