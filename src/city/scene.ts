import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Weather } from '../weather.ts';
import { air, awake, HAZE, health, LAMPS, LampLight, relate, skyAt } from './air.ts';
import { Actors } from './actors.ts';
import { Droppings, underTrees } from './droppings.ts';
import { loadModel, loadModels, type Model, photo, type Stand, standIn } from './assets.ts';
import { carOf, colourOf } from './cars.ts';
import { worn } from './asphalt.ts';
import { areaGeometry, arrowGeometry, boardGeometry, bridgeGeometry, buildingGeometry, capGeometry, cornerGeometry, crossingGeometry, DECK, deckGeometry, detailGeometry, fenceGeometry, footGeometry, frontLights, frontOf, goreGeometry, holeGeometry, KERB, kerbGeometry, markingGeometry, middleGeometry, panelGeometry, pavementGeometry, PAVEMENT, pitGeometry, railGeometry, ribbonGeometry, roadGeometry, signGeometry, spanGeometry, stainGeometry, stopGeometry, trackGeometry, worksGeometry, YEAR_ZERO } from './geometry.ts';
import { arena, card, clearThings, type Landmark, LANDMARKS, openTrees, plain } from './landmarks/index.ts';
import * as models from './models.ts';
import { pitch } from './pitch.ts';
import { type Command, commandFor, type Mode, Player } from './player.ts';
import { type Block, sunMinutes } from './shade.ts';
import { Taxi, type TaxiState } from './taxi.ts';
import { Fountains, SEASON } from './fountains.ts';
import { type Hearing, toLine } from './sound.ts';
import { Parks } from './parks.ts';
import { type Park, parkAt, type ParksData } from './parks-layout.ts';
import { along, makePath } from './net.ts';
import { type Deck, footing, nearestOn } from './traffic.ts';
import { CLOUDS, Stars } from './stars.ts';
import { type Dressed, Dressing } from './dressing.ts';
import { furnish } from './furnish.ts';
import { waysAround } from './kit.ts';
import { gateLights, type Lot, lotsGeometry, vines, walls, wallsAfar } from './mahalla.ts';
import { STREET } from './street.ts';
import { YARD } from './yard.ts';
import { apron, BRUSHES, clearWashes, onWash, type Wash, washGeometry, washLights, washLooks, washParts, washWalls } from './wash.ts';
import { moonVector, sunVector, tashkentNow } from './sun.ts';
import * as textures from './textures.ts';
import { type Building, CELL, type Cell, cellKey, cellOrigin, type CityIndex, Kind, type Mark, type Road, type Site, type SiteCard, type Transport } from './types.ts';
import { freeSpot, type Obstacles, obstacles, openHeading, rect, wall } from './walk.ts';

export interface Spot { x: number; y: number; z: number }
/** The game with the way to the target: metres, and degrees to the right of where the car is heading. */
export type TaxiView = TaxiState & { distance: number; turn: number };
/** A metro station as transport.json gives it. */
export interface MetroStop { name: string; line: string; colour: string; x: number; z: number }
/** A building that does not exist yet. */
export interface Plan { x: number; z: number; floors: number; length: number; width: number; angle: number }

export interface SceneEvents {
  onPick(building: Building | null): void;
  onSite(site: SiteCard | null): void;
  onPark(park: Park | null): void;
  /** True while the overview or nearby blocks are still loading. */
  onLoading(loading: boolean): void;
  /** How much of the first view is built, from 0 to 1. */
  onProgress(share: number): void;
  onMode(mode: Mode): void;
  onSpeed(kmh: number): void;
  /** An answer to `ask`: where the visitor clicked, and height above the ground. */
  onPoint(point: Spot): void;
  onTaxi(state: TaxiView | null): void;
  /** The station one can go into from here: its entrance is at hand, or the metro map shows it. */
  onMetro(stop: MetroStop | null): void;
  onError(): void;
}
/** Vertex shader values shared by every wall in the city. */
const shared = { upTo: { value: 254 }, history: { value: 0 }, snow: { value: 0 }, /** Lit share of windows, brightness of shops, and of whatever burns all night. */ lit: { value: 0 }, shops: { value: 0 }, dusk: { value: 0 }, now: { value: 0 } };

const css = (value: string) => new THREE.Color(value);

/** Markers hanging over places of the map. */
function pinMesh(spots: { x: number; y: number; z: number; colour: string }[]) {
  const shape = mergeGeometries([new THREE.ConeGeometry(5, 11, 12).rotateX(Math.PI).translate(0, 5.5, 0), new THREE.SphereGeometry(5.4, 14, 10).translate(0, 13, 0)]);
  const pins = new THREE.InstancedMesh(shape, new THREE.MeshBasicMaterial({ toneMapped: false, fog: false }), spots.length);
  const matrix = new THREE.Matrix4();
  spots.forEach((s, i) => {
    pins.setMatrixAt(i, matrix.makeTranslation(s.x, s.y, s.z));
    pins.setColorAt(i, css(s.colour));
  });
  return pins;
}
const lerp = THREE.MathUtils.lerp;

async function json<T>(file: string, signal: AbortSignal): Promise<T> {
  const res = await fetch(`${import.meta.env.BASE_URL}city/${file}`, { signal });
  if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
  return res.json();
}

/** Photographs of whole trees on crossed cards. One metre tall; every instance is scaled to its own height. */
function treeGeometry(far: boolean) {
  const pieces: THREE.BufferGeometry[] = [];
  const crown = new THREE.Vector3(0, 0.6, 0);
  const add = (g: THREE.BufferGeometry) => {
    const [p, n] = [g.getAttribute('position'), g.getAttribute('normal')];
    const v = new THREE.Vector3();
    // Normals point away from the middle of the crown, so it is lit as one round volume.
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).sub(crown).normalize().add(new THREE.Vector3(0, 0.8, 0)).normalize();
      n.setXYZ(i, v.x, v.y, v.z);
    }
    pieces.push(g);
  };
  const cards = far ? 2 : 4;
  for (let i = 0; i < cards; i++) add(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0).rotateY((i * Math.PI) / cards));
  if (!far) return mergeGeometries(pieces);
  // A piece of the crown lying flat, for those who look from above.
  const top = new THREE.PlaneGeometry(0.62, 0.62).rotateX(-Math.PI / 2).rotateY(0.5).translate(0, 0.72, 0);
  const uv = top.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.28 + uv.getX(i) * 0.44, 0.5 + uv.getY(i) * 0.4);
  add(top);
  return mergeGeometries(pieces);
}

function leafMaterial(time: { value: number }, breeze: { value: THREE.Vector2 }) {
  const material = new THREE.MeshLambertMaterial({ map: photo('trees.webp'), alphaTest: 0.35, alphaToCoverage: true, side: THREE.DoubleSide });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { time, breeze });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float time;\nuniform vec2 breeze;')
      .replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>
        #ifdef USE_INSTANCING
          // Four photographs in one picture: slim trees are poplars, the rest take one of the other three.
          float slim = length(instanceMatrix[0].xyz) / length(instanceMatrix[1].xyz);
          float pick = fract(instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.61);
          vec2 tile = slim < 0.9 ? vec2(0.5, 0.5) : pick < 0.4 ? vec2(0.0, 0.5) : pick < 0.75 ? vec2(0.5, 0.0) : vec2(0.0, 0.0);
          vMapUv = tile + clamp(uv, 0.004, 0.996) * 0.5;
        #endif`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          // The higher, the further it bends; neighbours are a little out of step.
          float gust = sin(time * 1.3 + instanceMatrix[3].x * 0.13 + instanceMatrix[3].z * 0.09);
          if (length(instanceMatrix[0].xyz) < 0.9 * length(instanceMatrix[1].xyz) && abs(position.y - 0.72) < 0.001) transformed *= 0.0; // poplars have no flat top
          // Bend with the real wind, whatever way the tree itself is turned.
          vec3 push = vec3(breeze.x, 0.0, breeze.y) * (0.35 + 0.65 * gust + 0.25 * sin(time * 4.1 + float(gl_InstanceID)));
          transformed += (transpose(mat3(instanceMatrix)) * push) / dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz) * transformed.y * transformed.y * length(instanceMatrix[1].xyz);
        #endif`,
      );
    // Leaves are lit the same from both sides.
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      THREE.ShaderChunk.normal_fragment_begin.replace(/float faceDirection = [^;]+;/, 'float faceDirection = 1.0;'),
    );
  };
  return material;
}

/** Canal water: waves running over each other, the sky mirrored at low angles, murky green looking straight down. */
function waterMaterial(time: { value: number }) {
  const material = new THREE.MeshStandardMaterial({ color: '#35564b', roughness: 0.07, metalness: 0, envMapIntensity: 2.2, depthWrite: false });
  material.onBeforeCompile = shader => {
    shader.uniforms.time = time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 onMap;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nonMap = (modelMatrix * vec4(position, 1.0)).xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec2 onMap;
        uniform float time;
        float waveHash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
        float waveNoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(waveHash(i), waveHash(i + vec2(1, 0)), f.x), mix(waveHash(i + vec2(0, 1)), waveHash(i + vec2(1, 1)), f.x), f.y);
        }
        float waves(vec2 p) {
          return waveNoise(p * 0.35 + time * vec2(0.35, 0.12)) + 0.5 * waveNoise(p * 0.9 - time * vec2(0.25, 0.5)) + 0.22 * waveNoise(p * 2.7 + time * vec2(0.9, -0.6));
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // Silt and depth: slow patches of lighter and darker water.
        diffuseColor.rgb *= 0.75 + 0.6 * waveNoise(onMap * 0.06 + time * 0.02);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          float here = waves(onMap);
          // From afar the waves melt into a smooth surface instead of glittering noise.
          float calm = 0.5 / (1.0 + length(vViewPosition) * 0.004);
          vec3 up = normalize(vec3((here - waves(onMap + vec2(0.25, 0.0))) * calm * 2.0, 1.0, (here - waves(onMap + vec2(0.0, 0.25))) * calm * 2.0));
          normal = normalize((viewMatrix * vec4(up, 0.0)).xyz);
        }`,
      );
  };
  return material;
}

/** `windows`: the share of them that is lit. Hides buildings of later years, paints the newest in history mode, and lets snow lie on roofs. */
function withYears<T extends THREE.Material>(material: T, windows?: { value: number }): T {
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, shared, windows && { lit: windows, homes: { value: windows === shared.lit ? 1 : 0 } });
    if (windows) {
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float lit, homes, now;\nfloat luck(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }')
        // The picture has all windows lit; the hour decides who is awake, always the same people first. Two or three windows
        // are one flat, some of its rooms are dark, and one end of a house may be livelier than the other.
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          vec2 pane = floor(vEmissiveMapUv * 8.0), flat_ = vec2(floor((pane.x + mod(pane.y, 2.0)) / 2.5), pane.y);
          totalEmissiveRadiance *= step(luck(flat_ + 17.0), lit * (0.55 + 0.9 * luck(floor(vEmissiveMapUv.xx) + 3.0))) * step(luck(pane), 0.72) * (0.6 + 0.6 * luck(pane + 31.0));
          // Staircases burn all night, one over the other.
          if (homes > 0.5 && mod(pane.x, 7.0) == 3.0 && pane.y > 0.0) totalEmissiveRadiance = emissive * vec3(0.62, 0.55, 0.36) * dot(emissiveColor.rgb, vec3(0.5)) * step(0.12, luck(pane.xx));
          // Somebody watches television.
          if (homes > 0.5 && luck(pane + 9.0) < 0.07) totalEmissiveRadiance *= vec3(0.45, 0.7, 1.25) * (0.55 + 0.6 * luck(vec2(floor(now * 3.0 + luck(pane) * 9.0), pane.x)));`);
    }
    if (material.name === 'trim') {
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vTrim;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvTrim = uv;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform float shops, dusk; varying vec2 vTrim;
          float trimHash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
          float trimNoise(vec2 p) {
            vec2 i = floor(p), f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(mix(trimHash(i), trimHash(i + vec2(1, 0)), f.x), mix(trimHash(i + vec2(0, 1)), trimHash(i + vec2(1, 1)), f.x), f.y);
          }`)
        // Bricks and rough plaster are too small to be made of triangles: they are drawn by the place on the wall.
        .replace('#include <color_fragment>', `#include <color_fragment>
          if (vTrim.y > 0.5) {
            vec3 face = normalize(cross(dFdx(vCity), dFdy(vCity)));
            vec2 p = vec2(dot(vCity.xz, normalize(vec2(-face.z, face.x) + 0.00001)), vCity.y);
            if (vTrim.y < 1.5) {
              vec2 brick = p * vec2(3.85, 11.8), blur = fwidth(brick);
              brick.x += 0.5 * mod(floor(brick.y), 2.0);
              float seen = 1.0 - smoothstep(0.3, 0.8, max(blur.x, blur.y));
              vec2 joint = smoothstep(vec2(0.47, 0.41) - blur, vec2(0.48, 0.43) + blur * 0.5, abs(fract(brick) - 0.5));
              diffuseColor.rgb *= 1.0 + (trimHash(floor(brick)) - 0.5) * 0.4 * seen;
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.45, 0.36), mix(0.14, max(joint.x, joint.y), seen) * 0.75);
            }
            // Blotches, streaks of rain from the top, dust from the street.
            diffuseColor.rgb *= 0.82 + 0.2 * trimNoise(p * 1.7) + 0.12 * trimNoise(p * 11.0) * (1.0 - smoothstep(0.02, 0.12, fwidth(p.y))) + 0.1 * trimNoise(p * vec2(5.0, 0.6));
            diffuseColor.rgb *= mix(vec3(0.8, 0.74, 0.66), vec3(1.0), smoothstep(0.0, 0.7, p.y + 0.35 * trimNoise(p * 2.6)));
          }`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += shops * (vTrim.x > 0.75 ? vec3(0.95, 0.78, 0.5) * 0.7 : vTrim.x > 0.4 ? vColor.rgb * 1.6 : vec3(0.0)) + (vTrim.x > 0.2 && vTrim.x < 0.4 ? vec3(2.2, 1.7, 1.0) * dusk : vec3(0.0));');
    }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float year;\nuniform float upTo, history, snow;')
      .replace(
        '#include <color_vertex>',
        `#include <color_vertex>
        if (history > 0.5 && year > 0.0 && year > upTo - 2.5) vColor.rgb = vec3(1.0, 0.32, 0.04);
        if (normal.y > 0.5) vColor.rgb = mix(vColor.rgb, vec3(0.9, 0.93, 0.97), snow);`,
      )
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nif (year > upTo) transformed *= 0.0;');
  };
  return material;
}

/** Rain or snow in a box that travels with the camera. */
function precipitation() {
  const count = 9000;
  const seeds = new Float32Array(count * 3).map(() => Math.random() * 80);
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(seeds, 3));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time: { value: 0 }, amount: { value: 0 }, flakes: { value: 0 }, eye: { value: new THREE.Vector3() } },
    vertexShader: `#include <common>
      #include <logdepthbuf_pars_vertex>
      uniform float time, flakes, amount; uniform vec3 eye; varying float show;
      void main() {
        vec3 p = position;
        p.y -= time * mix(34.0, 3.5, flakes);
        p.x += flakes * sin(time + position.z) * 1.5;
        p = mod(p - eye, 80.0) - 40.0;
        show = step(position.x / 80.0, amount);
        vec4 view = viewMatrix * vec4(p + eye, 1.0);
        gl_PointSize = clamp(mix(260.0, 130.0, flakes) / -view.z, 1.5, 26.0);
        gl_Position = projectionMatrix * view;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `#include <logdepthbuf_pars_fragment>
      uniform float flakes; varying float show;
      void main() {
        #include <logdepthbuf_fragment>
        vec2 c = gl_PointCoord - 0.5;
        float rain = step(abs(c.x), 0.045) * 0.4;
        float snow = smoothstep(0.5, 0.2, length(c)) * 0.9;
        float a = mix(rain, snow, flakes) * show;
        if (a < 0.02) discard;
        gl_FragColor = vec4(mix(vec3(0.72, 0.8, 0.88), vec3(1.0), flakes), a);
      }`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.visible = false;
  points.renderOrder = 40;
  return points;
}

type Add = (geometry: THREE.BufferGeometry, material: THREE.Material, order: number) => THREE.Mesh;

type Heard = Pick<Cell, 'trees' | 'areas' | 'waterways'>;

/** Something too heavy to keep for the whole city: it is built when the viewer comes near and dropped when they have gone. */
interface Plot {
  x: number;
  z: number;
  /** From how far it is seen, the height of the viewer counted in; metres. */
  far: number;
  /** Where its lamps throw light, as LampLight takes them. */
  lamps: number[];
  /** By steps, so that no frame waits for it. */
  build(): Generator<void, THREE.Mesh>;
}
/** Yards of a mahalla are built by squares of this size, metres. */
const TILE = 160;
/** Things of streets and yards one cannot walk through: from the back to the face, along; metres. */
const SOLID: Record<string, number[]> = { garage: [-3, 3, -1.6, 1.6], booth: [-2, 2, -2.5, 2.5], bins: [-1, 1, -2.5, 2.5], kiosk: [-1, 0.6, -1.3, 1.3] };

export class CityScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(45, 1, 5, 40_000);
  private controls: MapControls;
  private sun = new THREE.DirectionalLight();
  /** Carries the shadows of the whole neighbourhood; see air.ts. */
  private wide = new THREE.DirectionalLight('#000', 0);
  private sky = new THREE.HemisphereLight();
  private dome: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private reflections: THREE.PMREMGenerator;
  private reflected = new THREE.Scene();
  private environment: THREE.WebGLRenderTarget | null = null;
  private fog = new THREE.Fog('#fff', 1, 2);
  private falling = precipitation();
  private dim: THREE.Mesh;
  private abort = new AbortController();
  private observer: ResizeObserver;
  private index: CityIndex | null = null;
  private detailed = new Set<string>();
  /** null while a cell is being fetched. */
  private cells = new Map<string, THREE.Group | null>();
  private ready: { key: string; cell: Cell }[] = [];
  private pickable: THREE.Mesh[] = [];
  private walls3x3 = new Map<string, Obstacles[]>();
  private cards: SiteCard[] = [];
  private pins: THREE.InstancedMesh | null = null;
  /** May be asked for before the pins have loaded, by a link to a site. */
  private sitesShown = false;
  private series: Partial<Record<Stand['model'], Model>> = {};
  private dark = false;
  private lifted = false;
  private washes: Wash[] = [];
  /** Walls with their gates by square, car washes under an empty key. */
  private plots = new Map<string, Plot[]>();
  private built = new Map<Plot, THREE.Mesh>();
  private close = new THREE.Group();
  /** What is being worked out or built now, a few milliseconds a frame. */
  private job: Generator<void, void> | null = null;
  private transport: Transport | null = null;
  /** Parks of the whole city, null until they are known. */
  private grounds: Park[] | null = null;
  private lampCells = new Map<string | Plot, { spots: number[]; x: number; z: number }>();
  private lampVersion = 0;
  /** Main roads by square. */
  private mains = new Map<string, Road[]>();
  private lampLight: LampLight;
  /** Offices keep other hours than homes. */
  private offices = { value: 0 };
  private bridges: (Deck & { key: string; id: number })[] = [];
  private highlight: THREE.Mesh | null = null;
  private flight: { from: THREE.Vector3[]; to: THREE.Vector3[]; start: number; length: number } | null = null;
  private dirty = true;
  private shadowsDue = true;
  /** Something has been added on the way: one redraw a second is enough for all of it. */
  private shadowsLater = false;
  private shadowsAt = 0;
  private beat = 0;
  private valetAt = 0;
  private loading = true;
  /** The outline of the whole city is built. */
  private standing = false;
  private failedUntil = 0;
  private last = 0;
  /** Average frame time in ms, and when the sharpness was last changed. */
  private pace = { ms: 16, since: 0 };
  private sunDirection = new THREE.Vector3(0, 1, 0);
  /** Phones get a smaller neighbourhood and lighter shadows. */
  private light = matchMedia('(pointer: coarse)').matches;
  private radius = this.light ? 1600 : 3200;
  private events: SceneEvents;
  private actors = new Actors(this.light);
  private droppings = new Droppings();
  private player = new Player();
  private mode: Mode = 'fly';
  private spoken = -1;
  private picked = { x: 0, z: 0 };
  // The clock of the city from the first frame on, or at night it would flash with daylight.
  private date = tashkentNow().date;
  private hour = tashkentNow().hour;
  private clockAt = 0;
  private weather: Weather | null = null;
  private haze = true;
  /** What the two shadow maps were last drawn for. */
  private shaded = ['', ''];

  private time = { value: 0 };
  private stars = new Stars(this.time, () => (this.dirty = true));
  private flat = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness: 0.95, depthWrite: false, ...extra });
  // Everything flat lies at height 0 and is painted in this order without writing depth, so nothing flickers.
  private ground = this.flat('#b4bda0', { map: photo('grass.webp') });
  private green = this.flat('#a9c987', { map: photo('grass.webp') });
  private pitch = this.flat('#93a86b', { map: photo('grass.webp') });
  private turf = this.flat('#ffffff', { map: photo('grass.webp'), vertexColors: true, transparent: true });
  private court = this.flat('#ffffff', { map: photo('street.jpg'), vertexColors: true, transparent: true });
  // Transparent like the turf under it: opaque things are drawn first, whatever their order.
  private chalk = this.flat('#f1efe8', { transparent: true });
  private net = new THREE.MeshStandardMaterial({ map: textures.netting(), transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.6 });
  private goal = new THREE.MeshStandardMaterial({ color: '#f5f6f6', roughness: 0.5 });
  private landmarks = new THREE.Group();
  private unbuilt = [...LANDMARKS];
  private fountains: Fountains | null = null;
  /** A point of every fountain, decimetres. */
  private jets: number[][] = [];
  private parks: Parks | null = null;
  private plaza = this.flat('#e6e0d4', { map: photo('pavers.jpg') });
  private pothole = this.flat('#ffffff', { map: textures.pothole(), transparent: true });
  private manhole = this.flat('#ffffff', { map: textures.manhole(), transparent: true });
  // Bridges are solid: they do write depth.
  private concrete = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide });
  private apron = this.flat('#9d9f9f');
  private water = waterMaterial(this.time);
  private bank = this.flat('#a9a18d', { map: photo('street.jpg') });
  private rail = new THREE.MeshStandardMaterial({ color: '#8f9498', roughness: 0.35, metalness: 0.8 });
  private ballast = new THREE.MeshStandardMaterial({ map: textures.sleepers(), roughness: 1 });
  private pavement = new THREE.MeshStandardMaterial({ map: textures.paving(), roughness: 0.95 });
  private kerb = new THREE.MeshStandardMaterial({ color: '#c9c6be', roughness: 0.95 });
  private paint = this.flat('#eeece4');
  private arrows = this.flat('#ffffff', { map: textures.arrows(), transparent: true });
  private railing = new THREE.MeshStandardMaterial({ map: textures.railing(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.5 });
  private dashes = this.flat('#eeece4', { map: textures.dashes(), transparent: true });
  private path = this.flat('#cdbfa8');
  private street = this.flat('#ffffff', { map: photo('street.jpg'), emissive: '#ffb765', emissiveIntensity: 0 });
  private avenue = worn(this.flat('#8f9092', { map: photo('street.jpg'), emissive: '#ffa64d', emissiveIntensity: 0 }));
  private stains = this.flat('#ffffff', { map: textures.stains(), transparent: true });
  private runway = this.flat('#4a4c4f');
  private deck = worn(new THREE.MeshStandardMaterial({ color: '#8f9092', map: this.avenue.map, roughness: 0.95 }));
  private gravel = new THREE.MeshStandardMaterial({ color: '#8f877b', roughness: 1 });
  private deckPath = new THREE.MeshStandardMaterial({ color: '#cdbfa8', roughness: 0.95 });
  private chevrons = this.flat('#ffffff', { map: textures.chevrons(), transparent: true });
  private guard = new THREE.MeshStandardMaterial({ map: textures.guardRail(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.45, metalness: 0.3 });
  private signFaces = new THREE.MeshStandardMaterial({ map: textures.signFaces(), alphaTest: 0.5, roughness: 0.5 });
  private walls: THREE.MeshStandardMaterial;
  private glass: THREE.MeshStandardMaterial;
  private wallDepth = withYears(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }));
  /** Where the wind blows to, and how hard. */
  private breeze = { value: new THREE.Vector2(0.02, 0) };
  private leaves = leafMaterial(this.time, this.breeze);
  private trim = withYears(new THREE.MeshStandardMaterial({ name: 'trim', vertexColors: true, roughness: 0.8 }));
  private plaster = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  private dressing = new Dressing(STREET, kind => (kind === 'grate' ? 0.02 : KERB), this.trim, this.leaves); // a grate lies on the ground beside the raised pavement
  private yards = new Dressing(YARD, () => 0, this.trim, this.leaves);
  private metal = models.actorMaterial().material;
  private bulb = new THREE.MeshBasicMaterial({ toneMapped: false });
  /** Dark ground along the walls. */
  private foot = withYears(new THREE.MeshBasicMaterial({ name: 'foot', color: '#000', vertexColors: true, alphaMap: textures.fade(), transparent: true, opacity: 0.5, depthWrite: false }));
  private shapes = {
    tree: treeGeometry(false),
    farTree: treeGeometry(true),
    parked: models.parkedCar(),
    parkedNear: models.car(),
    lamps: [models.lamp(), models.yardLamp(), models.lantern()],
    bulbs: [new THREE.BoxGeometry(0.66, 0.06, 0.26).translate(1.9, 7.88, 0), new THREE.SphereGeometry(0.15, 8, 6).translate(0.95, 5.9, 0), new THREE.SphereGeometry(0.24, 10, 8).translate(0, 3.68, 0)],
  };

  constructor(container: HTMLElement, events: SceneEvents) {
    this.events = events;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true, stencil: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.renderer.shadowMap.enabled = true;
    const canvas = this.renderer.domElement;
    canvas.tabIndex = 0;
    canvas.setAttribute('role', 'application');
    canvas.setAttribute('aria-label', 'Трёхмерная модель Ташкента. Стрелки двигают город.');
    container.append(canvas);

    const [day, tower] = [textures.facade(false), textures.facade(true)];
    this.walls = withYears(new THREE.MeshStandardMaterial({ map: day.map, emissiveMap: day.light, emissive: '#fff', emissiveIntensity: 0, normalMap: day.relief, vertexColors: true, roughness: 0.85 }), shared.lit);
    this.glass = withYears(new THREE.MeshStandardMaterial({ map: photo('glass.jpg'), emissiveMap: tower.light, emissive: '#fff', emissiveIntensity: 0, normalMap: photo('glass-normal.jpg', false), metalnessMap: photo('glass-metal.jpg', false), roughnessMap: photo('glass-rough.jpg', false), vertexColors: true, roughness: 0.6, metalness: 0.9 }), this.offices);
    this.ground.map!.repeat.set(120_000 / 16, 120_000 / 16);
    this.bank.map!.repeat.set(1 / 8, 1 / 8);
    this.plaza.map!.repeat.set(4, 4);
    // The photographed pavers are brown; the squares of the city are light granite.
    this.plaza.color.setRGB(2.9, 3.6, 4.3);
    for (const m of [this.avenue, this.street]) m.map!.repeat.set(1 / 8, 1 / 8); // a cell is a whole number of repeats
    this.dashes.map!.repeat.set(1, 1 / 9);
    this.ballast.map!.repeat.set(1, 1 / 2.4);
    this.pavement.map!.repeat.set(1, 1 / PAVEMENT);

    this.scene.fog = this.fog;
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(120_000, 120_000).rotateX(-Math.PI / 2), this.ground);
    plane.renderOrder = -20;
    // The ground writes no depth, so once all that is painted on it is there, an unseen plane hides what lies below, except in the pits.
    const lid = new THREE.Mesh(plane.geometry, models.LID);
    lid.position.y = -0.015;
    lid.renderOrder = -1;
    this.scene.add(lid);
    plane.receiveShadow = true;
    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(30_000, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: { ...air, zenith: { value: css('#fff') }, fogColor: { value: css('#fff') }, sun: { value: this.sunDirection }, moon: { value: new THREE.Vector4() }, glow: { value: 1 }, night: { value: 0 }, cover: { value: 0 }, time: this.time },
        vertexShader: 'varying vec3 dir; void main() { dir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        // Colours are mixed as they look on the screen, like the haze over the city, or there would be a seam at the horizon.
        fragmentShader: `varying vec3 dir; uniform vec3 zenith, sun; uniform vec4 moon; uniform float glow, night, cover, time;
          ${HAZE}
          ${CLOUDS}
          void main() {
            vec3 d = normalize(dir), low = haze(d);
            float s = max(dot(d, airSun.xyz), 0.0), m = dot(d, moon.xyz);
            vec3 c = mix(low, zenith, pow(clamp(d.y, 0.0, 1.0), 0.5));
            // Dust scatters light forward: a wide aureole, a bright one, and the disc.
            c = mix(c, airGlow, airSun.w * 0.55 * pow(s, 9.0));
            c += vec3(1.0, 0.9, 0.72) * (pow(s, 90.0) * 0.22 + pow(s, 2600.0) * 2.0) * glow;
            // The lit side of the moon looks at the sun; the edge of the shadow is half an ellipse.
            vec3 across = normalize(airSun.xyz - moon.xyz * dot(airSun.xyz, moon.xyz) + 0.0001), q = (d - moon.xyz) / 0.0122;
            float disc = smoothstep(0.99990, 0.99993, m), side = dot(q, across), up = dot(q, q) - side * side;
            c = mix(c, vec3(0.96, 0.95, 0.88), disc * night * (1.0 - cover * cover) * smoothstep(-0.1, 0.1, side + (moon.w * 2.0 - 1.0) * sqrt(max(1.0 - up, 0.0))));
            c += vec3(0.35, 0.4, 0.55) * night * (1.0 - cover * cover) * moon.w * 0.3 * pow(max(m, 0.0), 60.0);
            if (d.y > 0.02) {
              vec2 p = cloudPlane(d, time);
              float thick = cloudThickness(p, cover);
              // Clouds take the colour of the low sun from below, and at night are a little lighter than the sky.
              vec3 lit = mix(mix(low, vec3(1.0), 0.6 * (1.0 - night)), airGlow, airSun.w * (0.25 + 0.5 * s) * (1.0 - cover));
              lit *= 1.0 + night * 0.25;
              c = mix(c, mix(lit, lit * 0.76, clouds(p + 0.35)), thick * smoothstep(0.02, 0.2, d.y) * 0.85);
            }
            gl_FragColor = sRGBTransferEOTF(vec4(clamp(c, 0.0, 1.0), 1.0));
            #include <colorspace_fragment>
          }`,
      }),
    );
    this.dome.renderOrder = -30;
    this.dome.frustumCulled = false;
    // The first thing drawn after the shadow maps, before anything that reads them.
    this.dome.onBeforeRender = () => relate(this.sun.shadow.matrix, this.wide.shadow.matrix);
    this.reflections = new THREE.PMREMGenerator(this.renderer);
    this.reflected.add(new THREE.Mesh(this.dome.geometry, this.dome.material));
    this.lampLight = new LampLight(textures.spot(), this.light);
    for (const [light, size] of [[this.sun, this.light ? 1024 : 2048], [this.wide, this.light ? 2048 : 4096]] as const) {
      light.castShadow = true;
      light.shadow.mapSize.setScalar(size);
      light.shadow.autoUpdate = false;
      // A share of the 9 km depth: 18 cm. Ten times more and nobody shorter than a bus had a shadow.
      light.shadow.bias = -0.00002;
    }
    this.renderer.shadowMap.autoUpdate = true; // each of the two says itself when it is due
    // It gets no push along the normals, so the depth has to forgive more, the more so the lower the sun.
    this.wide.shadow.radius = 1.6;
    this.sun.shadow.radius = 1.3;
    // Darkens the city behind the metro map.
    this.dim = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'void main() { gl_FragColor = vec4(0.02, 0.05, 0.08, 0.62); }' }),
    );
    this.dim.frustumCulled = false;
    this.dim.renderOrder = 50;
    this.dim.visible = false;
    this.scene.add(plane, this.dome, this.sun, this.sun.target, this.wide, this.wide.target, this.sky, this.actors.group, this.droppings.group, this.falling, this.dim, this.stars.group, this.dressing.group, this.yards.group, this.close);

    this.camera.rotation.order = 'YXZ';
    this.controls = new MapControls(this.camera, canvas);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.12, minDistance: 25, maxDistance: 14_000, maxPolarAngle: 1.52, zoomToCursor: true });
    this.controls.listenToKeyEvents(canvas);
    this.controls.addEventListener('change', () => (this.dirty = true));
    this.controls.addEventListener('start', () => (this.flight = null));
    this.camera.position.set(-520, 620, 1250);

    const { signal } = this.abort;
    let down = [0, 0];
    canvas.addEventListener('pointerdown', e => {
      down = [e.clientX, e.clientY];
      if (this.mode !== 'fly') canvas.setPointerCapture(e.pointerId);
      // With a mouse the view follows it freely; Esc gives the pointer back.
      if (this.mode === 'walk' && e.pointerType === 'mouse' && document.pointerLockElement !== canvas) void Promise.resolve(canvas.requestPointerLock()).catch(() => {});
    });
    canvas.addEventListener('pointermove', e => {
      const locked = document.pointerLockElement === canvas;
      if (this.mode !== 'walk' || !(locked || canvas.hasPointerCapture(e.pointerId))) return;
      // A finger pulls the picture along, as in street panoramas; a free mouse turns the head.
      const turn = locked ? -0.0024 : 0.004;
      this.player.body.heading -= e.movementX * turn;
      this.player.pitch = THREE.MathUtils.clamp(this.player.pitch + e.movementY * turn, -1.2, 1.3);
    });
    canvas.addEventListener('pointerup', e => {
      if (e.button === 0 && this.mode === 'fly' && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 5) this.pick(e);
    });
    canvas.addEventListener('dblclick', e => {
      if (this.mode !== 'fly') return;
      const point = this.ray(e).ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0)), new THREE.Vector3());
      if (point) this.flyTo(point.x, point.z, Math.max(120, this.camera.position.distanceTo(this.controls.target) * 0.4));
    });
    addEventListener('keydown', e => {
      if (this.mode === 'fly' || e.target instanceof HTMLInputElement) return;
      const command = commandFor(e.code);
      if (command) {
        this.hold(command, true);
        e.preventDefault();
      } else if (e.code === 'Escape') this.leave();
    }, { signal });
    addEventListener('keyup', e => {
      const command = commandFor(e.code);
      if (command) this.hold(command, false);
    }, { signal });
    addEventListener('blur', () => this.player.held.clear(), { signal });

    this.observer = new ResizeObserver(() => {
      const { clientWidth: w, clientHeight: h } = container;
      if (!w || !h) return;
      this.renderer.setSize(w, h);
      this.camera.aspect = w / h;
      this.frameView();
    });
    this.observer.observe(container);
    this.relight();
    void this.start();
    void this.loadSeries();
    this.renderer.setAnimationLoop(now => this.frame(now));
  }

  private async start() {
    const { signal } = this.abort;
    try {
      const whole = json<Record<string, Cell>>('overview.json', signal);
      whole.catch(() => {});
      // The city works without them.
      const washes = json<Wash[]>('washes.json', signal).catch(error => (signal.aborted || console.error('No car washes', error), []));
      const index = await json<CityIndex>('index.json', signal);
      this.washes = await washes;
      const looks = washLooks(this.washes);
      this.plots.set('', this.washes.map((wash, i) => ({ x: wash[0], z: wash[1], far: 1100, lamps: washLights(wash), build: () => this.carWash(wash, looks[i]) })));
      this.detailed = new Set(index.cells);
      this.index = index;
      this.events.onProgress(0.15);
      // The city appears from the middle outwards instead of a blank screen until all of it is ready.
      const { x, z } = this.controls.target;
      const away = ([key]: [string, Cell]) => { const [a, b] = cellOrigin(key); return Math.hypot(a + 500 - x, b + 500 - z); };
      let until = performance.now() + 30;
      const cells = Object.entries(await whole).sort((a, b) => away(a) - away(b));
      this.events.onProgress(0.4);
      // Only now, or it would hold up the city itself.
      const later = Promise.all([json<Transport>('transport.json', signal), json<SiteCard[]>('sites.json', signal)]);
      later.catch(() => {}); // reported below, unless the overview has failed first
      for (const [key, cell] of cells) this.mains.set(key, cell.roads.filter(r => r.c < 2));
      for (const [i, [key, cell]] of cells.entries()) {
        this.scene.add(this.build(key, cell));
        this.actors.addRoads(key, cell);
        if (performance.now() < until) continue;
        this.redraw();
        this.events.onProgress(0.4 + (0.45 * i) / cells.length);
        await new Promise(resolve => setTimeout(resolve));
        if (signal.aborted) return;
        until = performance.now() + 30;
      }
      this.standing = true;
      performance.mark('city-stands');
      this.redraw();
      // The city works without them.
      json<Record<string, Mark[]>>('marks.json', signal).then(lanes => {
        for (const [key, marks] of Object.entries(lanes)) this.scene.add(this.paintLanes(key, marks));
        this.redraw();
      }).catch(error => signal.aborted || console.error('No lane lines', error));
      const [transport, cards] = await later;
      if (signal.aborted) return;
      clearThings(transport);
      const { billboard = [] } = transport.things;
      transport.things.billboard = billboard.filter((_, i) => !onWash(this.washes, billboard[i - (i % 4)], billboard[i - (i % 4) + 1], 1));
      this.transport = transport;
      this.actors.setTransport(transport, cards);
      this.metro = transport.metro.flatMap(line => line.stops.map(([name, x, z]) => ({ name, line: line.name, colour: line.colour, x, z })));
      this.metroDoors = transport.entrances;
      this.fountains = new Fountains(transport.fountains);
      this.jets = transport.fountains.map(f => (f.p ?? f.j)!.slice(0, 2));
      this.scene.add(this.fountains.group);
      this.placePins(cards);
      // The city works without them.
      json<ParksData>('parks.json', signal).then(data => {
        this.scene.add((this.parks = new Parks(data)).group);
        this.grounds = data.parks;
        this.relight();
      }).catch(error => {
        this.grounds = [];
        if (!signal.aborted) console.error('No rides in the parks', error);
      });
      this.fence(transport);
      this.unbuilt.push(...transport.stadiums.map(arena));
      this.scene.add(this.landmarks);
      this.relight();
      this.redraw();
    } catch (error) {
      this.fail(error);
    }
  }

  private async loadSeries() {
    for (const name of ['block4', 'block5', 'block6'] as const) {
      try {
        this.series[name] = await loadModel(name);
      } catch (error) {
        console.error(`${name}: plain walls stay`, error);
      }
    }
  }

  private fail(error: unknown) {
    if (this.abort.signal.aborted) return;
    console.error(error);
    loadModels();
    this.events.onError();
  }

  private redraw() {
    this.dirty = true;
    this.shadowsDue = true;
  }

  // ---------- building the city ----------

  private build(key: string, cell: Cell) {
    const group = new THREE.Group();
    const [x, z] = cellOrigin(key);
    group.position.set(x, 0, z);
    const add: Add = (geometry, material, order) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.renderOrder = order;
      mesh.receiveShadow = true;
      group.add(mesh);
      return mesh;
    };
    const areas = (kind: string, material: THREE.Material, order: number) => {
      const list = cell.areas.filter(a => a.k === kind);
      if (list.length) add(areaGeometry(list), material, order);
    };
    const roads = (c: number, material: THREE.Material, order: number) => {
      const list = cell.roads.filter(r => r.c === c && !r.y);
      if (!list.length) return;
      add(c < 2 ? roadGeometry(list) : mergeGeometries([ribbonGeometry(list), capGeometry(list)]), material, order);
    };
    areas('green', this.green, -19);
    // Fields of odd shape keep a plain patch of grass; the others are laid over it.
    const odd = cell.areas.filter(a => a.k === 'pitch' && !pitch(a.p, 'other'));
    if (odd.length) add(areaGeometry(odd), this.pitch, -18);
    // Every shore has a strip of concrete or trodden earth.
    const shores = cell.areas.filter(a => a.k === 'water').map(a => ({ p: [...a.p, a.p[0], a.p[1]], w: 34 }));
    const banks = [...cell.waterways.map(({ p, w }) => ({ p, w: w + 32 })), ...shores];
    if (banks.length) add(ribbonGeometry(banks), this.bank, -17.5);
    const fields = cell.areas.filter(a => a.k === 'pitch').map(a => pitch(a.p, a.s ?? 'other')).filter(f => !!f);
    if (fields.length) {
      const [grown, laid] = [true, false].map(natural => fields.filter(f => f.natural === natural).map(f => f.surface));
      if (grown.length) add(mergeGeometries(grown), this.turf, -17.9);
      if (laid.length) add(mergeGeometries(laid), this.court, -17.9);
      add(mergeGeometries(fields.map(f => f.lines)), this.chalk, -17.8);
      const [frames, nets] = [fields.map(f => f.frames).filter(g => !!g), fields.map(f => f.nets).filter(g => !!g)];
      if (frames.length) add(mergeGeometries(frames), this.goal, 0).castShadow = true;
      if (nets.length) add(mergeGeometries(nets), this.net, 0);
    }
    areas('water', this.water, -17);
    if (cell.waterways.length) add(ribbonGeometry(cell.waterways), this.water, -17);
    areas('apron', this.apron, -16);
    areas('plaza', this.plaza, -16);
    roads(4, this.runway, -15);
    const tracks = cell.roads.filter(t => t.c === 2);
    if (tracks.length) {
      const { bed, rails } = railGeometry(tracks);
      add(bed, this.ballast, 0);
      for (const g of rails) add(g, this.rail, 0);
    }
    roads(3, this.path, -13);
    roads(0, this.street, -11);
    roads(1, this.avenue, -10);
    this.paintRoads(cell, add);
    if (cell.fences.length) {
      const { kerb, panels } = fenceGeometry(cell.fences);
      add(kerb, this.kerb, 0);
      add(panels, this.railing, 0).castShadow = true;
    }
    if (cell.kerbs) add(kerbGeometry(cell.kerbs), this.kerb, 0);
    if (cell.guards) add(panelGeometry(cell.guards, 0, 0.8, 4), this.guard, 0);
    this.raise(cell, add);
    if (cell.holes.length) {
      add(holeGeometry(cell.holes, false), this.pothole, -8);
      add(holeGeometry(cell.holes, true), this.manhole, -8);
    }
    this.signs(cell, add);
    if (cell.pavements.length) {
      const { top, stone } = pavementGeometry(cell.pavements);
      add(top, this.pavement, 0);
      add(stone, this.kerb, 0);
    }
    const ordinary = plain(key, cell);
    for (const tower of [false, true]) {
      const list = ordinary.filter(b => (b.k === Kind.tower) === tower);
      if (!list.length) continue;
      const { geometry, starts } = buildingGeometry(list);
      const mesh = add(geometry, tower ? this.glass : this.walls, 0);
      mesh.castShadow = true;
      mesh.customDepthMaterial = this.wallDepth;
      mesh.userData = { list, starts };
      this.pickable.push(mesh);
    }
    const trees = openTrees(key, cell);
    this.park(group, cell.parked, trees);
    if (trees.length) group.add((group.userData.trees = this.plant(trees)));
    group.userData.heard = { trees, areas: cell.areas.filter(a => a.k === 'water'), waterways: cell.waterways };
    if (cell.lamps.length || cell.bridgeLamps) {
      group.userData.unlit = cell; // their kind depends on the main roads, which may come later
    }
    group.userData.key = key;
    const solid = obstacles(x, z, cell.buildings);
    group.userData.solids = [solid];
    for (const road of cell.roads) if (road.y) this.bridges.push({ key, id: group.id, path: makePath(road.p, [x, z], road.w / 10, false, false, road.y), cover: road.cover });
    this.walls3x3.set(key, [...(this.walls3x3.get(key) ?? []), solid]);
    return group;
  }

  /** Leaves the cars of a square where they stand, in place of those that stood there before. */
  private park(group: THREE.Group, parked: number[], trees: number[]) {
    const before = group.userData.parked as THREE.InstancedMesh | undefined;
    before?.removeFromParent();
    before?.dispose();
    group.userData.parked = undefined;
    if (!parked.length) return;
    const cars = new THREE.InstancedMesh(this.shapes.parked, this.metal, parked.length / 3);
    const matrix = new THREE.Matrix4();
    for (let i = 0; i < cars.count; i++) {
      const [px, pz, degrees] = parked.slice(i * 3, i * 3 + 3);
      const car = carOf(px + pz, this.light);
      const [length, height, width] = car.size;
      cars.setMatrixAt(i, matrix.makeRotationY((-degrees * Math.PI) / 180).scale(new THREE.Vector3(length / 4.4, height / 1.44, width / 1.74)).setPosition(px / 10, 0, pz / 10));
      cars.setColorAt(i, css(colourOf(car, px + pz)));
    }
    cars.castShadow = cars.receiveShadow = true;
    group.add((group.userData.parked = cars));
    cars.userData = { places: parked, under: underTrees(parked, trees), away: new Map<number, THREE.Matrix4>() };
  }

  /** Everything painted on level roads, and the asphalt in their corners. */
  private paintRoads(cell: Cell, add: Add) {
    const tapers = cornerGeometry(cell.tapers ?? []);
    const lines = [tapers.line, stopGeometry(cell.stops ?? []), crossingGeometry(cell.crossings)].filter(g => g.index!.count);
    if (lines.length) add(mergeGeometries(lines), this.paint, -9);
    if (cell.tapers) add(tapers.surface, this.avenue, -10);
    if (cell.corners) add(cornerGeometry(cell.corners).surface, this.avenue, -11);
    if (cell.middles) add(middleGeometry(cell.middles), this.avenue, -10.5);
    const stains = stainGeometry(cell.stops ?? []);
    if (stains.index!.count) add(stains, this.stains, -9.5);
    if (cell.arrows) add(arrowGeometry(cell.arrows), this.arrows, -8);
    const gores = cell.gores?.filter(g => !g.y);
    if (!gores?.length) return;
    const { surface, hatching } = goreGeometry(gores);
    // Drawn in the order of the paint on the ground, not by height.
    add(surface, this.avenue, -10);
    add(hatching, this.chevrons, -9);
  }

  /** Bridges with their ramps, and underpasses. */
  private raise(cell: Cell, add: Add) {
    const up = cell.roads.filter(r => r.y);
    const solids = [bridgeGeometry(up), spanGeometry(cell.spans ?? []), trackGeometry(cell.tracks ?? []), worksGeometry(cell.works ?? [])].filter(g => g.getAttribute('position').count);
    if (solids.length) add(mergeGeometries(solids), this.concrete, 0).castShadow = true;
    if (!up.length) return;
    for (const [list, look] of [[up.filter(r => r.c < 2), this.deck], [up.filter(r => r.c === 2), this.gravel], [up.filter(r => r.c === 3), this.deckPath]] as const) {
      if (!list.length) continue;
      add(look === this.deck ? roadGeometry(list) : mergeGeometries([deckGeometry(list), capGeometry(list)]), look, 0).castShadow = true;
    }
    const pits = pitGeometry(up);
    if (pits.index!.count) add(pits, models.PIT, -2);
    const gores = cell.gores?.filter(g => g.y);
    if (gores?.length) {
      const { surface, hatching } = goreGeometry(gores);
      add(surface, this.deck, 0);
      add(hatching, this.chevrons, 1);
    }
  }

  /** Lane lines of the main roads. They come after the city: nobody sees them from above. */
  private paintLanes(key: string, marks: Mark[]) {
    const group = new THREE.Group();
    const [x, z] = cellOrigin(key);
    group.position.set(x, 0, z);
    for (const [list, order] of [[marks.filter(m => !m.y), -9], [marks.filter(m => m.y), 1]] as const) {
      const { solid, dashed } = markingGeometry(list);
      for (const [geometry, look] of [[solid, this.paint], [dashed, this.dashes]] as const) {
        if (!geometry.index!.count) continue;
        const mesh = new THREE.Mesh(geometry, look);
        mesh.renderOrder = order;
        mesh.receiveShadow = true;
        group.add(mesh);
      }
    }
    return group;
  }

  private signs(cell: Cell, add: Add) {
    const posts: THREE.BufferGeometry[] = [];
    if (cell.signs) {
      const signs = signGeometry(cell.signs);
      posts.push(signs.posts);
      add(signs.faces, this.signFaces, 0);
    }
    if (cell.boards) {
      const boards = boardGeometry(cell.boards);
      posts.push(boards.posts);
      const look = new THREE.MeshStandardMaterial({ map: textures.directions(cell.boards), roughness: 0.6 });
      add(boards.faces, look, 0).userData.own = look;
    }
    if (posts.length) add(mergeGeometries(posts), this.concrete, 0).castShadow = true;
  }

  private plant(trees: number[]) {
    const mesh = new THREE.InstancedMesh(this.shapes.tree, this.leaves, trees.length / 2);
    const matrix = new THREE.Matrix4();
    const [position, rotation, scale] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()];
    const up = new THREE.Vector3(0, 1, 0);
    const color = new THREE.Color();
    for (let i = 0; i < mesh.count; i++) {
      const [x, z] = [trees[i * 2], trees[i * 2 + 1]];
      const hash = ((x * 73 + z * 151) % 997) / 997;
      const poplar = hash > 0.86;
      const height = poplar ? 13 + hash * 6 : 5.5 + hash * 6;
      scale.set(height * (poplar ? 0.8 : 1.05), height, height * (poplar ? 0.8 : 1.05));
      matrix.compose(position.set(x / 10, 0, z / 10), rotation.setFromAxisAngle(up, hash * 40), scale);
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, poplar ? color.setRGB(0.5, 0.72, 0.42) : color.setRGB(1.4 + hash * 0.4, 1.75 + ((hash * 7) % 1) * 0.5, 1.2 + hash * 0.3));
    }
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  /** Walls of a square, things of its streets and yards: what is worked out from the map and not kept in it. */
  private *furnish(key: string, group: THREE.Group, cell: Cell): Generator<void, void> {
    const ways = waysAround(key, this.mains, k => this.cells.get(k)?.userData.cell);
    const { lots, parked, street, yard } = yield* furnish(key, cell, ways, { washes: this.washes, transport: this.transport!, parks: this.grounds! });
    yield* this.dressing.prepare(street);
    yield* this.yards.prepare(yard);
    if (this.cells.get(key) !== group) return; // left behind meanwhile
    this.dressing.add(key, street);
    this.yards.add(key, yard);
    this.enclose(key, group, lots, [...street, ...yard]);
    if (lots.length) {
      this.park(group, parked, group.userData.heard.trees);
      this.valetAt = 0;
    }
    this.dirty = this.shadowsLater = true;
  }

  /** Puts up the walls of a square: plain ones for who looks from afar, full ones to be built near the viewer; and lets nobody through them. */
  private enclose(key: string, group: THREE.Group, list: Lot[], things: Dressed[]) {
    const [ox, oz] = cellOrigin(key);
    this.clearPlots(key);
    const tiles = new Map<string, Lot[]>();
    for (const lot of list) {
      const k = `${Math.floor(lot.ax / TILE)}_${Math.floor(lot.az / TILE)}`;
      tiles.set(k, [...(tiles.get(k) ?? []), lot]);
    }
    const build = function* (this: CityScene, tile: Lot[]) {
      const mesh = new THREE.Mesh(yield* lotsGeometry(tile), this.trim), leaves = vines(tile);
      if (leaves) mesh.add(new THREE.Mesh(leaves, this.leaves));
      mesh.position.set(ox, 0, oz);
      return mesh;
    }.bind(this);
    this.plots.set(key, [...tiles].map(([k, tile]) => {
      const [i, j] = k.split('_').map(Number);
      return { x: ox + (i + 0.5) * TILE, z: oz + (j + 0.5) * TILE, far: 340, lamps: gateLights(tile).map((v, n) => (n % 3 ? (n % 3 < 2 ? v + oz : v) : v + ox)), build: () => build(tile) };
    }));
    const before = group.userData.afar as THREE.InstancedMesh | undefined;
    before?.removeFromParent();
    before?.dispose();
    group.userData.afar = list.length ? wallsAfar(list, this.plaster) : undefined;
    if (list.length) group.add(group.userData.afar);
    const boxes = things.flatMap(({ kind, x, z, angle }) => (SOLID[kind] ? [rect(x - ox, z - oz, angle, SOLID[kind])] : []));
    const [houses, old] = group.userData.solids as Obstacles[], fences = obstacles(ox, oz, [...walls(list).map(wall), ...boxes]);
    this.walls3x3.set(key, [...this.walls3x3.get(key)!.filter(o => o !== old), fences]);
    group.userData.solids = [houses, fences];
    group.userData.lots = list;
  }
  private *carWash(place: Wash, look: number): Generator<void, THREE.Mesh> {
    const [x, z, angle, bays, kind] = place;
    const wash = new THREE.Mesh(yield* washGeometry(bays, kind, look), this.trim);
    wash.position.set(x, 0, z);
    wash.rotation.y = (-angle * Math.PI) / 180;
    if (bays) {
      const ground = new THREE.Mesh(apron(place), this.street);
      ground.renderOrder = -12;
      wash.add(ground);
    }
    for (const { ahead, aside } of washParts(bays, kind, look).filter(p => p.kind === 'brushes')) for (const { make, x, y, z, axis } of BRUSHES) {
      const brush = new THREE.Mesh(make(), this.trim);
      brush.position.set(ahead + x, y, aside + z);
      brush.userData.axis = axis;
      wash.add(brush);
    }
    return wash;
  }
  private clearPlots(key: string) {
    for (const plot of this.plots.get(key) ?? []) this.pull(plot);
    this.plots.delete(key);
  }
  private pull(plot: Plot) {
    const thing = this.built.get(plot);
    if (!thing) return;
    this.built.delete(plot);
    if (this.lampCells.delete(plot)) this.lampVersion++;
    this.close.remove(thing);
    thing.traverse(o => o instanceof THREE.Mesh && o.geometry.dispose());
  }
  private *construct(plot: Plot, key: string): Generator<void, void> {
    const thing = yield* plot.build();
    if (!this.plots.get(key)?.includes(plot)) return thing.geometry.dispose(); // left behind meanwhile
    // What is painted on the ground throws no shadow.
    thing.traverse(o => Object.assign(o, { receiveShadow: true, castShadow: o.renderOrder >= 0 }));
    this.built.set(plot, thing);
    this.lampCells.set(plot, { x: plot.x - CELL / 2, z: plot.z - CELL / 2, spots: plot.lamps });
    this.lampVersion++;
    this.close.add(thing);
    this.dirty = true;
    // The plain walls have thrown the same shadow far and wide already.
    if (key) this.shaded[0] = '';
    else this.shadowsLater = true;
  }

  /** Goes on with the long work, but for no more than a few milliseconds: the picture has to move. Where it moves slowly anyway an eighth more is not seen. */
  private work() {
    const until = performance.now() + Math.max(3.5, this.pace.ms / 8);
    while (performance.now() < until && (this.job ??= this.nextJob())) if (this.job.next().done) this.job = null;
  }
  /** The nearest thing left to be done: a square to furnish, walls or a car wash to build. Drops those left behind on the way. */
  private nextJob(): Generator<void, void> | null {
    const { x, z } = this.controls.target, { y } = this.camera.position;
    let least = Infinity, next: (() => Generator<void, void>) | null = null;
    if (this.transport && this.grounds && y < 700) {
      for (const [key, group] of this.cells) {
        const cell = group?.userData.cell as Cell | undefined;
        if (!cell) continue;
        const [ox, oz] = cellOrigin(key);
        const away = Math.hypot(Math.max(ox - x, 0, x - ox - CELL), Math.max(oz - z, 0, z - oz - CELL));
        if (away > (this.light ? 300 : 900) || away >= least) continue;
        const known = this.knownAround(key);
        if (known > (group!.userData.known ?? -1)) [least, next] = [away, () => ((group!.userData.known = known), this.furnish(key, group!, cell))];
      }
    }
    for (const [key, list] of this.plots) {
      for (const plot of list) {
        const away = Math.hypot(plot.x - x, plot.z - z, y), stands = this.built.has(plot);
        if (stands && away > plot.far * 1.25) {
          this.pull(plot);
          this.dirty = true;
        } else if (!stands && away < plot.far && away < least) [least, next] = [away, () => this.construct(plot, key)];
      }
    }
    return next && next();
  }
  /** How many of the squares around one have come; -1 while some are on the way: roads may run in from them. */
  private knownAround(key: string) {
    const [i, j] = key.split('_').map(Number);
    let known = 0;
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) {
      const near = `${a}_${b}`;
      if (!this.detailed.has(near)) continue;
      if (this.cells.get(near)) known++;
      else if (this.awayFrom(near) < this.radius) return -1;
    }
    return known;
  }

  /** Avenues have tall white lamps, side streets old yellow ones, and paths far from any road have lanterns. */
  private lamps(key: string, { lamps, bridgeLamps = [], roads }: Cell) {
    const [ox, oz] = cellOrigin(key);
    const near = (list: Road[], x: number, z: number, wanted: (c: number) => boolean) => list.some(({ p, w, c }) => {
      if (!wanted(c)) return false;
      const reach = w / 2 + 60;
      for (let i = 2; i < p.length; i += 2) {
        if (x < Math.min(p[i - 2], p[i]) - reach || x > Math.max(p[i - 2], p[i]) + reach || z < Math.min(p[i - 1], p[i + 1]) - reach || z > Math.max(p[i - 1], p[i + 1]) + reach) continue;
        const [dx, dz] = [p[i] - p[i - 2], p[i + 1] - p[i - 1]];
        const t = THREE.MathUtils.clamp(((x - p[i - 2]) * dx + (z - p[i - 1]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
        if (Math.hypot(x - p[i - 2] - dx * t, z - p[i - 1] - dz * t) < reach) return true;
      }
      return false;
    });
    const mains = waysAround(key, this.mains);
    const places: THREE.Matrix4[][] = [[], [], []];
    const well: boolean[][] = [[], [], []];
    const spots: number[] = [];
    const stand = (x: number, z: number, degrees: number, y: number, kind: number) => {
      const angle = (degrees * Math.PI) / 180;
      // The light falls a little further out over the road than the lamp itself hangs.
      const out = [3, 1.5, 0][kind];
      const spot = [ox + x / 10 + Math.cos(angle) * out, oz + z / 10 + Math.sin(angle) * out];
      spots.push(...spot, kind);
      well[kind].push(health(spot[0], spot[1]) !== 'dead');
      places[kind].push(new THREE.Matrix4().makeRotationY(-angle).setPosition(x / 10, y / 10, z / 10));
    };
    for (let i = 0; i < lamps.length; i += 3) {
      const [x, z] = [lamps[i], lamps[i + 1]];
      stand(x, z, lamps[i + 2], 0, near(mains, x, z, c => c < 2) ? 0 : near(roads, x, z, c => c < 2) ? 1 : near(roads, x, z, c => c === 3) ? 2 : 0);
    }
    for (let i = 0; i < bridgeLamps.length; i += 4) stand(bridgeLamps[i], bridgeLamps[i + 1], bridgeLamps[i + 2], bridgeLamps[i + 3], 0);
    this.lampCells.set(key, { spots, x: ox, z: oz });
    this.lampVersion++;
    const group = new THREE.Group();
    places.forEach((list, kind) => {
      if (!list.length) return;
      const post = new THREE.InstancedMesh(this.shapes.lamps[kind], this.metal, list.length);
      const bulb = new THREE.InstancedMesh(this.shapes.bulbs[kind], this.bulb, list.length);
      list.forEach((m, i) => {
        post.setMatrixAt(i, m);
        bulb.setMatrixAt(i, m);
        bulb.setColorAt(i, css(LAMPS[kind][1]).multiplyScalar(well[kind][i] ? 1.15 : 0.03));
      });
      post.castShadow = true;
      group.add(post, bulb);
    });
    return group;
  }

  /** From the middle of a square to the point of interest. */
  private awayFrom(key: string) {
    const [x, z] = cellOrigin(key);
    return Math.hypot(x + CELL / 2 - this.controls.target.x, z + CELL / 2 - this.controls.target.z);
  }

  /** Loads the blocks around the point of interest and drops the ones left behind. */
  private stream(now: number) {
    if (!this.index) return;
    const { radius } = this;
    const distance = (key: string) => this.awayFrom(key);
    for (const [key, group] of this.cells) {
      if (!group || distance(key) < radius * 1.35) continue;
      this.scene.remove(group);
      const gone = new Set<THREE.Object3D>(group.children);
      this.pickable = this.pickable.filter(m => !gone.has(m));
      this.walls3x3.set(key, this.walls3x3.get(key)!.filter(o => !group.userData.solids.includes(o)));
      this.actors.removeWalks(key);
      this.bridges = this.bridges.filter(b => b.id !== group.id);
      for (const child of group.children as THREE.Mesh[]) {
        if (!child.geometry) continue; // models standing in for blocks share theirs
        if (child instanceof THREE.InstancedMesh) child.dispose(); // the shape itself is shared
        else child.geometry.dispose();
        const own: THREE.MeshStandardMaterial | undefined = child.userData.own;
        own?.map?.dispose();
        own?.dispose();
      }
      this.cells.delete(key);
      for (const name of [key, `${key} doors`]) if (this.lampCells.delete(name)) this.lampVersion++;
      this.dressing.remove(key);
      this.yards.remove(key);
      this.clearPlots(key);
      this.redraw();
    }
    this.refine(distance);
    // As many blocks as fit into a few milliseconds: the city fills in fast and the picture still moves.
    const until = performance.now() + 14;
    for (let next = this.ready.shift(); next; next = performance.now() < until ? this.ready.shift() : undefined) {
      const group = this.build(next.key, next.cell);
      this.actors.addWalks(next.key, next.key, next.cell);
      group.userData.cell = next.cell;
      this.cells.set(next.key, group);
      this.scene.add(group);
      this.redraw();
    }
    let pending = [...this.cells.values()].filter(g => !g).length;
    if (now > this.failedUntil && pending < 12) {
      const missing = this.index.cells.filter(key => !this.cells.has(key) && distance(key) < radius).sort((a, b) => distance(a) - distance(b));
      for (const key of missing.slice(0, 12 - pending)) {
        pending++;
        this.cells.set(key, null);
        json<Cell>(`${key}.json`, this.abort.signal).then(
          cell => this.ready.push({ key, cell: clearWashes(key, cell, this.washes) }),
          error => {
            this.cells.delete(key);
            this.failedUntil = performance.now() + 5000;
            this.fail(error);
          },
        );
      }
    }
    // Once the blocks around the viewer stand, the rest arrives without a word.
    const waiting = !this.standing || this.index.cells.some(key => distance(key) < 1100 && !this.cells.get(key));
    if (!waiting) loadModels();
    if (!waiting && this.loading) this.events.onProgress(1);
    if (waiting !== this.loading) this.events.onLoading((this.loading = waiting));
  }

  /** Swaps typical blocks near the viewer for models with photographed walls; by night their own lit windows look better. */
  private exchange(distance: (key: string) => number) {
    if (Object.keys(this.series).length < 3) return;
    let budget = 1;
    for (const wall of this.pickable) {
      if (wall.material !== this.walls) continue;
      const { list, starts, stands } = wall.userData as { list: Building[]; starts: number[]; stands?: THREE.Group };
      const wanted = !this.dark && !shared.history.value && this.camera.position.y < (stands ? 900 : 700) && distance(wall.parent!.userData.key) < (this.light ? 600 : 1100) * (stands ? 1.3 : 1); // leaves later than it comes, so nothing blinks at the border
      if (wanted === !!stands || (wanted && !budget)) continue;
      const year = wall.geometry.getAttribute('year') as THREE.BufferAttribute;
      if (stands) {
        wall.parent!.remove(stands);
        for (const m of stands.children) (m as THREE.InstancedMesh).dispose();
      }
      const places: Record<Stand['model'], THREE.Matrix4[]> = { block4: [], block5: [], block6: [] };
      list.forEach((b, i) => {
        const stand = standIn(b);
        if (!stand) return;
        if (wanted) places[stand.model].push(...stand.matrices);
        // 255 is later than any year shown: the plain walls disappear while the model stands there.
        (year.array as Uint8Array).fill(wanted ? 255 : b.y ? b.y - YEAR_ZERO : 0, starts[i], starts[i + 1] ?? year.count);
      });
      year.needsUpdate = true;
      wall.userData.stands = undefined;
      if (wanted) {
        budget--;
        const group = (wall.userData.stands = new THREE.Group());
        for (const [name, matrices] of Object.entries(places) as [Stand['model'], THREE.Matrix4[]][]) {
          if (!matrices.length) continue;
          for (const { geometry, material } of this.series[name]!) {
            const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
            matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
            mesh.castShadow = mesh.receiveShadow = true;
            group.add(mesh);
          }
        }
        wall.parent!.add(group);
      }
      this.redraw();
    }
  }

  /** The parked cars nearest to the viewer are drawn by the actors, with real models; their plain copies step aside. */
  private valet(x: number, z: number, close: boolean) {
    const near: { number: number; x: number; z: number; heading: number; under: boolean; range: number; mesh: THREE.InstancedMesh; i: number }[] = [];
    const meshes: THREE.InstancedMesh[] = [];
    const reach = this.light ? 35 : 75;
    for (const [key, group] of this.cells) {
      const mesh = group?.userData.parked as THREE.InstancedMesh | undefined;
      if (!mesh) continue;
      const [cx, cz] = cellOrigin(key);
      if (mesh.userData.away.size) meshes.push(mesh);
      if (!close || !group!.visible || x < cx - reach || z < cz - reach || x > cx + 1000 + reach || z > cz + 1000 + reach) continue;
      const places = mesh.userData.places as number[];
      for (let i = 0; i < places.length; i += 3) {
        const range = Math.hypot(cx + places[i] / 10 - x, cz + places[i + 1] / 10 - z);
        if (range < reach) near.push({ number: places[i] + places[i + 1], x: cx + places[i] / 10, z: cz + places[i + 1] / 10, heading: (places[i + 2] * Math.PI) / 180, under: mesh.userData.under[i / 3], range, mesh, i: i / 3 });
      }
    }
    this.actors.parked = near.sort((a, b) => a.range - b.range).slice(0, this.light ? 15 : 60);
    const wanted = new Map<THREE.InstancedMesh, Set<number>>(meshes.map(m => [m, new Set()]));
    for (const { mesh, i } of this.actors.parked as typeof near) wanted.set(mesh, (wanted.get(mesh) ?? new Set()).add(i));
    for (const [mesh, set] of wanted) {
      const away = mesh.userData.away as Map<number, THREE.Matrix4>;
      for (const [i, matrix] of away) if (!set.has(i)) {
        mesh.setMatrixAt(i, matrix);
        away.delete(i);
        mesh.instanceMatrix.needsUpdate = true;
      }
      for (const i of set) if (!away.has(i)) {
        const matrix = new THREE.Matrix4();
        mesh.getMatrixAt(i, matrix);
        away.set(i, matrix);
        mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0));
        mesh.instanceMatrix.needsUpdate = true;
      }
    }
  }

  /** Balconies, cornices and entrances for the blocks close to the viewer. */
  private refine(distance: (key: string) => number) {
    this.exchange(distance);
    for (const [key, group] of this.cells) {
      const trees = group?.userData.trees as THREE.InstancedMesh | undefined;
      const parked = group?.userData.parked as THREE.InstancedMesh | undefined;
      if (group?.userData.unlit && this.mains.size && distance(key) < 3000) {
        group.add((group.userData.lamps = this.lamps(key, group.userData.unlit)));
        group.userData.unlit = undefined;
        this.redraw();
      }
      if (group?.userData.afar) (group.userData.afar as THREE.InstancedMesh).visible = !shared.history.value && this.camera.position.y < 900 && distance(key) < 1700;
      if (group?.userData.lamps) (group.userData.lamps as THREE.Group).visible = distance(key) < (this.night > 0.3 ? 3000 : 1600);
      if (parked) {
        parked.visible = this.camera.position.y < 900 && distance(key) < 2400;
        // The full model only where one can stand next to it.
        parked.geometry = this.camera.position.y < 60 && distance(key) < 720 ? this.shapes.parkedNear : this.shapes.parked;
      }
      if (trees) {
        const slack = trees.geometry === this.shapes.tree ? 1.3 : 1;
        trees.geometry = this.camera.position.y < 300 * slack && distance(key) < 800 * slack ? this.shapes.tree : this.shapes.farTree;
      }
    }
    let budget = 1;
    for (const wall of this.pickable) {
      const group = wall.parent!;
      const trim = wall.userData.trim as THREE.Mesh | undefined;
      const wanted = this.camera.position.y < (trim ? 900 : 700) && wall.material === this.walls && distance(group.userData.key) < (this.light ? 600 : 1000) * (trim ? 1.3 : 1);
      if (wanted && !trim && budget) {
        budget--;
        const mesh = new THREE.Mesh(detailGeometry((wall.userData.list as Building[]).filter(b => !standIn(b))), this.trim);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.customDepthMaterial = this.wallDepth;
        group.add((wall.userData.trim = mesh));
        const foot = new THREE.Mesh(footGeometry(wall.userData.list as Building[]), this.foot);
        foot.renderOrder = 1;
        group.add((wall.userData.foot = foot));
        const [ox, oz] = [group.position.x, group.position.z];
        this.lampCells.set(`${group.userData.key} doors`, { x: ox, z: oz, spots: frontLights(wall.userData.list as Building[]).map((v, i) => (i % 3 === 0 ? v + ox : i % 3 === 1 ? v + oz : v + 3)) });
        this.lampVersion++;
        for (const b of wall.userData.list as Building[]) {
          if (!b.u || !b.n || b.h < 66) continue;
          const { x, z, angle, length, height } = frontOf(b);
          const width = Math.min(24, Math.max(9, length * 0.36));
          const board = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.86, width * 0.086), new THREE.MeshStandardMaterial({ map: textures.nameBoard(b.n), roughness: 0.6 }));
          board.position.set(x + Math.cos(angle) * 5.36, height - 0.34, z + Math.sin(angle) * 5.36);
          board.rotation.y = Math.PI / 2 - angle;
          mesh.add(board);
        }
        this.redraw();
      } else if (!wanted && trim) {
        group.remove(trim, wall.userData.foot);
        (wall.userData.foot as THREE.Mesh).geometry.dispose();
        if (this.lampCells.delete(`${group.userData.key} doors`)) this.lampVersion++;
        trim.geometry.dispose();
        for (const board of trim.children as THREE.Mesh[]) {
          board.geometry.dispose();
          (board.material as THREE.MeshStandardMaterial).map?.dispose();
          (board.material as THREE.Material).dispose();
        }
        wall.userData.trim = undefined;
        this.redraw();
      }
    }
  }

  /** Builds the famous places one a frame, nearest first, and hides those too far or not yet standing. */
  private erect() {
    if (!this.index) return;
    const from = this.camera.position;
    const away = ({ clear: [[x, z]] }: Landmark) => Math.hypot(x - from.x, z - from.z);
    if (this.unbuilt.length) {
      const next = this.unbuilt.reduce((a, b) => (away(b) < away(a) ? b : a));
      this.unbuilt.splice(this.unbuilt.indexOf(next), 1);
      const group = next.build();
      const building = card(next, group);
      group.userData = { landmark: next, building };
      for (const mesh of group.children as THREE.Mesh[]) {
        mesh.userData = { list: [building], starts: [0] };
        this.pickable.push(mesh);
      }
      this.landmarks.add(group);
      this.glow();
      this.redraw();
    }
    for (const group of this.landmarks.children) {
      const { landmark, building } = group.userData as { landmark?: Landmark; building: Building };
      if (landmark) group.visible = away(landmark) < 2500 + building.h * 8 && (building.y ?? YEAR_ZERO) - YEAR_ZERO <= shared.upTo.value;
    }
  }

  // ---------- every frame ----------

  private frame(now: number) {
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.pace.ms += (Math.min(200, now - this.last) - this.pace.ms) * 0.04;
    this.last = now;
    // Slow machines get a softer picture rather than a jerky one.
    if (now - this.pace.since > 2500 && !this.loading) {
      const sharp = this.renderer.getPixelRatio();
      const best = Math.min(devicePixelRatio, 1.5);
      // Down only: going back up would make the picture breathe.
      const next = this.pace.ms > 32 ? Math.max(Math.min(best, 0.8), sharp * 0.85) : sharp;
      if (next !== sharp) {
        this.renderer.setPixelRatio(next);
        this.dirty = true;
      }
      this.pace.since = now;
    }
    const { target } = this.controls;
    if (this.mode !== 'fly') {
      this.move(dt);
      this.ride(dt, now);
    }
    else {
      if (this.flight) {
        const { from, to, start, length } = this.flight;
        const t = Math.min(1, (now - start) / length);
        const ease = t * t * (3 - 2 * t);
        target.lerpVectors(from[0], to[0], ease);
        this.camera.position.lerpVectors(from[1], to[1], ease);
        // Rise on the way, so long flights do not cut through towers.
        this.camera.position.y += Math.sin(Math.PI * t) * Math.min(1500, from[0].distanceTo(to[0]) * 0.25);
        if (t === 1) this.flight = null;
        this.dirty = true;
      }
      target.clamp(new THREE.Vector3(-14_000, 0, -13_000), new THREE.Vector3(11_500, 0, 16_500));
      this.controls.update();
    }
    this.stream(now);
    this.erect();
    this.work();
    for (const things of [this.dressing, this.yards]) if (things.update(target.x, target.z, this.camera.position.y)) [this.dirty, this.shaded[0]] = [true, ''];
    for (const thing of this.built.values()) for (const { rotation, userData: { axis } } of thing.children) if (axis) rotation[axis as 'y' | 'z'] = now / 250;
    this.time.value = now / 1000;
    shared.now.value = (now / 1000) % 1000;

    const distance = this.mode === 'fly' ? this.camera.position.distanceTo(target) : 90;
    const clock = this.hour * 3600 + (now - this.clockAt) / 1000;
    const view = { x: target.x, z: target.z, distance, hour: this.hour, clock, month: Number(this.date.slice(5, 7)), wind: this.weather?.windFrom ?? 90 };
    const visitor = this.mode === 'fly' ? null : { body: this.player.body, driving: this.mode === 'drive' };
    if (now - this.valetAt > 400) {
      this.valetAt = now;
      this.valet(target.x, target.z, distance < 260);
      this.findMetro(target.x, target.z);
    }
    if (this.actors.update(dt, now, view, visitor)) this.dirty = true;
    if (this.droppings.update(now, { x: view.x, z: view.z, clock, cars: this.actors.parked, light: this.light, own: visitor?.driving ? visitor.body : null, birds: this.actors.droppers, rain: this.weather?.rain ?? 0, surface: this.actors.surface }, this.camera)) this.dirty = true;
    if (this.fountains?.update(now, view, this.breeze.value)) this.dirty = true;
    if (this.parks?.update(now, view)) this.dirty = true;
    // Moving shadows at a third of the frame rate look just as good.
    if (this.actors.close && ++this.beat % 3 === 0) this.sun.shadow.needsUpdate = true;
    if (this.falling.visible) {
      this.falling.material.uniforms.time.value = now / 1000;
      this.falling.material.uniforms.eye.value.copy(this.camera.position);
      this.dirty = true;
    }
    if (!this.dirty) return;
    this.dirty = false;

    this.camera.near = this.mode === 'fly' ? Math.max(1, distance * 0.02) : 0.25;
    this.camera.updateProjectionMatrix();
    this.dome.position.copy(this.camera.position);
    this.stars.group.position.copy(this.camera.position);
    const smog = this.haze ? Math.min(1, (this.weather?.pm25 ?? 0) / 160) : 0;
    const wet = Math.min(1, ((this.weather?.rain ?? 0) + (this.weather?.snow ?? 0)) / 3);
    const murk = Math.max(smog, wet * 0.7);
    this.fog.near = lerp(1500 + distance, 60 + distance * 0.6, murk ** 0.6);
    this.fog.far = lerp(9000 + distance * 2.5, 2400 + distance * 1.7, murk ** 0.6);
    if (this.shadowsLater && now - this.shadowsAt > 1000) [this.shadowsLater, this.shadowsDue] = [false, true];
    // While blocks pour in, shadows of the whole neighbourhood are redrawn a few times a second, not for each of them.
    if (this.shadowsDue && (now - this.shadowsAt > 300 || !this.ready.length)) {
      this.shaded = ['', ''];
      this.shadowsDue = false;
      this.shadowsAt = now;
    }
    this.shade(distance);
    // Lamps stand only in the blocks that are loaded: from high up the avenues shine by themselves.
    this.avenue.emissiveIntensity = this.night * 0.035 * THREE.MathUtils.smoothstep(distance, 1200, 4000);
    if (this.bulb.visible) this.lampLight.update(this.renderer, target.x, target.z, distance, now, this.lampVersion, shared.shops.value, this.lampCells.values());
    this.renderer.render(this.scene, this.camera);
    this.actors.shades(true);
  }

  /** Keeps the sharp shadow map over what is close to the viewer and the wide one over the neighbourhood. */
  private shade(distance: number) {
    const turned = this.sunDirection.toArray().map(v => v.toFixed(4)).join();
    // One map in a frame; the wide one goes first, as it is the one that leaves holes.
    this.wide.shadow.needsUpdate = this.aim(this.wide, 1, distance * 2.2, 320, 3200, turned);
    if (this.aim(this.sun, 0, distance * 0.42, 48, 700, turned)) this.sun.shadow.needsUpdate = true;
    if (!this.wide.shadow.needsUpdate) return;
    // What moves would leave its shadow behind in a map that is drawn so rarely.
    this.actors.shades(false);
    if (this.sun.shadow.map) {
      this.shaded[0] = this.sun.shadow.needsUpdate ? '' : this.shaded[0];
      this.sun.shadow.needsUpdate = false;
      this.dirty = true;
    }
  }

  /** Points a light at the part of the city in view; true when its shadows have to be drawn again. */
  private aim(light: THREE.DirectionalLight, n: 0 | 1, reach: number, least: number, most: number, turned: string) {
    const { target } = this.controls;
    const { shadow } = light;
    const size = least * 1.25 ** Math.ceil(Math.log(THREE.MathUtils.clamp(reach, least, most) / least) / Math.log(1.25) - 0.001);
    // Move the shadow area in coarse steps: redrawing it every frame is expensive and makes edges crawl.
    const snap = size / 6;
    const x = Math.round(target.x / snap) * snap;
    const z = Math.round(target.z / snap) * snap;
    const key = `${size}_${x}_${z}_${turned}`;
    if (this.shaded[n] === key) return false;
    this.shaded[n] = key;
    Object.assign(shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 10, far: 9000 });
    shadow.camera.updateProjectionMatrix();
    shadow.normalBias = (2.2 * size) / shadow.mapSize.x;
    if (n) shadow.bias = (-1.6 * size) / shadow.mapSize.x / Math.max(this.sunDirection.y, 0.2) / 9000;
    // Whole texels only, or every step would make all shadow edges shiver.
    const texel = (2 * size) / shadow.mapSize.x;
    const right = new THREE.Vector3(0, 1, 0).cross(this.sunDirection).normalize();
    const up = this.sunDirection.clone().cross(right);
    const centre = new THREE.Vector3(x, 0, z);
    const [u, v] = [centre.dot(right), centre.dot(up)];
    centre.addScaledVector(right, Math.round(u / texel) * texel - u).addScaledVector(up, Math.round(v / texel) * texel - v);
    light.target.position.copy(centre);
    light.position.copy(centre).addScaledVector(this.sunDirection, 4500);
    return true;
  }

  private nearby(x: number, z: number) {
    const [cx, cz] = cellKey(x, z).split('_').map(Number);
    const result: Obstacles[] = [];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) result.push(...(this.walls3x3.get(`${cx + i}_${cz + j}`) ?? []));
    return result;
  }

  private move(dt: number) {
    const { player, camera } = this;
    const { body } = player;
    const { x, z } = body;
    // Houses do not reach down into an underpass.
    player.step(this.mode as 'walk' | 'drive', dt, (body.y ?? 0) < -2.5 ? [] : this.nearby(x, z), this.actors.cars.agents.filter(c => c.path)); // the others are not on the road now
    const [cx, cz] = cellKey(x, z).split('_').map(Number);
    const decks = this.bridges.filter(({ key }) => key.split('_').map(Number).every((n, i) => Math.abs(n - [cx, cz][i]) < 2));
    const under = footing(decks, body.x, body.z, body.y ?? 0);
    if (under) Object.assign(body, { y: under.y + (under.y ? DECK : 0), climb: under.climb * (under.dx * Math.cos(body.heading) + under.dz * Math.sin(body.heading) > 0 ? 1 : -1) });
    else if (footing(decks, x, z, body.y ?? 0)) Object.assign(body, { x, z, speed: 0 }); // held back by the parapet
    else body.y = (body.y ?? 0) - 1; // set down over a cutting: falls to its floor
    const y = body.y ?? 0;
    this.controls.target.set(body.x, 0, body.z);
    if (this.mode === 'walk') {
      camera.position.set(body.x, y + 1.7, body.z);
      camera.rotation.set(player.pitch, -body.heading - Math.PI / 2, 0);
    } else {
      const [dx, dz] = [Math.cos(body.heading), Math.sin(body.heading)];
      camera.position.lerp(new THREE.Vector3(body.x - dx * 8.5, y + 3.4, body.z - dz * 8.5), 1 - Math.exp(-dt * 7));
      camera.lookAt(body.x + dx * 5, y + 1.3, body.z + dz * 5);
      const kmh = Math.round(Math.abs(body.speed) * 3.6);
      if (kmh !== this.spoken) this.events.onSpeed((this.spoken = kmh));
    }
    this.dirty = true;
  }

  // ---------- controls for the page ----------

  hold(command: Command, on: boolean) {
    if (on) this.player.held.add(command);
    else this.player.held.delete(command);
  }

  /** Steps down to the street at the middle of the view. */
  enter(mode: 'walk' | 'drive', colour?: string) {
    const { x, z } = this.controls.target;
    const { body } = this.player;
    if (mode === 'drive') {
      const road = this.actors.nearestRoad(x, z);
      if (!road) return;
      Object.assign(body, road);
      if (colour) this.actors.setOwnColour(colour);
      this.camera.position.set(body.x - Math.cos(body.heading) * 8.5, 3.4, body.z - Math.sin(body.heading) * 8.5);
    } else {
      const look = this.camera.getWorldDirection(new THREE.Vector3());
      const wanted = Math.atan2(look.z, look.x), lane = this.lane(x, z, wanted);
      const [sx, sz] = lane ?? freeSpot(this.nearby(x, z), x, z);
      Object.assign(body, { x: sx, z: sz, y: 0, heading: lane?.[2] ?? openHeading(this.nearby(sx, sz), sx, sz, wanted), speed: 0 });
      this.player.pitch = 0.05;
    }
    this.select(null);
    this.flight = null;
    this.setMode(mode);
    this.renderer.domElement.focus();
  }

  /** A guest comes to a mahalla by the street and not over somebody's wall: the nearest street, if there are walls about, and the way along it nearest to the wanted one. */
  private lane(x: number, z: number, wanted: number): [x: number, z: number, heading: number] | null {
    const key = cellKey(x, z), [ox, oz] = cellOrigin(key);
    const { cell, lots = [] } = (this.cells.get(key)?.userData ?? {}) as { cell?: Cell; lots?: Lot[] };
    if (!cell || !lots.some(l => Math.hypot(ox + l.ax - x, oz + l.az - z) < 40)) return null;
    let least = 60, best: [number, number, number] | null = null;
    for (const { p, c, y } of cell.roads) {
      if (c || y) continue;
      const path = makePath(p, [ox, oz], 0), near = nearestOn(path, x, z);
      if (near.distance >= least) continue;
      const at = along(path, near.s), side = Math.cos(wanted) * at.dx + Math.sin(wanted) * at.dz < 0 ? -1 : 1;
      [least, best] = [near.distance, [at.x, at.z, Math.atan2(at.dz * side, at.dx * side)]];
    }
    return best;
  }

  /** On a phone a card covers the lower half: the picture moves up, so that what the card tells about stays in sight. */
  lift(on: boolean) {
    this.lifted = on;
    this.frameView();
  }
  private frameView() {
    const { clientWidth: w, clientHeight: h } = this.renderer.domElement;
    if (this.lifted) this.camera.setViewOffset(w, h, 0, Math.round(h * 0.2), w, h);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
    this.dirty = true;
  }

  leave() {
    if (this.mode === 'fly') return;
    const { x, z, heading } = this.player.body;
    if (this.taxi) {
      this.taxi = null;
      this.show('taxi', null);
      this.events.onTaxi(null);
    }
    this.setMode('fly');
    this.camera.position.set(x - Math.cos(heading) * 10, 6, z - Math.sin(heading) * 10);
    this.flyTo(x, z, 320);
  }

  /** What is around the listener in the middle of the view, for the sound of the city. Cheap: only the blocks next to it. */
  hearing(): Hearing {
    const { x, z } = this.controls.target;
    const month = Number(this.date.slice(5, 7));
    let trees = 0, water = Infinity;
    const [cx, cz] = cellKey(x, z).split('_').map(Number);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const key = `${cx + i}_${cz + j}`;
      const heard: Heard | undefined = this.cells.get(key)?.userData.heard;
      if (!heard) continue;
      const [ox, oz] = cellOrigin(key);
      const [lx, lz] = [(x - ox) * 10, (z - oz) * 10];
      for (let n = 0; n < heard.trees.length; n += 2) if (Math.hypot(heard.trees[n] - lx, heard.trees[n + 1] - lz) < 600) trees++;
      for (const a of heard.areas) water = Math.min(water, toLine(a.p, lx, lz, true) / 10);
      for (const w of heard.waterways) water = Math.min(water, Math.max(0, toLine(w.p, lx, lz) - w.w / 2) / 10);
    }
    if (month >= SEASON[0] && month <= SEASON[1]) for (const [fx, fz] of this.jets) water = Math.min(water, Math.hypot(fx / 10 - x, fz / 10 - z));
    return {
      height: this.camera.position.y, hour: this.hour, month, trees,
      rain: this.weather?.rain ?? 0, wind: this.weather?.wind ?? 6,
      ...this.actors.around(x, z),
      water: water < 100 ? water : null,
      teahouse: null, // teahouses come from another branch
    };
  }

  /** The person on foot or behind the wheel, else the middle of the view; null from too high to be anywhere. */
  whereAmI(): { x: number; z: number } | null {
    if (this.mode !== 'fly') return this.player.body;
    return this.camera.position.distanceTo(this.controls.target) < 1500 ? this.controls.target : null;
  }

  /** Where the building last clicked stands. */
  wherePicked() {
    return { ...this.picked };
  }
  /** The building last clicked. */
  flyToPicked() {
    this.flyTo(this.picked.x, this.picked.z, 170);
  }
  walkToPicked() {
    this.controls.target.set(this.picked.x, 0, this.picked.z);
    this.enter('walk');
  }
  zoom(factor: number) {
    const { target } = this.controls;
    const to = target.clone().add(this.camera.position.clone().sub(target).multiplyScalar(factor));
    if (to.distanceTo(target) < this.controls.minDistance || to.distanceTo(target) > this.controls.maxDistance) return;
    this.flight = { from: [target.clone(), this.camera.position.clone()], to: [target.clone(), to], start: performance.now(), length: 350 };
  }
  faceNorth() {
    const { target } = this.controls;
    const flat = Math.hypot(this.camera.position.x - target.x, this.camera.position.z - target.z);
    this.flight = { from: [target.clone(), this.camera.position.clone()], to: [target.clone(), new THREE.Vector3(target.x, this.camera.position.y, target.z + flat)], start: performance.now(), length: 700 };
  }
  /** The view as text for the address bar. */
  view() {
    return [...this.controls.target.toArray().filter((_, i) => i !== 1), ...this.camera.position.toArray()].map(Math.round).join(',');
  }
  restore(view: string) {
    const n = view.split(',').map(Number);
    if (n.length !== 5 || !n.every(Number.isFinite)) return;
    if (this.mode !== 'fly') this.setMode('fly');
    // A flight still under way would carry the camera off again.
    this.flight = null;
    this.controls.target.set(n[0], 0, n[1]);
    this.camera.position.set(n[2], Math.max(5, n[3]), n[4]);
    this.redraw();
  }

  private setMode(mode: Mode) {
    if (mode !== 'walk' && document.pointerLockElement) document.exitPointerLock();
    this.mode = mode;
    this.player.held.clear();
    this.controls.enabled = mode === 'fly';
    this.camera.fov = mode === 'walk' ? 65 : mode === 'drive' ? 58 : 45;
    this.redraw();
    this.events.onMode(mode);
  }

  private metro: MetroStop[] = [];
  private metroDoors: number[] = [];
  private metroSaid: MetroStop | null = null;
  private nearestStop(x: number, z: number) {
    return this.metro.reduce<MetroStop | null>((best, s) => (best && Math.hypot(best.x - x, best.z - z) <= Math.hypot(s.x - x, s.z - z) ? best : s), null);
  }
  private findMetro(x: number, z: number) {
    let stop: MetroStop | null = null;
    if (this.mode === 'fly') stop = this.actors.metro.visible ? this.nearestStop(x, z) : null;
    else if (this.mode === 'walk') {
      const { body } = this.player;
      const doors = this.metroDoors;
      for (let i = 0; i < doors.length; i += 3) if (Math.hypot(doors[i] - body.x, doors[i + 1] - body.z) < 14) stop = this.nearestStop(doors[i], doors[i + 1]);
    }
    if (stop !== this.metroSaid) this.events.onMetro((this.metroSaid = stop));
  }

  showMetro(on: boolean) {
    this.actors.metro.visible = this.dim.visible = on;
    this.dirty = true;
  }

  /** Shows only what stood by the end of `year`; null is today. */
  showYear(year: number | null) {
    shared.upTo.value = year === null ? 254 : year <= 1985 ? 0 : year - YEAR_ZERO;
    shared.history.value = year === null ? 0 : 1;
    // When they were put up nobody knows.
    this.close.visible = this.yards.group.visible = year === null;
    this.select(null);
    this.redraw();
  }

  showConstellations(on: boolean) {
    this.stars.figures.visible = on;
    this.dirty = true;
  }

  setHaze(on: boolean) {
    this.haze = on;
    this.relight();
  }

  setMoment(date: string, hour: number, weather: Weather | null) {
    if (hour !== this.hour || date !== this.date) this.clockAt = performance.now();
    Object.assign(this, { date, hour, weather });
    this.relight();
  }

  /** Sun, sky, seasons and weather for the chosen moment. */
  /** Stops drawing while something covers the city. */
  pause(on: boolean) {
    this.player.held.clear();
    this.renderer.setAnimationLoop(on ? null : now => this.frame(now));
  }
  private night = 0;
  /** Lamps, windows and floodlights of the famous places. */
  private glow() {
    this.landmarks.traverse(o => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m?.name === 'lit') m.emissiveIntensity = this.night * 0.9;
      if (m?.name === 'crown') m.emissiveIntensity = 0.15 + this.night * 1.6;
      if (m?.name === 'flood') m.emissiveIntensity = this.night * 0.85;
    });
  }
  private relight() {
    const [x, height, z] = sunVector(this.date, this.hour);
    const moon = moonVector(this.date, this.hour);
    const { cloud = 0, rain = 0, snow = 0, snowDepth = 0, pm25 = 0, wind = 6, windFrom = 90 } = this.weather ?? {};
    // Calm air barely stirs the leaves, 60 km/h bends the crowns.
    const force = 0.008 + Math.min(60, wind) * 0.0016;
    this.breeze.value.set(-Math.sin((windFrom * Math.PI) / 180) * force, Math.cos((windFrom * Math.PI) / 180) * force);
    const look = skyAt(height, x > 0);
    const night = 1 - THREE.MathUtils.smoothstep(height, -0.16, 0.04);
    const overcast = (cloud / 100) ** 2;
    const smog = this.haze ? Math.min(1, (pm25 ?? 0) / 160) : 0;
    // Clouds are as bright as the light that is left for them, dust yellows the foot of the sky more than its top.
    const dull = (colour: THREE.Color, dust: number) => colour
      .lerp(css('#a9b4bd').multiplyScalar(0.06 + 0.94 * (1 - night)), overcast * 0.85)
      .lerp(css('#b9a27f').multiplyScalar(0.12 + 0.88 * (1 - night)), smog ** 0.7 * dust);
    const { uniforms } = this.dome.material;
    uniforms.zenith.value = dull(look.zenith, 0.12).clone().convertLinearToSRGB();
    this.fog.color.copy(dull(look.horizon, 0.7));
    uniforms.fogColor.value = this.fog.color.clone().convertLinearToSRGB();
    // Changed in place: every material holds these very objects.
    const { r, g, b } = dull(look.glow, 0.45).clone().convertLinearToSRGB();
    Object.assign(air.airGlow.value, { r, g, b });
    Object.assign(air.airSun.value, { x, y: height, z, w: look.tint * (1 - overcast * 0.85) });
    uniforms.moon.value.set(...moon.to, moon.lit);
    this.stars.setMoment(this.date, this.hour, height, cloud, smog, moon.to);
    uniforms.night.value = night;
    uniforms.cover.value = cloud / 100;
    uniforms.glow.value = THREE.MathUtils.smoothstep(height, -0.03, 0.02) * (1 - overcast * 0.95);

    // By night the same light plays the moon, if there is one; both are out when they change places.
    const sunlit = look.light * (1 - overcast * 0.8) * (1 - smog * 0.4);
    const moonlit = moon.lit * 0.75 * THREE.MathUtils.smoothstep(moon.to[1], 0.02, 0.3) * THREE.MathUtils.smoothstep(-height, 0.08, 0.2) * (1 - overcast * 0.8);
    if (sunlit > 0) this.sunDirection.set(x, Math.max(height, 0.05), z).normalize();
    else this.sunDirection.set(moon.to[0], Math.max(moon.to[1], 0.2), moon.to[2]).normalize();
    this.sun.color.copy(sunlit > 0 ? look.sun : css('#a9bcff'));
    this.sun.intensity = sunlit + moonlit;
    this.sky.color.copy(look.zenith).lerp(css('#fff'), 0.4 * (1 - night)).lerp(css('#6573a0'), night);
    this.sky.groundColor.copy(css('#a08e6e').multiplyScalar(1 - night * 0.6));
    // The lamps of a big city never let its sky go black.
    this.sky.intensity = look.sky + overcast * 0.8 * (1 - night) + night * 1.5;
    this.renderer.toneMappingExposure = look.exposure * (1 + overcast * 0.12);
    this.environment?.dispose();
    this.environment = this.reflections.fromScene(this.reflected, 0, 1, 40_000);
    this.scene.environment = this.environment.texture;
    this.scene.environmentIntensity = lerp(0.5, 0.8, night);

    this.night = night;
    this.glow();
    const [homes, offices, shops] = awake(this.hour);
    shared.lit.value = homes;
    this.offices.value = offices;
    // The first windows light up while the sun is still low over the roofs, the street lamps when it has set.
    const evening = 1 - THREE.MathUtils.smoothstep(height, -0.08, 0.14);
    this.walls.emissiveIntensity = evening * 1.6;
    this.glass.emissiveIntensity = evening * 1.3;
    shared.shops.value = shops * evening;
    shared.dusk.value = THREE.MathUtils.smoothstep(evening, 0.3, 0.9);
    air.airLamps.value.w = THREE.MathUtils.smoothstep(evening, 0.45, 1) * 2.1;
    this.bulb.visible = evening > 0.45;
    this.dark = night > 0.6;
    this.actors.setNight(Math.max(night, THREE.MathUtils.smoothstep(evening, 0.3, 0.9) * 0.6), shops, Math.max(smog, Math.min(1, (rain + snow) / 2)));

    // Seasons: April to September green, October and November yellow, then bare branches.
    const month = Number(this.date.slice(5, 7));
    this.fountains?.setMoment(month, night);
    this.parks?.setMoment(month, night);
    this.leaves.color.set(month >= 4 && month <= 9 ? '#ffffff' : month >= 10 && month <= 11 ? '#ffc06a' : month === 3 ? '#eef0c4' : '#ffe3c8');
    this.leaves.alphaTest = month === 12 || month <= 2 ? 0.8 : 0.35; // thin winter crowns
    const grass = month >= 4 && month <= 10 ? '#a9c987' : '#b5a67c';
    const cover = Math.min(1, snowDepth / 0.05);
    const white = css('#eef2f6');
    this.ground.color.copy(css('#b4bda0').lerp(white, cover * 0.85));
    this.green.color.copy(css(grass).lerp(white, cover * 0.92));
    this.turf.color.copy(css('#ffffff').lerp(white, cover * 0.8));
    this.court.color.setScalar(1.9);
    this.pitch.color.copy(css('#93a86b').lerp(white, cover * 0.9));
    this.leaves.color.lerp(white, cover * 0.45);
    shared.snow.value = cover * 0.92;
    // Wet asphalt shines.
    for (const m of [this.street, this.avenue, this.pavement]) m.roughness = rain > 0 ? 0.35 : 0.95;

    const falls = rain > 0.05 || snow > 0.02;
    this.falling.visible = falls;
    this.falling.material.uniforms.flakes.value = snow * 10 > rain ? 1 : 0;
    this.falling.material.uniforms.amount.value = Math.min(1, 0.25 + (rain + snow) / 3);
    this.redraw();
  }

  flyTo(x: number, z: number, distance = 700) {
    if (this.mode !== 'fly') this.setMode('fly');
    const target = new THREE.Vector3(x, 0, z);
    // Famous places are shown from the front, everything else from where one looks now.
    const place = distance < 1000 ? LANDMARKS.find(l => l.clear.some(([cx, cz, r]) => Math.hypot(cx - x, cz - z) < r)) : undefined;
    const offset = (place ? new THREE.Vector3(place.face[0], 0, place.face[1]) : this.camera.position.clone().sub(this.controls.target).setY(0)).normalize().multiplyScalar(distance * (place ? 0.66 : 0.82));
    const to = [target, target.clone().add(offset).setY(distance * (place ? 0.24 : 0.5))];
    const instant = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.flight = { from: [this.controls.target.clone(), this.camera.position.clone()], to, start: instant ? -Infinity : performance.now(), length: 2200 };
  }

  private ray(e: MouseEvent) {
    const box = this.renderer.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2), this.camera);
    return ray;
  }

  /** Nobody walks through metro entrances, building sites or the sides of a car wash. */
  private fence(t: Transport) {
    const block = (list: Building[]) => {
      const [x, z] = list[0].p;
      const key = cellKey(x / 10, z / 10);
      this.walls3x3.set(key, [...(this.walls3x3.get(key) ?? []), obstacles(0, 0, list)]);
    };
    for (let i = 0; i < t.entrances.length; i += 3) block([rect(t.entrances[i], t.entrances[i + 1], t.entrances[i + 2], [-3.5, 4.4, -2.1, 2.1])]);
    for (const p of [...t.sites.map(s => s.p), ...t.stadiums.map(s => s.outer)]) block([{ p, h: 30, k: Kind.house }]);
    for (const wash of this.washes) if (wash[3]) block(washWalls(wash));
  }

  /** A marker over every site of the register, coloured by its state. */
  private placePins(cards: SiteCard[]) {
    this.cards = cards;
    this.pins = pinMesh(cards.map(c => ({ x: c.x, y: c.blocks[0] * 3.2 + 26, z: c.z, colour: { building: '#ff8a1f', stopped: '#e0352b', frozen: '#4aa3ff', finished: '#35b558' }[c.status] })));
    this.pins.visible = this.sitesShown;
    this.scene.add(this.pins);
  }
  showSites(on: boolean) {
    this.sitesShown = on;
    if (this.pins) this.pins.visible = on;
    this.dirty = true;
  }

  private personPicked?: (index: number) => void;
  /** Pins over the places of famous people; null takes them away. */
  showPeople(spots: { x: number; z: number }[] | null, onPick?: (index: number) => void) {
    this.personPicked = onPick;
    this.show('people', spots && pinMesh(spots.map(({ x, z }) => ({ x, y: 40, z, colour: '#7048e8' }))));
  }

  private pickSite(ray: THREE.Raycaster): { card: SiteCard; distance: number } | null {
    const pin = this.pins?.visible ? ray.intersectObject(this.pins, false)[0] : undefined;
    if (pin) return { card: this.cards[pin.instanceId!], distance: 0 };
    const hit = ray.intersectObjects(this.actors.siteGroup.children.filter(m => m.visible), false)[0];
    if (!hit) return null;
    const { list } = hit.object.userData as { list: Site[] };
    const number = list[Math.floor((hit.object as THREE.Mesh).geometry.getAttribute('stage').getX(hit.face!.a))]?.s;
    return number === undefined ? null : { card: this.cards[number], distance: hit.distance };
  }

  // ---------- tools: marks, a planned house, a route, the taxi ----------

  private asking = false;
  private extras = new Map<string, THREE.Object3D>();
  private taxi: Taxi | null = null;
  private taxiSaid = 0;

  /** The next click gives a place instead of picking a house. */
  ask(on: boolean) {
    this.asking = on;
    this.renderer.domElement.style.cursor = on ? 'crosshair' : '';
  }

  /** Puts something of the page's own into the scene, in place of what had this name. */
  private show(name: string, thing: THREE.Object3D | null) {
    const old = this.extras.get(name);
    if (old) {
      this.scene.remove(old);
      old.traverse(o => o instanceof THREE.Mesh && o.geometry.dispose());
      this.extras.delete(name);
    }
    if (thing) {
      this.extras.set(name, thing);
      this.scene.add(thing);
    }
    this.redraw();
  }

  /** A column of light with a ball on top, and a circle on the ground if a radius is given. */
  mark(name: string, at: { x: number; z: number; y?: number } | null, colour = '#ff8a1f', radius = 0) {
    if (!at) return this.show(name, null);
    const group = new THREE.Group();
    const look = new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.85, toneMapped: false, fog: false });
    const height = at.y ? 0 : 16;
    if (height) group.add(new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, height, 8).translate(0, height / 2, 0), look));
    group.add(new THREE.Mesh(new THREE.SphereGeometry(at.y ? 0.9 : 2.4, 16, 12).translate(0, height + (at.y ? 0 : 1.5), 0), look));
    if (radius) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(radius - 5, radius, 128).rotateX(-Math.PI / 2).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.6, depthTest: false, side: THREE.DoubleSide, fog: false }));
      ring.renderOrder = 45;
      group.add(ring);
    }
    group.position.set(at.x, at.y ?? 0, at.z);
    this.show(name, group);
  }

  showRoute(name: string, points: number[] | null, colour = '#1fbf62') {
    if (!points || points.length < 4) return this.show(name, null);
    const line = new THREE.Mesh(ribbonGeometry([{ p: points.map(v => v * 10), w: 34 }]), new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.85, depthTest: false, side: THREE.DoubleSide, toneMapped: false, fog: false }));
    line.position.y = 0.3;
    line.renderOrder = 44;
    this.show(name, line);
  }

  private ring({ x, z, length, width, angle }: Plan): [number, number][] {
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [x + (c * u * length) / 2 - (s * v * width) / 2, z + (s * u * length) / 2 + (c * v * width) / 2]);
  }

  setPlan(plan: Plan | null) {
    if (!plan) return this.show('plan', null);
    const p = this.ring(plan).flatMap(([x, z]) => [Math.round(x * 10), Math.round(z * 10)]);
    const mesh = new THREE.Mesh(buildingGeometry([{ p, h: plan.floors * 31, k: Kind.block, c: '#ffb26b' }]).geometry, this.walls);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.customDepthMaterial = this.wallDepth;
    this.show('plan', mesh);
  }

  /** Minutes of direct sun at a point on a clear day, now and with the planned house; null while the houses around are not loaded. */
  sunAt(point: Spot, date: string, plan: Plan | null) {
    const missing = this.index?.cells.some(key => {
      const [x, z] = cellOrigin(key);
      return point.x > x - 400 && point.x < x + CELL + 400 && point.z > z - 400 && point.z < z + CELL + 400 && !this.cells.get(key);
    });
    if (missing ?? true) return null;
    const blocks: Block[] = [];
    for (const { x, z, list, boxes } of this.nearby(point.x, point.z)) {
      list.forEach((b, i) => {
        // Beyond 400 m only towers matter, and they stand so low in the sky that the haze takes them.
        if (Math.hypot((boxes[i * 4] + boxes[i * 4 + 2]) / 2 - point.x, (boxes[i * 4 + 1] + boxes[i * 4 + 3]) / 2 - point.z) > 400) return;
        const ring: Block['ring'] = [];
        for (let j = 0; j < b.p.length; j += 2) ring.push([x + b.p[j] / 10, z + b.p[j + 1] / 10]);
        blocks.push({ ring, height: b.h / 10 });
      });
    }
    const before = sunMinutes(point, date, blocks);
    return { before, after: plan ? sunMinutes(point, date, [...blocks, { ring: this.ring(plan), height: plan.floors * 3.1 }]) : before };
  }

  startTaxi(colour: string) {
    this.enter('drive', colour);
    if (this.mode !== 'drive') return;
    const { x, z } = this.player.body;
    this.taxi = new Taxi(x, z, (...where) => this.actors.randomRoad(...where));
  }

  private ride(dt: number, now: number) {
    if (!this.taxi) return;
    const { body, crashes } = this.player;
    const target = this.taxi.state.target;
    this.taxi.update(dt, body, crashes > this.knocks);
    this.knocks = crashes;
    const { state } = this.taxi;
    if (state.target !== target || !this.extras.has('taxi')) this.mark('taxi', state.target, state.stage === 'ride' ? '#ffb000' : '#24d86a', 11);
    if (now - this.taxiSaid < 150) return;
    this.taxiSaid = now;
    const [dx, dz] = [state.target.x - body.x, state.target.z - body.z];
    const turn = Math.atan2(dz, dx) - body.heading;
    this.events.onTaxi({ ...state, distance: Math.hypot(dx, dz), turn: (Math.atan2(Math.sin(turn), Math.cos(turn)) * 180) / Math.PI });
  }
  private knocks = 0;

  private pick(e: PointerEvent) {
    if (this.asking) {
      const ray = this.ray(e);
      const hit = ray.intersectObjects(this.pickable, false)[0];
      const ground = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0)), new THREE.Vector3());
      // A roof is no window: it counts as the ground below.
      if (hit && hit.point.y > 0.5 && Math.abs(hit.face!.normal.y) < 0.5) {
        // A step away from the wall, or the wall itself would stand in the light.
        const n = hit.face!.normal;
        this.events.onPoint({ x: hit.point.x + n.x * 0.4, y: hit.point.y, z: hit.point.z + n.z * 0.4 });
      } else if (ground) this.events.onPoint({ x: ground.x, y: 0, z: ground.z });
      return;
    }
    if (this.actors.metro.visible) {
      // On the map of the metro a click means a station, not the house under it.
      const ground = this.ray(e).ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0)), new THREE.Vector3());
      const stop = ground && this.nearestStop(ground.x, ground.z);
      if (stop && Math.hypot(stop.x - ground.x, stop.z - ground.z) < Math.max(60, this.camera.position.distanceTo(ground) * 0.03)) return this.flyTo(stop.x, stop.z, 700);
    }
    const people = this.extras.get('people');
    const person = people && this.ray(e).intersectObject(people, false)[0];
    if (person) return this.personPicked?.(person.instanceId!);
    const site = this.pickSite(this.ray(e));
    for (const hit of this.ray(e).intersectObjects(this.pickable, false)) {
      if (site && site.distance < hit.distance) break;
      const { list, starts } = hit.object.userData as { list: Building[]; starts: number[] };
      const building = list[starts.findLastIndex(s => s <= hit.face!.a)];
      if ((building.y ?? YEAR_ZERO) - YEAR_ZERO > shared.upTo.value) continue; // not built yet in history mode
      this.picked = { x: hit.point.x, z: hit.point.z };
      return this.select(building, hit.object.parent!.position);
    }
    this.select(null);
    if (site) return this.events.onSite(site.card);
    const ground = this.ray(e).ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0)), new THREE.Vector3());
    if (!ground || !this.parks) return;
    this.picked = { x: ground.x, z: ground.z };
    this.events.onPark(parkAt(this.parks.data.parks, ground.x, ground.z));
  }

  select(building: Building | null, origin?: THREE.Vector3) {
    if (this.highlight) {
      this.scene.remove(this.highlight);
      this.highlight.geometry.dispose();
      (this.highlight.material as THREE.Material).dispose();
      this.highlight = null;
    }
    if (building && origin && !building.about) {
      this.highlight = new THREE.Mesh(
        buildingGeometry([building]).geometry,
        new THREE.MeshBasicMaterial({ color: '#ff8a1f', transparent: true, opacity: 0.55 }),
      );
      this.highlight.position.copy(origin);
      this.scene.add(this.highlight);
    }
    this.dirty = true;
    this.events.onPick(building);
    this.events.onSite(null);
    this.events.onPark(null);
  }

  dispose() {
    this.abort.abort();
    this.stars.dispose();
    this.renderer.setAnimationLoop(null);
    this.observer.disconnect();
    this.controls.dispose();
    this.scene.traverse(o => o instanceof THREE.Mesh && o.geometry.dispose());
    this.environment?.dispose();
    this.reflections.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
