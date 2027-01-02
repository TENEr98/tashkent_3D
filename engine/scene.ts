import { nextStep } from './people/walkers.ts';
import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Weather } from './sky/weather.ts';
import { air, awake, HAZE, health, LAMPS, LampLight, relate, skyAt, TRADING } from './sky/air.ts';
import { Actors, BEAT, type Found, standsAt } from './actors.ts';
import { keepsFineDepth, slimShadow } from './card.ts';
import { counted, firstView, loadModel, loadModels, type Model, type ModelName, photo, seenOutline, type Stand, standIn } from './models/assets.ts';
import { editions } from './models/edition.ts';
import { Press, pressWith } from './models/press.ts';
import { Patience } from './patience.ts';
import { carOf, colourOf, driveIn } from './traffic/cars.ts';
import { CellWindow } from './ground/cellWindow.ts';
import { worn } from './ground/asphalt.ts';
import { buildingGeometry, DECK, frontOf, PAVEMENT, ribbonGeometry, shutNear, YEAR_ZERO } from './ground/geometry.ts';
import { city } from './city.ts';
import { arena, card, clearThings, darken, floorOf, footprint, type Landmark, measured, openCars, openTrees, plain, seenFrom } from './ground/landmark.ts';
import * as models from './models/models.ts';
import { closer, lookFrom, Many } from './models/many.ts';
import type { Glance } from './metro/underground.ts';
import { type Hours, isOpen } from './metro/service.ts';
import { type Door, ENTRANCES, entranceKind, gate, plate, walkIn } from './metro/stationEntrances.ts';
import { pitch } from './ground/pitch.ts';
import { porches } from './ground/porch.ts';
import { cellBounds } from './ground/cellBounds.ts';
import { stationary, StillGroup } from './ground/stationary.ts';
import { Roofs } from './ground/roofs.ts';
import { Leaves } from './ground/leaves.ts';
import { byUrgency, plan } from './ground/loading.ts';
import { pharmaciesOf, PharmacySigns } from './ground/duty.ts';
import { hoursOf } from './hours.ts';
import { placeOf } from './people/errands.ts';
import { StopBoards, stopsOf } from './ground/boards.ts';
import { BOW, dusty, rainbow, type Rgb, SECOND, underlight } from './sky/evening.ts';
import { type Command, commandFor, type Mode, Player } from './traffic/player.ts';
import type { Hit } from './traffic/crash.ts';
import { SHINE } from './traffic/lamps.ts';
import type { Spot as Bump } from './traffic/ride.ts';
import { WallCover } from './ground/wallCover.ts';
import { ROOM_FUNCTIONS, ROOM_PIXEL } from './rooms/rooms.ts';
import { type Block, sunMinutes } from './ground/shade.ts';
import { mainsAround, plant } from './ground/planting.ts';
import { between, rising, type Square } from './ground/sight.ts';
import { Taxi, type TaxiState } from './traffic/taxi.ts';
import { grass } from './ground/treeLooks.ts';
import { Trees } from './ground/trees.ts';
import { Fountains, season } from './ground/fountains.ts';
import { NewYear } from './ground/newyear.ts';
import { restAfter } from './rest.ts';
import { type Hearing, toLine } from './sound.ts';
import { Parks } from './ground/parks.ts';
import { contains, type Park, parkAt, type ParksData } from './ground/parks-layout.ts';
import { makePath } from './traffic/net.ts';
import { type Deck, footing } from './traffic/traffic.ts';
import { CLOUDS, Stars } from './sky/stars.ts';
import { Droppings } from './ground/droppings.ts';
import type { Dressed } from './ground/furnish.ts';
import { GRAIN_FUNCTIONS, GRAIN_PIXEL, GRAIN_VERTEX } from './ground/kit.ts';
import { Surroundings } from './ground/surroundings.ts';
import type { Wash } from './ground/wash.ts';
import { Dining, type Hosting, type Venue } from './people/dining.ts';
import { dayOff } from './people/errands.ts';
import { Company } from './tea/company.ts';
import { beside, bowlAt, eyes, look, outside, type Table } from './tea/seat.ts';
import { cityNow, moonVector, sunVector } from './sky/sun.ts';
import * as textures from './models/textures.ts';
import { storeys } from './ground/window.ts';
import { handOver, PICKED, readsPlaces, release, WALLS, write } from './ground/handOver.ts';
import { Masons } from './ground/masons.ts';
import type { Look, Part } from './ground/quarter.ts';
import { cut, type Region, regionAway, regionOf, regionsAbout } from './ground/regions.ts';
import { BARE, type Board, type Building, type Cell, CELL, cellAway, cellKey, cellOrigin, type CityIndex, Kind, type Mark, NO_LINES, type Road, type SearchEntry, type Site, type SiteCard, type Transport } from './types.ts';
import type { Walker } from './people/walkers.ts';
import { freeSpot, type Obstacles, obstacles, openHeading } from './ground/walk.ts';

export interface Spot { x: number; y: number; z: number }
/** The game with the way to the target: metres, and degrees to the right of where the car is heading. */
export type TaxiView = TaxiState & { distance: number; turn: number };
/** A metro station as transport.json gives it. */
export interface MetroStop { name: string; line: string; colour: string; x: number; z: number }
/** Somebody in the street: who they are, what they are about, and how many metres are left. */
export type WalkerView = NonNullable<ReturnType<Actors['tell']>>;
/** A building that does not exist yet. */
export interface Plan { x: number; z: number; floors: number; length: number; width: number; angle: number }

export interface Quality { shadows: boolean; people: number; cars: number; trees: boolean; far: number }

/** A house one may look out of: its outline in metres, its storeys, and whether a place is inside a neighbour. */
export interface House { p: number[]; floors: number; taken(x: number, z: number, y: number): boolean }

/** Indicators of the visitor's car: -1 left, 1 right, 0 none; all four at once; and whether the lamps are lit at this moment. */
export interface Signalling { signal: -1 | 0 | 1; hazard: boolean; lit: boolean }

export interface SceneEvents {
  onPick(building: Building | null): void;
  onSite(site: SiteCard | null): void;
  onPark(park: Park | null): void;
  onWalker(walker: WalkerView | null): void;
  /** True while the overview or nearby blocks are still loading. */
  onLoading(loading: boolean): void;
  /** How much of the first view is built, from 0 to 1. */
  onProgress(share: number): void;
  onMode(mode: Mode): void;
  onSpeed(kmh: number): void;
  /** The indicators of the visitor's car have changed. */
  onSignal(signals: Signalling): void;
  /** The visitor's car has hit something, so many metres a second fast. */
  onCrash(blow: number): void;
  /** Somebody close by sounds the horn. */
  onHorn(): void;
  /** The doors of a bus close by open or shut. */
  onDoors(): void;
  /** So many birds have taken wing close by. */
  onWings(birds: number): void;
  /** A wheel of the visitor's car has dropped so many metres into something; a lid may rattle. */
  onBump(deep: number, rattles: boolean): void;
  /** An answer to `ask`: where the visitor clicked, and height above the ground. */
  onPoint(point: Spot): void;
  onTaxi(state: TaxiView | null): void;
  /** The station one can go into from here: its entrance is at hand, or the metro map shows it. */
  onMetro(stop: MetroStop | null): void;
  /** The visitor has walked down the stairs into this station. */
  onDescend(stop: MetroStop): void;
  /** A station has been clicked on the map of the metro. */
  onStation(stop: MetroStop): void;
  /** One has come to a station that is shut till `opens` o'clock; null when one has left it. */
  onShut(at: { name: string; opens: number } | null): void;
  /** A topchan at hand where one can sit down. */
  onTable(table: Table | null): void;
  /** The visitor has sat down for tea, or got up. */
  onSeat(table: Table | null): void;
  /** There was no topchan where the visitor wanted to have tea. */
  onNoTea(): void;
  /** A bowl was put on the visitor's table. */
  onClink(): void;
  /** A file of the city did not come, or the video card has let go. */
  onError(error: unknown): void;
}
/** Vertex shader values shared by every wall in the city. */
const shared = { upTo: { value: 254 }, history: { value: 0 }, snow: { value: 0 }, /** Lit share of windows, brightness of shops, and of whatever burns all night. */ lit: { value: 0 }, shops: { value: 0 }, clock: { value: 0 }, dusk: { value: 0 }, now: { value: 0 } };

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

const json = <T>(file: string, signal: AbortSignal) => counted(city.load<T>(file, signal));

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
        .replace('#include <common>', '#include <common>\nuniform float lit, homes, now, clock; varying float vShut;\nfloat luck(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }' + ROOM_FUNCTIONS)
        // The picture has all windows lit; the hour decides who is awake, always the same people first. Two or three windows
        // are one flat, some of its rooms are dark, and one end of a house may be livelier than the other.
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          vec2 pane = floor(vEmissiveMapUv * 8.0), flat_ = vec2(floor((pane.x + mod(pane.y, 2.0)) / 2.5), pane.y);
          float paneOn = step(luck(flat_ + 17.0), lit * (0.55 + 0.9 * luck(floor(vEmissiveMapUv.xx) + 3.0))) * step(luck(pane), 0.72) * (0.6 + 0.6 * luck(pane + 31.0));
          // Somebody watches television.
          vec3 screen = homes > 0.5 && luck(pane + 9.0) < 0.07 ? vec3(0.45, 0.7, 1.25) * (0.55 + 0.6 * luck(vec2(floor(now * 3.0 + luck(pane) * 9.0), pane.x))) : vec3(1.0);
          totalEmissiveRadiance *= paneOn * screen;
          // A school or an office that has shut for the night is dark, its staircase too.
          float dark = step(0.5, vShut) * max(step(vShut / 8.0, clock), step(clock, 7.0));
          totalEmissiveRadiance *= 1.0 - dark;
          // Staircases burn all night, one over the other.
          if (homes > 0.5 && dark < 0.5 && mod(pane.x, 7.0) == 3.0 && pane.y > 0.0) totalEmissiveRadiance = emissive * vec3(0.62, 0.55, 0.36) * dot(emissiveColor.rgb, vec3(0.5)) * step(0.12, luck(pane.xx));
          ${ROOM_PIXEL}`)
        // Panes mirror the sky, the more the flatter one looks at them.
        .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
          material.specularColor = material.specularColorBlended = mix(material.specularColorBlended, vec3(0.12), glazed);`);
    }
    if (material.name === 'trim') {
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vShop; varying float vAlong;').replace('#include <uv_vertex>', `#include <uv_vertex>\nvShop = uv;${GRAIN_VERTEX}`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nuniform float shops, dusk, clock; varying vec2 vShop; varying float vAlong;\n${TRADING}\n${GRAIN_FUNCTIONS}`)
        .replace('#include <color_fragment>', `#include <color_fragment>\n${GRAIN_PIXEL}`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += shops * trading(vShop.y, clock) * (vShop.x > 0.75 ? vec3(0.95, 0.78, 0.5) * 0.7 : vShop.x > 0.4 ? vColor.rgb * 1.6 : vec3(0.0)) + (vShop.x > 0.2 && vShop.x < 0.4 ? vec3(2.2, 1.7, 1.0) * dusk : vec3(0.0));');
    }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec2 when; // the year it was built, the hour it shuts\nuniform float upTo, history, snow;${windows ? '\nvarying float vShut;' : ''}`)
      .replace(
        '#include <color_vertex>',
        `#include <color_vertex>
${windows ? 'vShut = when.y;' : ''}
        if (history > 0.5 && when.x > 0.0 && when.x > upTo - 2.5) vColor.rgb = vec3(1.0, 0.32, 0.04);
        if (normal.y > 0.5) vColor.rgb = mix(vColor.rgb, vec3(0.9, 0.93, 0.97), snow);`,
      )
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nif (when.x > upTo) transformed *= 0.0;');
  };
  return material;
}

/** Rain or snow in a box that travels with the camera. */
/** Its `breeze` is given the one wind of the city, which also bends the trees and the jets. */
function precipitation() {
  const count = 9000;
  const seeds = new Float32Array(count * 3).map(() => Math.random() * 80);
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(seeds, 3));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time: { value: 0 }, amount: { value: 0 }, flakes: { value: 0 }, eye: { value: new THREE.Vector3() }, breeze: { value: new THREE.Vector2() } },
    vertexShader: `#include <common>
      #include <logdepthbuf_pars_vertex>
      uniform float time, flakes, amount; uniform vec3 eye; uniform vec2 breeze; varying float show, slant;
      void main() {
        vec3 p = position;
        p.y -= time * mix(34.0, 3.5, flakes);
        p.x += flakes * sin(time + position.z) * 1.5;
        // As fast sideways as the wind carries, metres a second.
        vec2 drift = breeze * 150.0;
        p.xz += time * drift;
        p = mod(p - eye, 80.0) - 40.0;
        show = step(position.x / 80.0, amount);
        vec4 view = viewMatrix * vec4(p + eye, 1.0);
        gl_PointSize = clamp(mix(260.0, 130.0, flakes) / -view.z, 1.5, 26.0);
        gl_Position = projectionMatrix * view;
        // The streak of a drop lies along its fall as the camera sees it.
        vec4 later = projectionMatrix * viewMatrix * vec4(p + eye + vec3(drift.x, -34.0, drift.y) * 0.03, 1.0);
        vec2 fall = (later.xy / later.w - gl_Position.xy / gl_Position.w) * vec2(projectionMatrix[1][1] / projectionMatrix[0][0], 1.0);
        slant = clamp(fall.x / min(fall.y, -0.0001), -1.0, 1.0);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `#include <logdepthbuf_pars_fragment>
      uniform float flakes; varying float show, slant;
      void main() {
        #include <logdepthbuf_fragment>
        vec2 c = gl_PointCoord - 0.5;
        float rain = step(abs(c.x + c.y * slant), 0.045) * 0.4;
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

/** What has to stand before one may look around, metres: the rest of the city grows out of the haze. */
const FIRST = 2000;
const [BOUNDS, SPOT, VIEW, SEEN] = [new THREE.Box3(), new THREE.Vector3(), new THREE.Frustum(), new THREE.Matrix4()];
type Heard = Pick<Cell, 'trees' | 'areas' | 'waterways'>;

export class CityScene {
  private cover = new WallCover();
  private renderer: THREE.WebGLRenderer;
  private press: Press;
  private patience: Patience;
  // Rebuilding the identity at the root would force every child to update its world matrix.
  private scene = stationary(new THREE.Scene());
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
  private lid = new THREE.Mesh(undefined, models.LID);
  private dim: THREE.Mesh;
  private abort = new AbortController();
  private observer: ResizeObserver;
  private index: CellWindow | null = null;
  /** Squares that have details. */
  private awaited = new Set<string>();
  /** null while a cell is being fetched. */
  private cells = new Map<string, StillGroup | null>();
  private ready: { key: string; cell: Cell; built: { houses: Building[]; parts: Part[] } }[] = [];
  /** Squares on their way, and how to stop waiting for each. */
  private coming = new Map<string, AbortController>();
  private pickable: THREE.Mesh[] = [];
  private walls3x3 = new Map<string, Obstacles[]>();
  /** What stands in the way of the eye, by the group it is drawn in. */
  private squares = new Map<number, Square>();
  private cards: SiteCard[] = [];
  private pins: THREE.InstancedMesh | null = null;
  /** May be asked for before the pins have loaded, by a link to a site. */
  private sitesShown = false;
  private series: Partial<Record<Stand['model'], Model>> = {};
  private dark = false;
  private lifted = false;
  private company = new Company();
  private seat: { table: Table; from: THREE.Vector3; since: number } | null = null;
  private offered: Table | null = null;
  /** On the way to a teahouse: its topchans are not there before the square has loaded. */
  private thirst: { places: { x: number; z: number }[]; since: number } | null = null;
  private lampCells = new Map<string, { spots: number[]; x: number; z: number }>();
  private lampVersion = 0;
  /** Main roads by square. */
  private mains = new Map<string, Road[]>();
  /** What is big, by square. */
  private outline = new Map<string, Cell>();
  private lampLight: LampLight;
  /** Offices keep other hours than homes. */
  private offices = { value: 0 };
  /** With the number of the square they are in, from west to east and from north to south. */
  private bridges: (Deck & { i: number; j: number; id: number })[] = [];
  private highlight: THREE.Mesh | null = null;
  private flight: { from: THREE.Vector3[]; to: THREE.Vector3[]; start: number; length: number } | null = null;
  private dirty = true;
  private shadowsDue = true;
  /** Something has been built on the way: one redraw a second is enough for all of it. */
  private shadowsLater = false;
  private shadowsAt = 0;
  private beat = 0;
  private valetAt = 0;
  private loading = true;
  /** The outline of the city is built, as far as `reach`. */
  private standing = false;
  /** Squares of each region of the overview that stands; null while it is on its way. */
  private regions = new Map<string, string[] | null>();
  private regionNames: string[] = [];
  /** What the overview has built, by square. */
  private afar = new Map<string, StillGroup>();
  /** Lane lines by square, and the group they are drawn in while somebody is near. */
  private lanes = new Map<string, { marks: Mark[]; group?: StillGroup }>();
  /** Road signs with directions, each with what has to be written on it. */
  private plates = new Set<THREE.Mesh>();
  private approaching = false;
  private horizonAt = 0;
  private failedUntil = 0;
  private last = 0;
  /** Average frame time in ms, and when the sharpness was last changed. */
  private pace = { ms: 16, since: 0 };
  /** When somebody last touched the page, see restAfter(). */
  private touched = performance.now();
  private sunDirection = new THREE.Vector3(0, 1, 0);
  /** Phones get a smaller neighbourhood and lighter shadows. */
  private light = matchMedia('(pointer: coarse)').matches;
  private newYear = new NewYear(this.light);
  private radius = this.light ? 1600 : 3200;
  /** How far the overview is kept: on a phone a little further than one sees through the haze, elsewhere all of it. */
  private reach = this.light ? 8000 : Infinity;
  private whole: Map<string, Region> | null = null;
  private events: SceneEvents;
  private actors = new Actors(this.light);
  private roofs = new Roofs();
  private pharmacies = new PharmacySigns();
  /** Where schools and kindergartens are, and when they close; the walls already told. */
  private schools: [number, number, number][] = [];
  private schooled = new WeakSet<THREE.Mesh>();
  private boards = new StopBoards();
  private player = new Player();
  private mode: Mode = 'fly';
  private spoken = -1;
  private picked = { x: 0, z: 0 };
  // The clock of the city from the first frame on, or at night it would flash with daylight.
  private date = cityNow().date;
  private hour = cityNow().hour;
  private clockAt = 0;
  private weather: Weather | null = null;
  private haze = true;
  /** What the two shadow maps were last drawn for. */
  private shaded = ['', ''];
  /** Run from outside, see freeze(). */
  private frozen = false;
  /** Why a part of the city is missing. */
  private broken: unknown = null;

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
  // In one go: in two, three.js would work out its shader anew for each.
  private net = new THREE.MeshStandardMaterial({ map: textures.netting(), transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, roughness: 0.6 });
  private goal = new THREE.MeshStandardMaterial({ color: '#f5f6f6', roughness: 0.5 });
  /** They stand still, but for the hands of their clocks, see wind(). */
  private landmarks = new StillGroup();
  private unbuilt = [...(city.landmarks ?? [])];
  private bays: Many | null = null;
  private fountains: Fountains | null = null;
  /** A point of every fountain, decimetres. */
  private jets: number[][] = [];
  private parks: Parks | null = null;
  private plaza = this.flat('#e6e0d4', { map: photo('pavers.jpg') });
  private pothole = this.flat('#ffffff', { map: textures.pothole(), transparent: true });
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
  private cracks = textures.cracks();
  private street = worn(this.flat('#ffffff', { map: photo('street.jpg'), emissive: '#ffb765', emissiveIntensity: 0 }), this.cracks, 1);
  private avenue = worn(this.flat('#8f9092', { map: photo('street.jpg'), emissive: '#ffa64d', emissiveIntensity: 0 }), this.cracks, 0.4);
  private stains = this.flat('#ffffff', { map: textures.stains(), transparent: true });
  private runway = this.flat('#4a4c4f');
  private deck = worn(new THREE.MeshStandardMaterial({ color: '#8f9092', map: this.avenue.map, roughness: 0.95 }), this.cracks, 0.4);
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
  private trees = new Trees(this.time, this.breeze, this.sunDirection, this.light);
  private leaves = (() => {
    const leaves = new Leaves(this.trees.map);
    this.trees.litter = leaves.litter;
    return leaves;
  })();
  private trim = withYears(new THREE.MeshStandardMaterial({ name: 'trim', vertexColors: true, roughness: 0.8 }));
  /** Walls with gates, things of streets and yards, car washes. */
  private around = new Surroundings({
    light: this.light, trim: this.trim, leaves: this.trees.bushes, asphalt: this.street, outline: this.outline,
    coming: key => this.awaited.has(key) && !this.cells.get(key) && this.index!.distance(key, this.controls.target) < this.radius,
    furnished: (key, what, spots) => this.furnished(key, what, spots),
    changed: afar => {
      this.lampVersion++;
      this.dirty = true;
      if (afar) this.shadowsLater = true;
      else this.shaded[0] = '';
    },
  });
  private droppings = new Droppings();
  private metal = models.actorMaterial().material;
  private bulb = new THREE.MeshBasicMaterial({ toneMapped: false });
  /** Dark ground along the walls. */
  private foot = withYears(new THREE.MeshBasicMaterial({ name: 'foot', color: '#000', vertexColors: true, alphaMap: textures.fade(), transparent: true, opacity: 0.5, depthWrite: false }));
  private shapes = {
    parked: [{ geometry: models.parkedCar(), material: this.metal }],
    parkedNear: [{ geometry: models.car(), material: this.metal }],
    lamps: [models.lamp(), models.yardLamp(), models.lantern()],
    bulbs: [new THREE.BoxGeometry(0.66, 0.06, 0.26).translate(1.9, 7.88, 0), new THREE.SphereGeometry(0.15, 8, 6).translate(0.95, 5.9, 0), new THREE.SphereGeometry(0.24, 10, 8).translate(0, 3.68, 0)],
  };

  constructor(container: HTMLElement, events: Partial<SceneEvents> = {}) {
    // What the page does not ask about is told to nobody.
    this.events = new Proxy(events, { get: (all, name: keyof SceneEvents) => all[name] ?? (() => {}) }) as SceneEvents;
    const fine = keepsFineDepth();
    this.renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: !fine, reversedDepthBuffer: fine, stencil: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.renderer.shadowMap.enabled = true;
    pressWith((this.press = new Press(this.renderer, firstView)));
    this.patience = new Patience(this.renderer);
    const canvas = this.renderer.domElement;
    canvas.tabIndex = 0;
    canvas.addEventListener('webglcontextlost', () => this.events.onError(new Error('webglcontextlost')));
    canvas.setAttribute('role', 'application');
    canvas.setAttribute('aria-label', `${city.name}, трёхмерная модель. Стрелки двигают город.`);
    container.append(canvas);

    const [day, tower] = [textures.facade(false), textures.facade(true)];
    this.walls = withYears(new THREE.MeshStandardMaterial({ map: day.map(), emissiveMap: day.light(), emissive: '#fff', emissiveIntensity: 0, normalMap: day.relief(), vertexColors: true, roughness: 0.85 }), shared.lit);
    this.glass = withYears(new THREE.MeshStandardMaterial({ map: photo('glass.jpg'), emissiveMap: tower.light(), emissive: '#fff', emissiveIntensity: 0, normalMap: photo('glass-normal.jpg', false), metalnessMap: photo('glass-metal.jpg', false), roughnessMap: photo('glass-rough.jpg', false), vertexColors: true, roughness: 0.6, metalness: 0.9 }), this.offices);
    const { green, pitch, bank, turf, court, chalk, goal, net, water, apron, plaza, runway, ballast, rail, path, street, avenue, paint, dashes, stains, arrows, chevrons, kerb, railing, guard, concrete, deck, gravel, deckPath, pothole, signFaces, pavement, walls, glass, trim, foot } = this;
    // Every board has a look of its own, see build().
    this.looks = { green, pitch, bank, turf, court, chalk, goal, net, water, apron, plaza, runway, ballast, rail, path, street, avenue, paint, dashes, stains, arrows, chevrons, kerb, railing, guard, concrete, deck, gravel, deckPath, pits: models.PIT, pothole, signFaces, boards: concrete, pavement, walls, glass, trim, foot };
    this.masons = new Masons(this.light ? 2 : 4, (Object.keys(this.looks) as Look[]).filter(look => look !== 'boards' && !readsPlaces(this.looks[look])));
    this.ground.map!.repeat.set(120_000 / 16, 120_000 / 16);
    this.bank.map!.repeat.set(1 / 8, 1 / 8);
    this.plaza.map!.repeat.set(4, 4);
    // The photographed pavers are brown; the squares of the city are light granite.
    this.plaza.color.setRGB(2.9, 3.6, 4.3);
    for (const m of [this.avenue, this.street]) m.map!.repeat.set(1 / 8, 1 / 8); // a cell is a whole number of repeats
    this.dashes.map!.repeat.set(1, 1 / 9);
    this.ballast.map!.repeat.set(1, 1 / 2.4);
    this.pavement.map!.repeat.set(1, 1 / PAVEMENT);

    this.falling.material.uniforms.breeze = this.breeze;
    this.scene.fog = this.fog;
    // Leaves and snow lie here, see air.ts.
    for (const m of [this.ground, this.green, this.turf, this.pitch, this.court, this.plaza, this.path, this.pavement, this.kerb, this.street, this.apron, this.bank]) m.defines = { ...m.defines, UNDER_SKY: '' };
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(120_000, 120_000).rotateX(-Math.PI / 2), this.ground);
    plane.renderOrder = -20;
    // The ground writes no depth, so once all that is painted on it is there, an unseen plane hides what lies below, except in the pits.
    this.lid.geometry = plane.geometry;
    this.lid.position.y = -0.015;
    this.lid.renderOrder = -1;
    this.scene.add(this.lid);
    plane.receiveShadow = true;
    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(30_000, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: { ...air, zenith: { value: css('#fff') }, fogColor: { value: css('#fff') }, sun: { value: this.sunDirection }, moon: { value: new THREE.Vector4() }, glow: { value: 1 }, night: { value: 0 }, cover: { value: 0 }, bow: { value: 0 }, under: { value: 0 }, time: this.time },
        vertexShader: 'varying vec3 dir; void main() { dir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        // Colours are mixed as they look on the screen, like the haze over the city, or there would be a seam at the horizon.
        fragmentShader: `varying vec3 dir; uniform vec3 zenith, sun, airFireTint[4]; uniform vec4 moon, airFire[4]; uniform float glow, night, cover, time, bow, under;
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
              // After sunset the sun still reaches the clouds from below, most on its own side.
              lit = mix(lit, vec3(1.0, 0.45, 0.3), under * (0.35 + 0.65 * s));
              c = mix(c, mix(lit, lit * 0.76, clouds(p + 0.35)), thick * smoothstep(0.02, 0.2, d.y) * 0.85);
            }
            // A bow round the point opposite the sun; the ground and the houses are drawn over it.
            if (bow > 0.0) {
              float angle = degrees(acos(clamp(dot(d, -airSun.xyz), -1.0, 1.0)));
              // Where in its band, violet 0 to red 1: the first bow has red outside, the second inside.
              float first = (angle - (${BOW}.0 - 1.4)) / 2.2, second = (${SECOND}.0 + 2.4 - angle) / 3.2;
              float at = angle < 46.0 ? first : second;
              if (at > 0.0 && at < 1.0) {
                vec3 hue = clamp(vec3(1.5) - abs(vec3(at * 4.0) - vec3(3.2, 2.0, 0.8)), 0.0, 1.0) + vec3(0.25, 0.0, 0.0) * (1.0 - smoothstep(0.0, 0.25, at));
                c += hue * bow * sin(at * 3.1416) * (angle < 46.0 ? 0.42 : 0.15);
              }
            }
            // Fireworks light the haze around them: the nearer they are, the wider the glow.
            if (airFire[0].w > 0.0) for (int i = 0; i < 4; i++) {
              vec3 to = airFire[i].xyz - cameraPosition;
              float far = dot(to, to);
              c += airFireTint[i] * 0.075 * exp(-(1.0 - dot(d, to * inversesqrt(far))) * far / 25000.0);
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
      slimShadow(light, fine);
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
    this.actors.walls = (x, z) => this.nearby(x, z);
    this.scene.add(plane, this.dome, this.sun, this.sun.target, this.wide, this.wide.target, this.sky, this.actors.group, this.roofs.group, this.pharmacies.group, this.boards.group, this.falling, this.dim, this.stars.group, this.around.group, this.trees.group, this.leaves.group, this.droppings.group, this.company.group, this.newYear.group);
    this.actors.absent = this.company.has;
    this.company.clink = () => this.events.onClink();

    this.camera.rotation.order = 'YXZ';
    this.controls = new MapControls(this.camera, canvas);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.12, minDistance: 25, maxDistance: 14_000, maxPolarAngle: 1.52, zoomToCursor: true });
    this.controls.listenToKeyEvents(canvas);
    this.controls.addEventListener('change', () => (this.dirty = true));
    this.controls.addEventListener('start', () => (this.flight = null));
    this.camera.position.set(-520, 620, 1250);

    const { signal } = this.abort;
    let down = [0, 0], finger = { id: -1, x: 0, y: 0 };
    canvas.addEventListener('pointerdown', e => {
      down = [e.clientX, e.clientY];
      finger = { id: e.pointerId, x: e.clientX, y: e.clientY };
      if (this.mode !== 'fly') canvas.setPointerCapture(e.pointerId);
      // With a mouse the view follows it freely; Esc gives the pointer back.
      if (this.mode === 'walk' && e.pointerType === 'mouse' && document.pointerLockElement !== canvas) void Promise.resolve(canvas.requestPointerLock()).catch(() => {});
    });
    canvas.addEventListener('pointermove', e => {
      const locked = document.pointerLockElement === canvas;
      if (this.mode !== 'walk' || !(locked || (e.pointerId === finger.id && canvas.hasPointerCapture(e.pointerId)))) return;
      // A finger pulls the picture along, as in street panoramas; a free mouse turns the head. Older iPhones do not say how far a finger has moved.
      const turn = locked ? -0.0024 : 0.004, [dx, dy] = locked ? [e.movementX, e.movementY] : [e.clientX - finger.x, e.clientY - finger.y];
      finger = { id: e.pointerId, x: e.clientX, y: e.clientY };
      this.player.body.heading -= dx * turn;
      this.player.pitch = THREE.MathUtils.clamp(this.player.pitch + dy * turn, -1.2, 1.3);
    });
    canvas.addEventListener('pointerup', e => {
      if (e.button === 0 && this.mode === 'fly' && this.looked === null && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 5) this.pick(e);
    });
    canvas.addEventListener('dblclick', e => {
      if (this.mode !== 'fly' || this.looked !== null) return;
      const point = this.ray(e).ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0)), new THREE.Vector3());
      if (point) this.flyTo(point.x, point.z, Math.max(120, this.camera.position.distanceTo(this.controls.target) * 0.4));
    });
    addEventListener('keydown', e => {
      if (this.mode === 'fly' || e.target instanceof HTMLInputElement) return;
      const command = commandFor(e.code);
      if (command) {
        this.hold(command, true);
        e.preventDefault();
      } else if (e.code === 'Escape') this.seat ? this.rise() : this.leave();
      else if (this.mode === 'drive' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) e.code === 'KeyQ' ? this.signal(-1) : e.code === 'KeyE' ? this.signal(1) : e.code === 'KeyX' && this.hazard();
    }, { signal });
    addEventListener('keyup', e => {
      const command = commandFor(e.code);
      if (command) this.hold(command, false);
    }, { signal });
    addEventListener('blur', () => this.player.held.clear(), { signal });
    for (const sign of ['pointermove', 'pointerdown', 'wheel', 'keydown', 'touchmove']) addEventListener(sign, () => (this.touched = performance.now()), { signal, passive: true });

    this.observer = new ResizeObserver(() => this.resize(container.clientWidth, container.clientHeight));
    this.observer.observe(container);
    this.relight();
    this.rehearse();
    void this.start();
    void this.loadSeries();
    this.renderer.setAnimationLoop(now => this.frame(now));
  }

  /** What a city is made of is made ready on the video card first, while the files are on their way: all else follows a few at a time, see patience.ts. */
  private rehearse() {
    const patch = new THREE.PlaneGeometry(0.01, 0.01), { count } = patch.attributes.position, cast = new THREE.Group();
    patch.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(count * 3).fill(255), 3, true)).setAttribute('lane', new THREE.BufferAttribute(new Float32Array(count * 3), 3)).setAttribute('when', new THREE.BufferAttribute(new Uint8Array(count * 2), 2));
    for (const look of [this.dome.material, this.walls, this.ground, this.avenue, this.street, this.green, this.glass]) cast.add(new THREE.Mesh(patch, look));
    // Only ordered: to ask after them every ten milliseconds, as compileAsync() does, would hold up those files.
    this.renderer.compile(cast, this.camera, this.scene);
    patch.dispose();
  }

  private async start() {
    const { signal } = this.abort;
    try {
      // The city works without them.
      const washes = json<Wash[]>('washes.json', signal).catch(error => (signal.aborted || console.error('No car washes', error), []));
      const index = await json<CityIndex>('index.json', signal);
      this.around.learnWashes((await washes) ?? []);
      this.awaited = new Set(index.cells);
      this.index = new CellWindow(index.cells);
      this.events.onProgress(0.15);
      if (index.regions) this.regionNames = index.regions;
      else {
        // A town small enough not to have been cut up when its data were made.
        this.whole = cut(...await Promise.all([json<Record<string, Cell>>('overview.json', signal), json<Record<string, Mark[]>>('marks.json', signal)]));
        this.regionNames = [...this.whole.keys()];
      }
      this.trees.load().catch(error => signal.aborted || console.error('No trees', error));
      // The city appears from where one looks outwards. What is further off comes by itself as soon as one can look around, see horizon().
      await this.approach(FIRST, part => this.events.onProgress(0.15 + 0.7 * part));
      if (signal.aborted) return;
      this.standing = true;
      performance.mark('city-stands');
      this.redraw();
      // Only now, or it would hold up the city itself.
      await firstView;
      const [lines, cards] = await Promise.all([json<Transport>('transport.json', signal), json<SiteCard[]>('sites.json', signal)]);
      const transport = { ...NO_LINES, ...lines };
      if (signal.aborted) return;
      clearThings(transport);
      this.around.learnTransport(transport);
      this.actors.setTransport(transport, cards);
      this.metroLines = transport.metro.map(({ colour, p }) => ({ colour, p: p.map(v => v / 10) }));
      this.boards.learn(stopsOf(transport, this.actors.busServices));
      this.metro = transport.metro.flatMap(line => line.stops.map(([name, x, z]) => ({ name, line: line.name, colour: line.colour, x, z })));
      this.metroDoors = Array.from({ length: transport.entrances.length / 3 }, (_, i) => {
        const [x, z, turn] = transport.entrances.slice(i * 3, i * 3 + 3);
        return { x, z, turn, kind: entranceKind(transport.metro, x, z) };
      });
      this.hangGates();
      this.fountains = new Fountains(transport.fountains);
      this.jets = transport.fountains.map(f => (f.p ?? f.j)!.slice(0, 2));
      this.scene.add(this.fountains.group);
      this.placePins(cards);
      // The city works without them.
      json<ParksData>('parks.json', signal).then(data => {
        this.scene.add((this.parks = new Parks(data)).group);
        this.actors.people.learn({ parks: data });
        this.around.learnParks(data.parks);
        this.relight();
      }).catch(error => {
        this.around.learnParks([]);
        if (!signal.aborted) console.error('No rides in the parks', error);
      });
      // Where the shops, schools and teahouses are that people go to.
      Promise.all([
        json<SearchEntry[]>('search.json', signal),
        // Without them the usual hours of each kind of place are assumed.
        json<[x: number, z: number, text: string][]>('hours.json', signal).catch(error => (signal.aborted || console.error('No opening hours', error), [])),
      ]).then(([names, told]) => {
        const hours = new Map(told.map(([x, z, text]) => [`${x},${z}`, text]));
        this.actors.people.learn({ names, hours });
        this.pharmacies.learn(pharmaciesOf(names, hours));
        this.schools = names.flatMap(([name, x, z, more]): [number, number, number][] => {
          const place = placeOf(`${name} ${more ?? ''}`);
          return place === 'school' || place === 'kindergarten' ? [[x, z, hoursOf(place, { weekday: 0, rest: false, month: 10 }, hours.get(`${x},${z}`)).spans.at(-1)?.[1] ?? 19]] : [];
        });
      }).catch(error => signal.aborted || console.error('People do not know the shops', error));
      this.fence(transport);
      this.unbuilt.push(...transport.stadiums.map(arena));
      this.scene.add(this.landmarks);
      this.relight();
      this.redraw();
    } catch (error) {
      this.fail(error);
    }
  }

  /** Brings the regions of the overview that lie within `reach` and are not here yet, the nearest first. */
  private async approach(reach = this.reach, told: (part: number) => void = () => {}) {
    const { signal } = this.abort, { x, z } = this.controls.target, away = (name: string) => regionAway(name, x, z);
    const wanted = this.regionNames.filter(name => !this.regions.has(name) && away(name) < reach).sort((a, b) => away(a) - away(b));
    if (!wanted.length) return;
    this.approaching = true;
    // The next few are on their way while one is built.
    const ask = (name: string) => { this.regions.set(name, null); const way = this.whole ? Promise.resolve(this.whole.get(name)!) : json<Region>(`far/${name}.json`, signal); way.catch(() => {}); return way; }, coming = wanted.slice(0, 5).map(ask);
    let until = performance.now() + 30;
    try {
      for (const [i, name] of wanted.entries()) {
        const { cells, marks } = await coming[i];
        if (wanted[i + 5]) coming.push(ask(wanted[i + 5]));
        const list = Object.entries(cells).map(([key, cell]): [string, Cell, number, number] => [key, { ...BARE, ...cell }, ...cellOrigin(key)]).sort((a, b) => Math.hypot(a[2] + 500 - x, a[3] + 500 - z) - Math.hypot(b[2] + 500 - x, b[3] + 500 - z));
        for (const [key, cell] of list) {
          this.mains.set(key, cell.roads.filter(r => r.c < 2));
          this.outline.set(key, cell);
        }
        for (const [key, lanes] of Object.entries(marks)) this.lanes.set(key, { marks: lanes });
        const orders = list.map(([key, cell]) => this.order(key, cell));
        for (const order of orders) order.catch(() => {}); // told of below
        for (const [n, [key, cell]] of list.entries()) {
          const group = this.build(key, cell, await orders[n]);
          if (signal.aborted) return;
          this.afar.set(key, group);
          this.scene.add(group);
          this.actors.addRoads(`o${key}`, key, cell);
          if (performance.now() < until) continue;
          this.redraw();
          told((i + (n + 1) / list.length) / wanted.length);
          await new Promise(resolve => setTimeout(resolve));
          if (signal.aborted) return;
          until = performance.now() + (this.standing ? 8 : 30);
        }
        this.regions.set(name, list.map(([key]) => key));
      }
    } finally {
      // What did not come may be asked for again.
      for (const name of wanted) if (!this.regions.get(name)) this.regions.delete(name);
      this.approaching = false;
      this.redraw();
    }
  }

  /** As one moves about: regions ahead come, those far behind are let go, and lane lines lie only where they can be seen. */
  private horizon(now: number) {
    if (!this.standing || (!this.frozen && !this.behind && now - this.horizonAt < 500)) return;
    this.horizonAt = now;
    const { x, z } = this.controls.target, low = this.camera.position.y < 2500;
    if (!this.approaching && now >= this.failedUntil) this.approach().catch(error => { this.failedUntil = performance.now() + 5000; this.fail(error); });
    if (!this.approaching) for (const [name, keys] of this.regions) {
      if (!keys || regionAway(name, x, z) < this.reach * 1.4) continue;
      for (const key of keys) {
        this.demolish(key, this.afar.get(key)!);
        this.afar.delete(key);
        this.actors.removeRoads(`o${key}`);
        this.mains.delete(key);
        this.outline.delete(key);
        const lanes = this.lanes.get(key)?.group;
        if (lanes) this.erase(lanes);
        this.lanes.delete(key);
      }
      this.regions.delete(name);
      this.redraw();
    }
    // What lies at one's feet comes first, and as much of it as fits into a few milliseconds of every frame.
    const until = this.frozen ? Infinity : performance.now() + 4, due: [away: number, work: () => void][] = [];
    for (const [key, lane] of this.lanes) {
      const away = cellAway(key, x, z), near = away < (this.stays(lane.group) ? 3400 : 2500) && low;
      if (near === !!lane.group) continue;
      if (near) due.push([away, () => void this.paintLanes(key, lane).catch(error => this.fail(error))]);
      else due.push([0, () => { this.erase(lane.group!); lane.group = undefined; }]);
    }
    this.letter(due);
    due.sort((a, b) => a[0] - b[0]);
    let done = 0;
    for (; done < due.length && performance.now() < until; done++) due[done][1]();
    if (done) this.redraw();
    this.behind = done < due.length;
  }
  /** Is there more to do than the last frame had time for? */
  private behind = false;
  /** Boards over the roads are seen from a kilometre and read from fifty metres: their pictures are small, and whole only in the squares where one is. */
  private letter(due: [away: number, work: () => void][]) {
    const { x, y, z } = this.camera.position;
    for (const faces of this.plates) {
      const { own, boards, fine: has } = faces.userData as { own: THREE.MeshStandardMaterial; boards: Board[]; fine: number };
      const away = Math.hypot(cellAway(faces.parent!.userData.key, x, z), y), fine = away < (has === 1 ? 260 : 180) ? 1 : away < (has ? 1900 : 1500) ? 0.25 : 0;
      if (fine === has) continue;
      due.push([away, () => {
        own.map?.dispose();
        own.map = fine ? textures.directions(boards, fine) : null;
        faces.visible = !!fine;
        faces.userData.fine = fine;
        own.needsUpdate = true;
      }]);
    }
  }
  /** Everything a group holds of its own goes, and so does the group. */
  private erase(group: THREE.Group) {
    this.scene.remove(group);
    for (const child of group.children as THREE.Mesh[]) {
      if (!child.geometry) continue; // models standing in for blocks share theirs
      if (child instanceof THREE.InstancedMesh) child.dispose(); // the shape itself is shared
      else child.geometry.dispose();
      const own: THREE.MeshStandardMaterial | undefined = child.userData.own instanceof THREE.Material ? child.userData.own as THREE.MeshStandardMaterial : undefined;
      own?.map?.dispose();
      own?.dispose();
    }
  }
  /** A built square goes with its walls, obstacles and bridges. */
  private demolish(key: string, group: THREE.Group) {
    const gone = new Set<THREE.Object3D>(group.children);
    for (const faces of this.plates) if (gone.has(faces)) this.plates.delete(faces);
    for (const wall of this.pickable) if (gone.has(wall)) [wall.uuid, `${wall.uuid} own`].forEach(k => this.roofs.delete(k));
    this.pickable = this.pickable.filter(m => !gone.has(m));
    const left = this.walls3x3.get(key)!.filter(o => o !== group.userData.obstacles);
    if (left.length) this.walls3x3.set(key, left); else this.walls3x3.delete(key);
    this.squares.delete(group.id);
    this.bridges = this.bridges.filter(b => b.id !== group.id);
    (group.userData.parked as Many | undefined)?.dispose();
    this.erase(group);
  }
  /** The main roads around a square are known: what grows and shines there depends on them. */
  private knows = (key: string) => this.regionNames.length > 0 && regionsAbout(key).every(name => !this.regionNames.includes(name) || !!this.regions.get(name));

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
    this.broken = error;
    console.error(error);
    loadModels();
    this.events.onError(error);
  }

  private redraw() {
    this.dirty = true;
    this.shadowsDue = true;
  }

  // ---------- building the city ----------

  /** What the parts of a square look like. */
  private readonly looks: Record<Look, THREE.Material>;
  private readonly masons: Masons;

  /** Gives the numbers of a square to the builders; what comes back is put up by build(). */
  private order(key: string, cell: Cell) {
    const houses = plain(key, cell);
    return counted(this.masons.quarter(cell, houses)).then(parts => ({ houses, parts }));
  }

  private group(key: string) {
    const group = new StillGroup(), [x, z] = cellOrigin(key);
    group.position.set(x, 0, z);
    group.userData.key = key;
    return stationary(group);
  }
  /** Lays a part where it belongs. */
  private lay({ look, order, geometry, solid, houses }: Part, group: StillGroup, x: number, z: number, material = this.looks[look]) {
    // With room for what is put up later: lamps, things on the walls.
    group.bounds.union(BOUNDS.copy(geometry.boundingBox!).translate(SPOT.set(x, 0, z)).expandByScalar(15));
    const mesh = cellBounds(stationary(new THREE.Mesh(release(geometry, houses && WALLS), material)), x, z);
    mesh.renderOrder = order;
    mesh.receiveShadow = true;
    mesh.castShadow = !!solid;
    if (order < 0) (group.userData.flat ??= []).push(mesh);
    group.add(mesh);
    return mesh;
  }

  private build(key: string, cell: Cell, { houses: ordinary, parts }: { houses: Building[]; parts: Part[] }) {
    const group = this.group(key), [x, z] = cellOrigin(key);
    for (const part of parts) {
      if (part.look === 'boards') {
        // What is written on them is painted when somebody comes near enough to read it, see letter().
        const look = new THREE.MeshStandardMaterial({ roughness: 0.6 }), faces = this.lay(part, group, x, z, look);
        Object.assign(faces, { visible: false }).userData = { own: look, boards: cell.boards, fine: 0 };
        this.plates.add(faces);
        continue;
      }
      const mesh = this.lay(part, group, x, z), { material } = mesh;
      if (part.order < 0 && !material.depthWrite && !material.stencilWrite && !material.transparent && material instanceof THREE.MeshStandardMaterial) this.cover.ground(mesh, x, z);
      if (!part.houses) continue;
      mesh.customDepthMaterial = this.wallDepth;
      const list = part.houses.which.map(i => ordinary[i]);
      mesh.userData = { ...part.houses, list, by: list.flatMap((b, i) => (b.by ? [[b.by, i]] : [])) };
      if (mesh.userData.by.length) this.erected = '';
      this.pickable.push(mesh);
    }
    if (cell.parked.length) {
      const cars = new Many(this.shapes.parked, cell.parked.length / 3);
      cars.castShadow = cars.receiveShadow = true;
      group.add((group.userData.parked = cars));
      cars.userData = { places: cell.parked, away: new Map<number, THREE.Matrix4>() };
      this.park(cars);
    }
    const trees = openTrees(key, cell);
    const square: Square = { corner: [x, z], houses: ordinary, trees: null };
    this.squares.set(group.id, square);
    if (trees.length) group.userData.unplanted = () => {
      this.trees.add(key, x, z, (square.trees = plant(key, cell, trees, mainsAround(this.mains, x, z))));
      this.leaves.add(key, x, z, square.trees, [...cell.pavements, ...cell.fences]);
    };
    group.userData.heard = { trees, areas: cell.areas.filter(a => a.k === 'water'), waterways: cell.waterways };
    if (cell.lamps.length || cell.bridgeLamps) {
      group.userData.unlit = cell; // their kind depends on the main roads, which may come later
    }
    const solid = obstacles(x, z, cell.buildings);
    group.userData.obstacles = solid;
    const [i, j] = key.split('_').map(Number);
    for (const road of cell.roads) if (road.y) this.bridges.push({ i, j, id: group.id, path: makePath(road.p, [x, z], road.w / 10, false, false, road.y), cover: road.cover });
    this.walls3x3.set(key, [...(this.walls3x3.get(key) ?? []), solid]);
    return group;
  }

  /** Gives the simple cars in the yards the size and colour of the real ones that take their place close by. */
  private park(cars: Many) {
    const { places, away } = cars.userData as { places: number[]; away: Map<number, THREE.Matrix4> };
    const [matrix, size] = [new THREE.Matrix4(), new THREE.Vector3()];
    for (let i = 0; i < cars.count; i++) {
      const [x, z, degrees] = [places[i * 3], places[i * 3 + 1], places[i * 3 + 2]];
      const car = carOf(x + z, this.light);
      const [length, height, width] = car.size;
      matrix.makeRotationY((-degrees * Math.PI) / 180).scale(size.set(length / 4.4, height / 1.44, width / 1.74)).setPosition(x / 10, 0, z / 10);
      if (away.has(i)) away.set(i, matrix.clone());
      else cars.setMatrixAt(i, matrix);
      cars.setColorAt(i, css(colourOf(car, x + z)));
    }
    cars.instanceMatrix.needsUpdate = cars.instanceColor!.needsUpdate = true;
  }

  /** Lane lines of the main roads. They come after the city: nobody sees them from above. */
  private async paintLanes(key: string, lane: { marks: Mark[]; group?: StillGroup }) {
    const group = lane.group = this.group(key), [x, z] = cellOrigin(key);
    const parts = await counted(this.masons.lanes(lane.marks));
    if (lane.group !== group) return; // one has gone away meanwhile
    for (const part of parts) this.lay(part, group, x, z);
    this.scene.add(group);
    this.redraw();
  }

  /** The walls and things of a square stand now: cars have moved off the walls, people walk round what is new. */
  private furnished(key: string, what: Dressed, spots: Bump[]) {
    this.actors.surface.set(key, spots);
    const cars = this.cells.get(key)?.userData.parked as Many | undefined;
    if (cars) {
      const { places, away } = cars.userData as { places: number[]; away: Map<number, THREE.Matrix4> };
      away.clear();
      cars.count = places.length / 3;
      this.park(cars);
      this.valetAt = 0;
    }
    this.actors.fence(key, this.around.solids(key));
    this.actors.people.dress(key, what);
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
    const mains = mainsAround(this.mains, ox, oz);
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

  /** Loads the blocks around the point of interest and drops the ones left behind. */
  private stream(now: number) {
    const { index, radius } = this;
    if (!index) return;
    this.horizon(now);
    const distance = (key: string) => index.distance(key, this.controls.target);
    // On a flight what will be seen on landing is asked for: the overview of the whole city stands on the way as it is.
    const [aim, from] = this.flight?.to ?? [this.controls.target, this.camera.position];
    const ahead = (key: string) => index.distance(key, aim);
    for (const [key, group] of this.cells) {
      if (!group || Math.min(distance(key), ahead(key)) < radius * (this.frozen ? 1 : 1.35)) continue;
      this.demolish(key, group);
      this.actors.removeRoads(key);
      this.cells.delete(key);
      for (const name of [key, `${key} doors`]) if (this.lampCells.delete(name)) this.lampVersion++;
      this.around.leave(key);
      this.actors.surface.set(key);
      this.trees.remove(key);
      this.leaves.remove(key);
      this.actors.fence(key);
      this.actors.people.dress(key);
      this.redraw();
    }
    this.refine(distance);
    // As many blocks as fit into a few milliseconds: the city fills in fast and the picture still moves. What is looked at first.
    const sooner = byUrgency(from, aim);
    if (this.ready.length > 1) this.ready.sort((a, b) => sooner(a.key, b.key));
    const until = performance.now() + 14, early: typeof this.ready = [];
    for (let next = this.ready.shift(); next; next = performance.now() < until ? this.ready.shift() : undefined) {
      this.coming.delete(next.key);
      // Left far behind while it waited: let it be asked for again when one comes back.
      if (Math.min(distance(next.key), ahead(next.key)) >= radius * 1.35) { this.cells.delete(next.key); continue; }
      // Walls and fences go round the big houses, which only the overview knows.
      if (this.regionNames.includes(regionOf(next.key)) && !this.regions.get(regionOf(next.key))) { early.push(next); continue; }
      const group = this.build(next.key, next.cell, next.built);
      this.actors.addRoads(next.key, next.key, next.cell);
      this.around.arrive(next.key, next.cell);
      this.cells.set(next.key, group);
      this.scene.add(group);
      this.redraw();
    }
    this.ready.push(...early);
    const nearby = index.around(this.controls.target, 1100);
    // What has come and waits to be built is neither wanted nor on its way.
    const came = new Set(this.ready.map(r => r.key));
    const wanted = index.around(aim, radius).filter(key => !this.cells.get(key) && !came.has(key) && ahead(key) < radius);
    const { drop, ask } = plan(wanted, [...this.coming.keys()].filter(key => !came.has(key)), from, aim);
    // On a flight what is passed over is not waited for.
    for (const key of drop) {
      this.coming.get(key)!.abort();
      this.coming.delete(key);
      this.cells.delete(key);
    }
    if (now >= this.failedUntil) for (const key of ask) {
      if (this.cells.has(key)) continue;
      const stop = new AbortController();
      this.coming.set(key, stop);
      this.cells.set(key, null);
      json<Cell>(`${key}.json`, stop.signal).then(
        async came => {
          if (stop.signal.aborted) return;
          const cell = this.around.clear(key, { ...BARE, ...came });
          cell.parked = openCars(key, cell);
          const built = await this.order(key, cell);
          if (!stop.signal.aborted) this.ready.push({ key, cell, built });
        },
      ).catch(
        error => {
          if (stop.signal.aborted) return;
          this.coming.delete(key);
          this.cells.delete(key);
          this.failedUntil = performance.now() + 5000;
          this.fail(error);
        },
      );
    }
    // Once the blocks around the viewer stand, the rest arrives without a word.
    const waiting = !this.standing || nearby.some(key => !this.cells.get(key) && distance(key) < 1100) || (this.loading && this.patience.late > this.patience.drawn);
    if (!waiting) loadModels();
    if (!waiting && this.loading) this.events.onProgress(1);
    if (waiting !== this.loading) this.events.onLoading((this.loading = waiting));
  }

  /** Things leave later than they come, so nothing blinks at the border. Run from outside it has no past: only the view itself matters. */
  private stays = (there: unknown) => !!there && !this.frozen;

  private strip(wall: THREE.Mesh) {
    const own = wall.userData.own as THREE.Mesh | undefined;
    if (!own) return;
    this.roofs.delete(`${wall.uuid} own`);
    own.removeFromParent();
    own.geometry.dispose();
    wall.userData.own = undefined;
  }

  /** Swaps typical blocks near the viewer for models with photographed walls; by night their own lit windows look better. */
  private exchange(distance: (key: string) => number) {
    if (Object.keys(this.series).length < 3) return;
    let budget = 1;
    for (const wall of this.pickable) {
      if (wall.material !== this.walls) continue;
      const { list, starts, stands } = wall.userData as { list: Building[]; starts: number[]; stands?: THREE.Group };
      const wanted = !this.dark && !shared.history.value && this.camera.position.y < (this.stays(stands) ? 900 : 700) && distance(wall.parent!.userData.key) < (this.light ? 600 : 1100) * (this.stays(stands) ? 1.3 : 1);
      if (wanted === !!stands || (wanted && !budget)) continue;
      const when = wall.geometry.getAttribute('when') as THREE.BufferAttribute;
      if (stands) {
        wall.parent!.remove(stands);
        for (const m of stands.children) (m as THREE.InstancedMesh).dispose();
      }
      const places: Record<Stand['model'], THREE.Matrix4[]> = { block4: [], block5: [], block6: [] };
      list.forEach((b, i) => {
        const stand = !b.by && standIn(b);
        if (!stand) return;
        if (wanted) places[stand.model].push(...stand.matrices);
        // 255 is later than any year shown: the plain walls disappear while the model stands there.
        write(when, 0, wanted ? 255 : b.y ? b.y - YEAR_ZERO : 0, starts[i], starts[i + 1]);
      });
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
        if (places.block5.length) group.add(porches(places.block5, this.concrete));
        wall.parent!.add(group);
      }
      this.redraw();
    }
  }

  /** The parked cars nearest to the viewer are drawn by the actors, with real models; their plain copies step aside. */
  private valet(x: number, z: number, close: boolean) {
    const near: { number: number; x: number; z: number; heading: number; range: number; mesh: Many; i: number }[] = [];
    const meshes: Many[] = [];
    const reach = this.light ? 35 : 75;
    // Those that somebody has pushed are not to be seen back in their places from further away.
    const { shoved } = this.actors, far = shoved.size ? 400 : reach;
    const lots = [...this.cells].flatMap(([key, group]) => (group?.userData.parked ? [[group.userData.parked as Many, ...cellOrigin(key)] as const] : []));
    for (const [mesh, cx, cz] of this.bays ? [...lots, [this.bays, 0, 0] as const] : lots) {
      if (mesh.userData.away.size) meshes.push(mesh);
      if (!close || (mesh !== this.bays && (x < cx - far || z < cz - far || x > cx + 1000 + far || z > cz + 1000 + far))) continue;
      const places = mesh.userData.places as number[];
      for (let i = 0; i < places.length; i += 3) {
        const at = { x: cx + places[i] / 10, z: cz + places[i + 1] / 10 }, away = Math.hypot(at.x - x, at.z - z), range = away < far && shoved.size && shoved.has(standsAt(at)) ? 0 : away;
        if (range < reach) near.push({ number: places[i] + places[i + 1], ...at, heading: (places[i + 2] * Math.PI) / 180, range, mesh, i: i / 3 });
      }
    }
    this.actors.parked = near.sort((a, b) => a.range - b.range).slice(0, this.light ? 15 : 60);
    const wanted = new Map<Many, Set<number>>(meshes.map(m => [m, new Set()]));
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
      if (mesh.visible) mesh.settle();
    }
  }

  /** Balconies, cornices and entrances for the blocks close to the viewer. */
  private refine(distance: (key: string) => number) {
    this.exchange(distance);
    lookFrom(this.scene, this.camera, this.renderer.domElement.height, this.frozen);
    const until = this.frozen ? Infinity : performance.now() + 5;
    for (const [key, group] of this.cells) {
      const parked = group?.userData.parked as Many | undefined;
      // What grows where depends on the main roads, which may come later; a square or two a frame, for each takes some milliseconds.
      if (group?.userData.unplanted && performance.now() < until && this.knows(key)) {
        group.userData.unplanted();
        group.userData.unplanted = undefined;
        this.redraw();
      }
      if (group?.userData.unlit && distance(key) < 3000 && this.knows(key)) {
        group.add((group.userData.lamps = this.lamps(key, group.userData.unlit)));
        group.userData.unlit = undefined;
        this.redraw();
      }
      if (group?.userData.lamps) (group.userData.lamps as THREE.Group).visible = distance(key) < (this.night > 0.3 ? 3000 : 1600);
      if (parked) {
        parked.visible = this.graphics.cars > 0 && this.camera.position.y < 900 && distance(key) < 2400;
        // The full model only where one can stand next to it, or where a long lens brings it as near.
        parked.parts = this.camera.position.y < 60 * closer() && distance(key) < 720 * closer() ? this.shapes.parkedNear : this.shapes.parked;
        if (parked.visible) parked.settle();
      }
    }
    let budget = 1;
    const { x, z } = this.controls.target;
    if (this.schools.length) for (const wall of this.pickable) {
      if (this.schooled.has(wall)) continue;
      this.schooled.add(wall);
      const { list, starts } = wall.userData as { list: Building[]; starts: number[] };
      if (starts && shutNear(wall.geometry, starts, list, wall.parent!.position.x, wall.parent!.position.z, this.schools)) this.dirty = true;
    }
    // In the history of the city a house that is not built yet has nothing on its roof; the things know no years, so all are put away.
    this.roofs.group.visible = shared.upTo.value >= 254;
    if (this.roofs.update()) this.redraw();
    for (const wall of this.pickable) {
      const group = wall.parent!;
      const trim = wall.userData.trim as THREE.Mesh | undefined;
      // By day typical blocks are photographed models; when these are gone, in the dark, they need balconies, doors and shops of their own.
      const bare = !!trim && !wall.userData.stands && cellAway(group.userData.key, x, z) < (this.stays(wall.userData.own) ? 330 : 250);
      if (!bare) this.strip(wall);
      else if (!wall.userData.own && !wall.userData.trimming && budget) {
        budget--;
        void this.dress(wall, true);
      }
      const wanted = this.camera.position.y < (this.stays(trim) ? 900 : 700) && wall.material === this.walls && distance(group.userData.key) < (this.light ? 600 : 1000) * (this.stays(trim) ? 1.3 : 1);
      if (wanted && !trim && !wall.userData.trimming && budget) {
        budget--;
        void this.dress(wall, false);
      } else if (!wanted && trim) {
        this.strip(wall);
        group.remove(trim, wall.userData.foot);
        (wall.userData.foot as THREE.Mesh).geometry.dispose();
        if (this.lampCells.delete(`${group.userData.key} doors`)) this.lampVersion++;
        trim.geometry.dispose();
        this.roofs.delete(wall.uuid);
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

  /** Hangs balconies, doors and shops on the houses of a wall: on those that are walls by day too, or, `own`, on those a photographed model stands for by day. */
  private async dress(wall: THREE.Mesh, own: boolean) {
    // Where a small landmark may stand, nothing is put on the house of the map.
    const group = wall.parent as StillGroup, list = (wall.userData.list as Building[]).filter(b => !b.by), houses = list.filter(b => !!standIn(b) === own), { x: ox, z: oz } = group.position;
    wall.userData.trimming = true;
    try {
      const [trim, foot] = await counted(this.masons.trims(houses, own ? undefined : list));
      if (!group.parent) return; // left behind meanwhile
      const mesh = this.lay(trim, group, ox, oz);
      mesh.customDepthMaterial = this.wallDepth;
      wall.userData[own ? 'own' : 'trim'] = mesh;
      this.roofs.set(own ? `${wall.uuid} own` : wall.uuid, ox, oz, houses);
      this.redraw();
      if (own) return;
      wall.userData.foot = this.lay(foot, group, ox, oz);
      this.lampCells.set(`${group.userData.key} doors`, { x: ox, z: oz, spots: foot.lights!.map((v, i) => (i % 3 === 0 ? v + ox : i % 3 === 1 ? v + oz : v + 3)) });
      this.lampVersion++;
      for (const b of list) {
        if (!b.u || !b.n || b.h < 66) continue;
        const { x, z, angle, length, height } = frontOf(b);
        const width = Math.min(24, Math.max(9, length * 0.36));
        const board = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.86, width * 0.086), new THREE.MeshStandardMaterial({ map: textures.nameBoard(b.n), roughness: 0.6 }));
        board.position.set(x + Math.cos(angle) * 5.36, height - 0.34, z + Math.sin(angle) * 5.36);
        board.rotation.y = Math.PI / 2 - angle;
        mesh.add(board);
      }
    } catch (error) {
      this.fail(error);
    } finally {
      wall.userData.trimming = false;
    }
  }

  /** From where and when the famous places were last looked over; nothing when something new has come since. */
  private erected = '';
  /** Builds the famous places, nearest first and as many as a few milliseconds of a frame allow, and hides those too far or not yet standing. */
  private erect() {
    if (!this.standing) return;
    const from = this.camera.position;
    // Who is there, and how finely, changes when one has gone a few steps or the clock is turned.
    const look = [Math.round(from.x / 5), Math.round(from.z / 5), this.hour, this.date, shared.upTo.value, this.loading, this.unbuilt.length].join();
    if (look === this.erected && !this.frozen) return this.fillBays();
    this.erected = look;
    const away = ({ clear: [[x, z]] }: Landmark) => Math.hypot(x - from.x, z - from.z);
    // On a phone the house of the map looks the same from nearer already, as balconies do, see refine().
    const small = ({ within }: NonNullable<Landmark['close']>) => within * (this.light ? 0.6 : 1);
    // While the first view is on its way only what stands in it is built. The many small ones, which have no page, always wait until one comes near,
    // and nobody is built before he can be seen.
    const due = this.unbuilt.filter(l => away(l) < (l.close ? small(l.close) + 150 : this.loading ? 1500 : Math.min(l.page === false ? 4000 : Infinity, seenFrom(l.high ?? 40) * 1.05))), until = performance.now() + 8;
    while (due.length && (this.frozen || performance.now() < until)) {
      const next = due.reduce((a, b) => (away(b) < away(a) ? b : a));
      due.splice(due.indexOf(next), 1);
      this.unbuilt.splice(this.unbuilt.indexOf(next), 1);
      const group = next.build();
      const { hosting } = group.userData as { hosting?: Hosting };
      const [x, z] = next.clear[0];
      group.userData = { landmark: next, building: card(next, group), venue: hosting && { ...hosting, name: next.name, x, z, hours: next.hours } };
      this.answer(group);
      this.landmarks.add(group);
      this.actors.people.block([x, z], () => [...footprint(group), ...Dining.solid(hosting?.tables ?? [])], {
        topchans: hosting?.topchans.map(t => ({ ...t, name: next.name })) ?? [], hosts: hosting?.posts.filter(p => p.feast), floor: (px, pz) => floorOf(group, px, pz),
      });
      // Shapes that several of them share are drawn by instances and stay whole.
      group.traverse(o => { if (o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh)) handOver(o.geometry as THREE.BufferGeometry, { look: o.material, keep: PICKED }); });
      this.glow(group);
      this.redraw();
    }
    const standing = new Set<string>(), open: Venue[] = [], rest = dayOff(this.date);
    for (const group of this.landmarks.children as THREE.Group[]) {
      const { landmark, building } = group.userData as { landmark?: Landmark; building: Building };
      if (!landmark) continue;
      const far = away(landmark);
      // Of a small place without a year nobody knows when it opened: in the city of the past its house stands there.
      const known = building.y || !landmark.close ? (building.y ?? YEAR_ZERO) - YEAR_ZERO <= shared.upTo.value : shared.upTo.value >= 254;
      // Whether it is there at all; whether it is in the picture is found out before every one, see conceal().
      const there = group.visible = group.userData.there = far < (landmark.close ? small(landmark.close) : seenFrom(building.h / 10)) && known;
      if (landmark.close && there) standing.add(landmark.name);
      if (group.userData.venue && there && far < 700) {
        open.push(group.userData.venue);
        if (darken(group, !this.actors.dining.awake(group.userData.venue, this.hour, rest))) this.dirty = true;
      }
      for (const part of group.children) if (part.name === 'fine') part.visible = far < (landmark.close ? 260 : 500);
      if (!landmark.near || group.userData.met || far > 700) continue;
      group.userData.met = true;
      void landmark.near(group).then(() => {
        group.userData.bounds = undefined;
        this.landmarks.stir();
        this.answer(group);
        this.redraw();
      });
    }
    this.giveWay(standing);
    void this.invite();
    if (this.actors.dining.show(open)) {
      for (const name of this.lampCells.keys()) if (name.startsWith('at ')) this.lampCells.delete(name);
      // Their lamps are warm and small, as those over a door.
      for (const { name, x, z, lamps } of open) if (lamps.length) this.lampCells.set(`at ${name}`, { x, z, spots: lamps.flatMap((v, i) => (i % 2 ? [v, 3] : [v])) });
      this.lampVersion++;
      this.redraw();
    }
    this.fillBays();
  }

  /** Cars of the guests: plain ones from afar, like those in the yards, see valet(). */
  private fillBays() {
    const { cars, version } = this.actors.dining;
    if (this.bays?.userData.version !== version) {
      this.bays?.removeFromParent();
      this.bays?.dispose();
      this.bays = null;
      if (!cars.length) return;
      this.bays = new Many(this.shapes.parkedNear, cars.length / 3);
      this.bays.castShadow = this.bays.receiveShadow = true;
      this.bays.userData = { places: cars, away: new Map<number, THREE.Matrix4>(), version };
      this.park(this.bays);
      this.scene.add(this.bays);
      this.valetAt = 0;
      this.redraw();
    }
    this.bays.visible = this.graphics.cars > 0;
    if (this.bays.visible) this.bays.settle();
  }

  /** Hides the houses of the map in whose place small landmarks stand now, and brings back those of the others. */
  private giveWay(standing: Set<string>) {
    for (const wall of this.pickable) {
      const { by = [], list, starts } = wall.userData as { by?: [name: string, i: number][]; list: Building[]; starts: number[] };
      for (const [name, i] of by) {
        const when = wall.geometry.getAttribute('when') as THREE.BufferAttribute;
        // 255 is later than any year shown, as in exchange().
        const { y } = list[i], wanted = standing.has(name) ? 255 : y ? y - YEAR_ZERO : 0;
        if (when.getX(starts[i]) === wanted) continue;
        write(when, 0, wanted, starts[i], starts[i + 1]);
        this.redraw();
      }
    }
  }

  /** The day whose feasts are known. */
  private feastDay = '';
  private async invite() {
    if (this.loading || this.feastDay === this.date || !city.occasions) return;
    const date = (this.feastDay = this.date);
    const occasions = await city.occasions(date).catch(error => (console.error('No feasts today', error), []));
    if (date !== this.date) return;
    this.actors.dining.invite(occasions);
    this.actors.people.learn({ occasions });
    this.erected = '';
  }

  /** Whatever part of a famous place is clicked, its card opens. */
  private answer(group: THREE.Group) {
    const { building } = group.userData as { building: Building };
    group.traverse(part => {
      if (!(part instanceof THREE.Mesh) || part.userData.list) return;
      part.userData = { list: [building], starts: [0] };
      this.pickable.push(part);
    });
  }

  // ---------- every frame ----------

  private frame(now: number) {
    const rest = this.mode !== 'fly' || this.flight || this.loading ? 0 : restAfter(now - this.touched, this.halted !== null);
    // The frames of a screen come a little early or late.
    if (now - this.last < rest - 4) return;
    const dt = Math.min(0.1, (now - this.last) / 1000);
    // How long a frame takes is only known while it is not put off.
    if (rest) this.pace.since = now;
    else this.pace.ms += (Math.min(200, now - this.last) - this.pace.ms) * 0.04;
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
    else if (this.looked === null) {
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
    this.arrange(now, dt);
    this.host(now);
    // Nobody moves in before the first houses stand: until then every millisecond goes to building them.
    if (this.standing) this.live(dt, now);
    if (this.dirty) this.render(now);
  }

  /** From the viewer to what they look at, metres. */
  private get distance() {
    return this.mode === 'fly' ? this.camera.position.distanceTo(this.controls.target) : 90;
  }

  /** Takes in what has been loaded for the view and puts away what was left behind. `dt`: seconds since the last time; without it nothing is done gently. */
  private arrange(now: number, dt = Infinity) {
    const { target } = this.controls;
    this.stream(now);
    this.erect();
    // A few milliseconds a frame: with its longest step no frame waits for more than eight. Run from outside nobody waits for the next one.
    if (this.around.update(this.camera.position, target, now, this.frozen ? Infinity : 4)) [this.dirty, this.shaded[0]] = [true, ''];
    if (this.leaves.lay(this.breeze.value, target)) {
      this.trees.stir();
      this.dirty = true;
    }
    const grown = this.trees.update(this.renderer, this.camera, dt, this.frozen ? undefined : this.patience);
    if (grown === 'new') this.redraw();
    else if (grown) this.dirty = true;
    // Much comes as copies of one thing in looks that others wear too, see editions().
    if (this.standing && now - this.editedAt > 3000) {
      this.editedAt = now;
      editions(this.scene);
    }
  }
  private editedAt = -Infinity;

  /** The city lives for `dt` seconds more, till `now` in milliseconds. In no time nobody moves, but all are shown where they are. */
  live(given: number, frame: number) {
    const { distance, controls: { target } } = this;
    // Everything that lives moves by the clock of the city, which a pause stops; the visitor and the camera go by the frames.
    const [now, dt] = [this.ticks(frame), this.halted === null ? given : 0];
    this.time.value = now / 1000;
    shared.now.value = (now / 1000) % 1000;

    const clock = this.hour * 3600 + (now - this.clockAt) / 1000;
    const view = { x: target.x, z: target.z, eye: this.camera.position, distance, hour: this.hour, clock, date: this.date, month: Number(this.date.slice(5, 7)), rest: dayOff(this.date), day: Date.parse(this.date) / 864e5, wind: this.weather?.windFrom ?? 90, night: this.night,
      air: { temperature: this.weather?.temperature ?? 18, rain: this.weather?.rain ?? 0, sun: this.sunDirection.y > 0.12 && (this.weather?.cloud ?? 0) < 70 } };
    const visitor = this.mode === 'fly' ? null : { body: this.player.body, driving: this.mode === 'drive', brakes: this.player.foot > 0.5, steer: this.player.steer, signal: this.blink(now) };
    if (!given || frame - this.valetAt > 400) {
      this.valetAt = frame;
      this.valet(target.x, target.z, distance < 260);
      this.findMetro(target.x, target.z);
    }
    if (this.actors.update(dt, now, view, visitor)) this.dirty = true;
    for (; this.actors.horns > 0; this.actors.horns--) this.events.onHorn();
    for (; this.actors.doors > 0; this.actors.doors--) this.events.onDoors();
    if (this.actors.wings) this.events.onWings(this.actors.wings);
    this.actors.wings = 0;
    const { bumped } = this.actors;
    if (bumped) {
      this.actors.bumped = null;
      if (bumped.deep > 0.025) this.jolt = Math.max(this.jolt, bumped.deep * 0.7);
      this.events.onBump(bumped.deep, bumped.loose);
    }
    this.wind(clock);
    if (this.actors.grown) {
      this.actors.grown = false;
      this.redraw();
    }
    if (this.followed && frame - this.followedAt > 400) this.follow(this.followed, frame);
    if (this.droppings.update(now, { x: view.x, z: view.z, clock, cars: this.actors.standing, light: this.light, own: visitor?.driving ? { ...visitor.body, car: this.actors.own } : null, birds: this.actors.droppers, rain: this.weather?.rain ?? 0, shaded: this.around.shaded }, this.camera)) this.dirty = true;
    if (this.fountains?.update(now, view, this.breeze.value)) this.dirty = true;
    if (this.leaves.update(this.camera, target, now / 1000, this.breeze.value)) this.dirty = true;
    if (this.boards.update(this.camera.position, clock, this.hour)) this.dirty = true;
    const day = { weekday: (new Date(`${this.date}T00:00:00Z`).getUTCDay() + 6) % 7, rest: view.rest, month: view.month };
    if (this.pharmacies.update(this.camera.position, this.hour, day, () => this.pickable.flatMap(wall => (wall.userData.list as Building[]).filter(b => !b.about && !b.m).map(b => ({ p: b.p, ox: wall.parent!.position.x, oz: wall.parent!.position.z }))))) this.dirty = true;
    if (this.parks?.update(now, view)) this.dirty = true;
    if (this.newYear.update(now, view)) this.dirty = true;
    // Moving shadows at a third of the frame rate look just as good.
    if (this.actors.close && ++this.beat % 3 === 0) this.sun.shadow.needsUpdate = true;
    if (this.falling.visible) {
      this.falling.material.uniforms.time.value = now / 1000;
      this.falling.material.uniforms.eye.value.copy(this.camera.position);
      this.dirty = true;
    }
  }

  /** When the clocks on the towers were last set, in steps of ten seconds. */
  private wound = -1;
  /** The clocks of the city tell its time. */
  private wind(clock: number) {
    if (Math.floor(clock / 10) === this.wound) return;
    this.wound = Math.floor(clock / 10);
    this.landmarks.traverse(o => { if (o.name === 'hand') o.rotation.z = (-clock / 3600 / o.userData.hours) * Math.PI * 2; });
    this.landmarks.stir();
    this.dirty = true;
  }

  private render(now: number) {
    const { distance, controls: { target } } = this;
    this.dirty = false;
    this.camera.near = this.looked !== null ? 1.5 : this.mode === 'fly' && !this.frozen ? Math.max(1, distance * 0.02) : this.seat ? 0.05 : 0.25;
    this.camera.updateProjectionMatrix();
    this.dome.position.copy(this.camera.position);
    this.stars.group.position.copy(this.camera.position);
    const smog = this.haze ? Math.min(1, (this.weather?.pm25 ?? 0) / 160) : 0;
    const wet = Math.min(1, ((this.weather?.rain ?? 0) + (this.weather?.snow ?? 0)) / 3);
    const murk = Math.max(smog, wet * 0.7);
    this.fog.near = lerp(1500 + distance, 60 + distance * 0.6, murk ** 0.6);
    this.fog.far = lerp(9000 + distance * 2.5, 2400 + distance * 1.7, murk ** 0.6);
    if (this.shadowsLater && (now - this.shadowsAt > 1000 || this.frozen)) [this.shadowsLater, this.shadowsDue] = [false, true];
    // While blocks pour in, shadows of the whole neighbourhood are redrawn a few times a second, not for each of them.
    if (this.shadowsDue && (now - this.shadowsAt > 300 || !this.ready.length)) {
      this.shaded = ['', ''];
      this.shadowsDue = false;
      this.shadowsAt = now;
    }
    this.shade(distance);
    // Lamps stand only in the blocks that are loaded: from high up the avenues shine by themselves.
    this.avenue.emissiveIntensity = this.night * 0.035 * THREE.MathUtils.smoothstep(distance, 1200, 4000);
    const lit = !this.bulb.visible || this.lampLight.update(this.renderer, target.x, target.z, distance, this.ticks(now), this.lampVersion, shared.shops.value, this.hour, [...this.lampCells.values(), ...this.around.lamps.values()], this.frozen ? undefined : this.patience);
    this.conceal();
    const eye = this.camera.position;
    this.cover.update(this.camera, this.mode === 'fly' ? null : this.cells.get(cellKey(eye.x, eye.z)), shared.upTo.value);
    // A picture that is taken from outside has to be whole.
    if (this.frozen) this.renderer.render(this.scene, this.camera);
    else {
      if (this.patience.render(this.scene, this.camera) || !lit) this.redraw();
    }
    this.actors.shades(true);
  }

  /** Squares that are neither in the picture nor throw a shadow into it are put aside whole: three.js would look at every thing in them. */
  private conceal() {
    this.camera.updateMatrixWorld();
    const view = VIEW.setFromProjectionMatrix(SEEN.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse), this.camera.coordinateSystem, this.camera.reversedDepth);
    // A tower of a hundred and seventy metres throws its shadow so far.
    const long = 170 * Math.min(6, Math.hypot(this.sunDirection.x, this.sunDirection.z) / Math.max(0.01, this.sunDirection.y));
    const lit = [this.sun, this.wide].filter(({ shadow }) => shadow.needsUpdate).map(({ target: { position }, shadow }) => ({ x: position.x, z: position.z, reach: shadow.camera.right * 1.5 + long }));
    const { x: ex, y: ey, z: ez } = this.camera.position, point = 2 / (this.camera.projectionMatrix.elements[5] * this.renderer.domElement.height);
    const look = (group?: THREE.Group | null, bounds = (group as StillGroup | null | undefined)?.bounds) => {
      if (!group || !bounds) return;
      const { min, max } = bounds, { key, flat, thin = false } = group.userData as { key?: string; flat?: THREE.Mesh[]; thin?: boolean };
      if (flat) {
        // All the ground of a far square is thinner than a point of the screen: from the street that begins two kilometres away.
        const away = cellAway(key!, ex, ez), now = ey * (1 / away - 1 / (away + CELL * 1.5)) < point;
        if (now !== thin) for (const mesh of flat) mesh.visible = !now;
        group.userData.thin = now;
      }
      let seen = bounds.isEmpty() || view.intersectsBox(bounds);
      for (let i = 0; i < lit.length && !seen; i++) {
        const { x, z, reach } = lit[i], dx = Math.max(min.x - x, 0, x - max.x), dz = Math.max(min.z - z, 0, z - max.z);
        seen = dx * dx + dz * dz < reach * reach;
      }
      group.visible = seen;
    };
    for (const group of this.cells.values()) look(group);
    for (const group of this.afar.values()) look(group);
    for (const { group } of this.lanes.values()) look(group);
    for (const group of this.landmarks.children as THREE.Group[]) if (group.userData.there) look(group, (group.userData.bounds ??= new THREE.Box3().setFromObject(group).expandByScalar(20)));
  }

  /** Keeps the sharp shadow map over what is close to the viewer and the wide one over the neighbourhood. */
  private shade(distance: number) {
    const turned = this.sunDirection.toArray().map(v => v.toFixed(4)).join();
    // One map in a frame; the wide one goes first, as it is the one that leaves holes.
    this.wide.shadow.needsUpdate = this.aim(this.wide, 1, distance * 2.2, 320, 3200, turned);
    if (this.aim(this.sun, 0, distance * 0.42, 48, 700, turned) || this.frozen) this.sun.shadow.needsUpdate = true;
    if (!this.wide.shadow.needsUpdate) return;
    // What moves would leave its shadow behind in a map that is drawn so rarely.
    this.actors.shades(false);
    this.dirty ||= this.frozen;
    // The very first time both, or there would be no shadows at all.
    if (this.cast) {
      this.shaded[0] = this.sun.shadow.needsUpdate ? '' : this.shaded[0];
      this.sun.shadow.needsUpdate = false;
      this.dirty = true;
    }
    this.cast = true;
  }
  private cast = false;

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
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const key = `${cx + i}_${cz + j}`;
      result.push(...(this.walls3x3.get(key) ?? []), ...this.around.solids(key));
    }
    return result;
  }

  private move(dt: number) {
    const { player, camera } = this;
    const { body } = player;
    if (this.seat) return this.rest(performance.now());
    const { x, z } = body;
    // Houses do not reach down into an underpass.
    const walls = this.nearby(x, z).filter(o => this.mode === 'drive' || !(this.fenced.has(o) || this.around.doors.has(o)));
    player.step(this.mode as 'walk' | 'drive', dt, (body.y ?? 0) < -2.5 ? [] : walls, this.actors.traffic(), this.actors.own);
    if (player.hits.length) this.bump(player.hits);
    const stairs = this.mode === 'walk' ? this.descend({ x, z }) : null;
    // With the eyes at the level of the street it would be cut by the screen and leave a gap.
    this.lid.visible = !stairs;
    const [cx, cz] = cellKey(x, z).split('_').map(Number);
    const decks = stairs ? [] : this.bridges.filter(({ i, j }) => Math.abs(i - cx) < 2 && Math.abs(j - cz) < 2);
    const under = footing(decks, body.x, body.z, body.y ?? 0);
    if (stairs) { /* stands on them */ }
    else if (under) Object.assign(body, { y: under.y + (under.y ? DECK : 0), climb: under.climb * (under.dx * Math.cos(body.heading) + under.dz * Math.sin(body.heading) > 0 ? 1 : -1) });
    else if (footing(decks, x, z, body.y ?? 0)) Object.assign(body, { x, z, speed: 0 }); // held back by the parapet
    else body.y = (body.y ?? 0) - 1; // set down over a cutting: falls to its floor
    const y = body.y ?? 0;
    this.controls.target.set(body.x, 0, body.z);
    if (this.mode === 'walk') {
      camera.position.set(body.x, y + 1.7, body.z);
      camera.rotation.set(player.pitch, -body.heading - Math.PI / 2, 0);
    } else {
      const [dx, dz] = [Math.cos(body.heading), Math.sin(body.heading)];
      // From behind a bus one has to see over it.
      const more = Math.max(0, this.actors.own.size[0] - 5.2);
      camera.position.lerp(new THREE.Vector3(body.x - dx * (8.5 + more * 1.1), y + 3.4 + more * 0.36, body.z - dz * (8.5 + more * 1.1)), 1 - Math.exp(-dt * 7));
      // A blow goes through whoever sits in the car, and is over in half a second.
      this.jolt *= Math.exp(-dt * 7);
      const beat = this.ticks(), shake = [Math.sin(beat / 23), Math.sin(beat / 17 + 1)].map(v => v * this.jolt);
      camera.lookAt(body.x + dx * 5 - dz * shake[0], y + 1.3 + more * 0.13 + shake[1] * 0.6, body.z + dz * 5 + dx * shake[0]);
      const kmh = Math.round(Math.abs(body.speed) * 3.6);
      if (kmh !== this.spoken) this.events.onSpeed((this.spoken = kmh));
    }
    this.dirty = true;
  }

  // ---------- tea ----------

  /** Asks to sit down whoever stands beside a topchan, and seats those who came for tea. */
  private host(now: number) {
    if (this.thirst && !this.flight) {
      const { places: [at, ...others], since } = this.thirst;
      const table = beside(this.actors.tables, at.x, at.z, 70);
      if (table) {
        this.thirst = null;
        this.sit(table);
      } else if (now - since > 14_000) {
        // Not every teahouse has room for a topchan: then to the next one.
        this.thirst = null;
        if (others.length) this.travel(others);
        else this.events.onNoTea();
      }
    }
    const near = this.mode === 'walk' && !this.seat ? beside(this.actors.tables, this.player.body.x, this.player.body.z) : null;
    if (near?.x !== this.offered?.x || near?.z !== this.offered?.z) this.events.onTable((this.offered = near));
  }

  /** Flies to a teahouse, the nearest one if none is named; the visitor sits down there as soon as its topchans are built. */
  goForTea(x?: number, z?: number) {
    const { target } = this.controls;
    const places = x === undefined || z === undefined ? this.actors.teahouses(target.x, target.z) : [{ x, z }];
    if (places.length) this.travel(places);
    else this.events.onNoTea();
  }
  private travel(places: { x: number; z: number }[]) {
    this.thirst = { places, since: performance.now() };
    this.company.prepare();
    this.flyTo(places[0].x, places[0].z, 90);
  }

  sit(table = this.offered) {
    if (!table) return;
    this.flight = null;
    this.select(null);
    const from = this.mode === 'fly' ? new THREE.Vector3(...eyes(table)) : this.camera.position.clone();
    if (this.mode !== 'walk') this.setMode('walk');
    this.seat = { table, from, since: performance.now() };
    Object.assign(this.player.body, { heading: table.angle, speed: 0, y: 0 });
    this.player.pitch = -0.24;
    if (this.camera.aspect < 1) {
      // A phone held upright is a narrow window: wider, and a little towards the host.
      this.player.body.heading -= 0.28;
      this.camera.fov = 80;
      this.camera.updateProjectionMatrix();
    }
    this.company.lay(table, this.ticks() / 1000);
    this.actors.guest = table;
    this.events.onTable((this.offered = null));
    this.events.onSeat(table);
    this.renderer.domElement.focus();
  }

  rise() {
    if (!this.seat) return;
    const [x, z] = outside(this.seat.table);
    Object.assign(this.player.body, { x, z, heading: this.seat.table.angle });
    this.player.pitch = 0.05;
    this.player.held.clear();
    this.camera.fov = 65;
    this.camera.updateProjectionMatrix();
    this.seat = null;
    this.company.lay(null);
    this.actors.guest = null;
    this.redraw();
    this.events.onSeat(null);
  }

  /** Drinks some tea; an empty bowl is filled again. */
  sip() {
    this.company.sip(this.ticks() / 1000);
  }

  /** The view of somebody who sits: the head turns, the city goes on. */
  private rest(now: number) {
    const { player, camera } = this;
    const { table, from, since } = this.seat!;
    // Whoever starts to walk gets up first.
    if (player.held.ahead || player.held.aside) return this.rise();
    const [x, y, z] = eyes(table);
    const { heading, pitch } = look(table, player.body.heading, player.pitch);
    Object.assign(player.body, { x, z, heading });
    player.pitch = pitch;
    this.controls.target.set(x, 0, z);
    camera.position.lerpVectors(from, new THREE.Vector3(x, y + Math.sin(now / 900) * 0.004, z), THREE.MathUtils.smoothstep((now - since) / 1200, 0, 1));
    // Eyes go down to the bowl while a hand reaches for it, and come back to where the visitor looked.
    const [bx, by, bz] = bowlAt(table);
    const down = Math.atan2(by - y, Math.hypot(bx - x, bz - z)) * 0.72;
    const aside = Math.atan2(Math.sin(table.angle - heading), Math.cos(table.angle - heading));
    const glance = this.company.glance(this.ticks(now) / 1000);
    camera.rotation.set(pitch + Math.min(0, down - pitch) * glance, -(heading + aside * 0.7 * glance) - Math.PI / 2, 0);
    camera.updateMatrixWorld();
    this.company.update(this.ticks(now) / 1000, camera, this.renderer.domElement.height, THREE.MathUtils.clamp((18 - (this.weather?.temperature ?? 18)) / 25, 0, 1), this.actors.company);
    this.dirty = true;
  }

  /** What a blow does: dents, a jolt and a bang. */
  private bump(hits: Hit[]) {
    this.actors.crashed(hits);
    const blow = Math.max(...hits.map(h => h.blow));
    if (blow < 1.5) return;
    this.jolt = Math.max(this.jolt, Math.min(0.5, blow * 0.035));
    this.events.onCrash(blow);
  }
  private jolt = 0;

  // ---------- controls for the page ----------

  /** Left or right indicator, and the same once more puts it out. */
  signal(side: -1 | 1) {
    this.player.flip(side);
  }
  /** All four, on and off. */
  hazard() {
    this.player.hazard = !this.player.hazard;
  }
  private signalling = { signal: 0, hazard: false, lit: false, since: 0 };
  /** Which of the visitor's indicators are lit just now; the buttons of the page blink with them. */
  private blink(now: number) {
    const { signal, hazard } = this.player, was = this.signalling;
    const since = signal === was.signal && hazard === was.hazard ? was.since : now, lit = (hazard || signal !== 0) && ((now - since) / BEAT) % 1 < 0.5;
    if (since !== was.since || lit !== was.lit) {
      this.signalling = { signal, hazard, lit, since };
      this.events.onSignal({ signal, hazard, lit });
    }
    return !lit ? 0 : hazard ? SHINE.left + SHINE.right : signal > 0 ? SHINE.right : SHINE.left;
  }

  hold(command: Command, on: boolean) {
    this.player.held.hold(command, on);
  }
  /** Where the thumb leads, see Hands. */
  lead(ahead: number, aside: number, fast: boolean) {
    this.player.held.lead(ahead, aside, fast);
  }

  /** Steps down to the street at the middle of the view. */
  enter(mode: 'walk' | 'drive', car?: { model: ModelName; colour: string }) {
    const { x, z } = this.controls.target;
    const { body } = this.player;
    if (mode === 'drive') {
      const road = this.actors.nearestRoad(x, z);
      if (!road) return;
      Object.assign(body, road);
      if (car) this.actors.setOwn(car.model, car.colour);
      this.camera.position.set(body.x - Math.cos(body.heading) * 8.5, 3.4, body.z - Math.sin(body.heading) * 8.5);
    } else {
      const look = this.camera.getWorldDirection(new THREE.Vector3());
      const wanted = Math.atan2(look.z, look.x), lane = this.around.lane(x, z, wanted);
      const [sx, sz] = lane ?? freeSpot(this.nearby(x, z), x, z);
      Object.assign(body, { x: sx, z: sz, y: 0, heading: lane?.[2] ?? openHeading(this.nearby(sx, sz), sx, sz, wanted), speed: 0 });
      this.player.pitch = 0.05;
    }
    this.select(null);
    this.flight = null;
    this.calm();
    this.setMode(mode);
    this.renderer.domElement.focus();
  }
  /** Nothing of the last drive is left: no indicator is on and nothing slides. */
  private calm() {
    Object.assign(this.player, { signal: 0, hazard: false, drift: { x: 0, z: 0 }, spin: 0 });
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
    this.rise();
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
    if (month >= season()[0] && month <= season()[1]) for (const [fx, fz] of this.jets) water = Math.min(water, Math.hypot(fx / 10 - x, fz / 10 - z));
    return {
      height: this.camera.position.y, hour: this.hour, month, trees,
      rain: this.weather?.rain ?? 0, wind: this.weather?.wind ?? 6,
      ...this.actors.around(x, z),
      water: water < 100 ? water : null,
    };
  }

  /** The visitor on foot or at the wheel: where, facing which way, and how fast, metres a second. */
  visitor() {
    return this.mode === 'fly' ? null : this.player.body;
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
    this.lid.visible = true;
    this.player.held.clear();
    this.controls.enabled = mode === 'fly';
    this.camera.fov = mode === 'walk' ? 65 : mode === 'drive' ? 58 : 45;
    this.redraw();
    this.events.onMode(mode);
  }

  private metro: MetroStop[] = [];
  /** For a map: the lines of the metro as they run, metres. */
  metroLines: { colour: string; p: number[] }[] = [];
  get metroStops(): readonly MetroStop[] { return this.metro; }
  private metroDoors: Door[] = [];
  /** Entrances as a car sees them. On foot one goes in, see walkIn. */
  private fenced = new Set<Obstacles>();
  /** The entrance the visitor went down. */
  private below: Door | null = null;
  private metroSaid: MetroStop | null = null;
  /** Gates of the stations by the line they belong to; seen only while it is shut. */
  private gates: { line: string; group: THREE.Group }[] = [];
  private gateSaid: string | null = null;
  /** When the line works, if the city says so. */
  private hoursOf = (line: string): Hours | null => { const { hours } = city.metro ?? {}; return hours ? date => hours(line, date) : null; };
  private shut(line = '') {
    const hours = this.hoursOf(line);
    return !!hours && !isOpen(hours, this.date, this.seconds / 3600);
  }
  private hangGates() {
    const { shut } = city.metro ?? {};
    const sets = new Map<string, Door[]>();
    for (const door of this.metroDoors) {
      const line = this.nearestStop(door.x, door.z)?.line;
      if (line !== undefined && city.metro?.hours) sets.set(line, [...(sets.get(line) ?? []), door]);
    }
    const words = shut && textures.plate(...shut);
    const look = words && new THREE.MeshStandardMaterial({ map: words, roughness: 0.6, emissive: '#fff', emissiveMap: words, emissiveIntensity: 0.35 });
    this.gates = [...sets].map(([line, doors]) => {
      const group = new THREE.Group();
      for (const kind of ENTRANCES) {
        const list = doors.filter(d => d.kind === kind);
        if (list.length) for (const [shape, material] of [[gate(kind), this.metal], ...(look ? [[plate(kind), look] as const] : [])] as const) {
          const mesh = new THREE.InstancedMesh(shape, material, list.length);
          list.forEach((d, i) => mesh.setMatrixAt(i, new THREE.Matrix4().makeRotationY((-d.turn * Math.PI) / 180).setPosition(d.x, 0, d.z)));
          group.add(mesh);
        }
      }
      group.visible = false;
      this.scene.add(group);
      return { line, group };
    });
  }

  private nearestStop(x: number, z: number) {
    return this.metro.reduce<MetroStop | null>((best, s) => (best && Math.hypot(best.x - x, best.z - z) <= Math.hypot(s.x - x, s.z - z) ? best : s), null);
  }
  private findMetro(x: number, z: number) {
    let stop: MetroStop | null = null;
    let barred: { name: string; opens: number } | null = null;
    if (this.mode === 'fly') stop = this.actors.metro.visible ? this.nearestStop(x, z) : null;
    else if (this.mode === 'walk') {
      const { body } = this.player;
      for (const door of this.metroDoors) if (Math.hypot(door.x - body.x, door.z - body.z) < 14) {
        stop = this.nearestStop(door.x, door.z);
        if (this.shut(stop?.line)) barred = { name: stop!.name, opens: this.hoursOf(stop!.line)!(this.date)[0] };
      }
      if (barred) stop = null;
    }
    if ((barred?.name ?? null) !== this.gateSaid) {
      this.gateSaid = barred?.name ?? null;
      this.events.onShut(barred);
    }
    for (const { line, group } of this.gates) if (group.visible !== this.shut(line)) {
      group.visible = !group.visible;
      this.dirty = true;
    }
    if (stop !== this.metroSaid) this.events.onMetro((this.metroSaid = stop));
  }

  /** Down the stairs of the metro, or null when none are underfoot. */
  private descend(was: Pick<Spot, 'x' | 'z'>) {
    const { body } = this.player;
    for (const door of this.metroDoors) {
      if (Math.hypot(door.x - body.x, door.z - body.z) > 7) continue;
      const stairs = walkIn(door, was, body);
      if (!stairs) continue;
      // Nobody comes in by a shut gate, though whoever is behind it may leave.
      if (this.shut(this.nearestStop(door.x, door.z)?.line) && (!walkIn(door, was, was) || stairs.inside)) {
        Object.assign(body, was, { speed: 0 });
        return null;
      }
      Object.assign(body, { x: stairs.x, z: stairs.z, y: stairs.y, climb: 0 });
      const stop = stairs.inside && this.nearestStop(door.x, door.z);
      if (stop) {
        this.below = door;
        this.player.held.clear();
        this.events.onDescend(stop);
      }
      return stairs;
    }
    return null;
  }
  /** Back on the street before the entrance one went down, facing away from it; or, after a ride, before one of the station that lies there. */
  comeUp(there?: { x: number; z: number }) {
    const away = (d: Door) => Math.hypot(d.x - there!.x, d.z - there!.z);
    const door = there ? this.metroDoors.reduce<Door | null>((best, d) => (best && away(best) <= away(d) ? best : d), null) : this.below;
    this.below = null;
    if (!door || (!there && this.mode !== 'walk')) return;
    if (this.mode !== 'walk') this.enter('walk');
    if (there) this.controls.target.set(door.x, 0, door.z);
    const turn = (door.turn * Math.PI) / 180;
    const [x, z] = freeSpot(this.nearby(door.x, door.z), door.x - Math.cos(turn) * 5.5, door.z - Math.sin(turn) * 5.5);
    Object.assign(this.player.body, { x, z, y: 0, heading: turn + Math.PI, speed: 0 });
    this.player.pitch = 0;
  }

  showMetro(on: boolean) {
    this.actors.metro.visible = this.dim.visible = on;
    this.dirty = true;
  }

  /** Shows only what stood by the end of `year`; null is today. */
  showYear(year: number | null) {
    shared.upTo.value = year === null ? 254 : year <= 1985 ? 0 : year - YEAR_ZERO;
    shared.history.value = year === null ? 0 : 1;
    driveIn(year);
    this.around.show(year === null);
    for (const group of this.cells.values()) if (group?.userData.parked) this.park(group.userData.parked);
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
    if (hour !== this.hour || date !== this.date) this.clockAt = this.ticks();
    // The sky that windows and water mirror is that of this moment, with its clouds.
    this.time.value = this.ticks() / 1000;
    this.told = weather;
    Object.assign(this, { date, hour, weather: this.rain === undefined ? weather : { temperature: 18, cloud: 100, snow: 0, snowDepth: 0, wind: 6, windFrom: 90, pm25: null, aqi: null, ...weather, rain: this.rain } });
    this.relight();
  }

  /** The weather as it was told, under the developer's rain. */
  private told: Weather | null = null;
  private rain?: number;
  /** The developer's own rain, cars and people instead of the real ones; what is not given is left as it is. */
  force({ rain, cars, people }: { rain?: number | null; cars?: number | null; people?: number }) {
    if (rain !== undefined) {
      this.rain = rain ?? undefined;
      this.setMoment(this.date, this.hour, this.told);
    }
    if (cars !== undefined) this.actors.cars.forced = cars ?? undefined;
    if (people !== undefined) this.actors.people.crowd(people);
    this.redraw();
  }

  /** What the city is doing just now, for the developer's window. */
  state() {
    const { cars, people } = this.actors;
    const out = cars.agents.filter((a, i) => a.path && i < cars.active);
    const clock = this.seconds;
    const [homes, , shops] = awake(this.hour);
    const w = this.followed;
    const told = w && this.actors.tell(w);
    return {
      date: this.date, hour: (clock / 3600) % 24, weather: this.weather, lit: homes, shops,
      cars: out.length, moving: out.filter(a => a.speed > 0.5).length,
      people: people.agents.length, walking: people.agents.filter(a => a.doing === 'walk').length,
      ms: this.pace.ms, calls: this.renderer.info.render.calls, triangles: this.renderer.info.render.triangles,
      walker: told && { id: w.id, role: told.role, text: told.text, from: w.errand.from, to: w.errand.to, place: told.name, next: nextStep(w, clock) },
    };
  }

  /** Opens the card of whoever is nearest to the middle of the view: the keyboard has no finger to point with. */
  followNearest() {
    const { target } = this.controls;
    const away = (w: Walker) => Math.hypot(w.x - target.x, w.z - target.z);
    const [nearest] = [...this.actors.people.agents].sort((a, b) => away(a) - away(b));
    if (!nearest) return;
    this.select(null);
    this.follow(nearest, performance.now());
  }

  /** Sun, sky, seasons and weather for the chosen moment. */
  /** When the clock of the city was stopped, and how long it has stood altogether, ms of the page. */
  private halted: number | null = null;
  private lost = 0;

  /** The clock of the city in milliseconds, at this moment of the page: it does not count what it stood. Only here is it made. */
  private ticks(now = performance.now()) {
    return (this.halted ?? now) - this.lost;
  }

  /** The clock of the city, seconds of its day; goes on past 86 400 when a night does. */
  get seconds() { return this.hour * 3600 + (this.ticks() - this.clockAt) / 1000; }

  /** Pause: cars, people, trains, lights, birds, water and leaves stand still; one still flies about and turns the hours. */
  halt(on: boolean) {
    if (on === (this.halted !== null)) return;
    if (on) this.halted = performance.now();
    else {
      this.lost += performance.now() - this.halted!;
      this.halted = null;
    }
    this.redraw();
  }

  /** Stops drawing while something covers the city. */
  pause(on: boolean) {
    this.player.held.clear();
    this.renderer.setAnimationLoop(on ? null : now => this.frame(now));
    if (on || !this.aside) return;
    // Nobody looks out of a train any more: everything as it was before the ride.
    const { position, quaternion, target, fov } = this.aside;
    this.camera.position.copy(position);
    this.camera.quaternion.copy(quaternion);
    this.camera.fov = fov;
    this.controls.target.copy(target);
    this.aside = this.actors.rider = null;
    this.redraw();
  }
  /** How the city was looked at before somebody took the metro. */
  private aside: { position: THREE.Vector3; quaternion: THREE.Quaternion; target: THREE.Vector3; fov: number } | null = null;
  /** The city as seen from the metro above the ground: one picture, see underground.ts. Otherwise it stands still, see pause(). */
  through({ now, eye, fov, drawn, hall, heading, ahead }: Glance) {
    const dt = Math.min(0.1, (now - this.last) / 1000), { camera, controls: { target } } = this;
    this.last = now;
    this.aside ??= { position: camera.position.clone(), quaternion: camera.quaternion.clone(), target: target.clone(), fov: camera.fov };
    camera.position.setFromMatrixPosition(eye);
    camera.quaternion.setFromRotationMatrix(eye);
    camera.fov = fov;
    camera.updateMatrixWorld();
    // What is looked at lies some way ahead on the ground: there the city is the most detailed.
    camera.getWorldDirection(target).setY(0).normalize().multiplyScalar(60).add(camera.position).setY(0);
    this.actors.rider = { x: camera.position.x, z: camera.position.z, heading, hall, ahead };
    this.arrange(now, dt);
    this.live(dt, now);
    if (drawn) this.render(now);
    return { night: this.night, sun: this.sunDirection };
  }
  private night = 0;
  /** Lamps, windows and floodlights of the famous places, and the leaves of their vines. */
  private glow(those: THREE.Object3D = this.landmarks) {
    const month = Number(this.date.slice(5, 7));
    those.traverse(o => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m?.name === 'lit') m.emissiveIntensity = this.night * 0.9;
      if (m?.name === 'crown') m.emissiveIntensity = 0.15 + this.night * 1.6;
      if (m?.name === 'flood') m.emissiveIntensity = this.night * 0.85;
      if (m?.name === 'vine') m.visible = month > 3 && month < 12;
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
    // The low sky of a dusty day is red, that of a clean one golden: every evening has its own weather. Over the grey of the dust itself.
    const red = (colour: THREE.Color) => colour.fromArray(dusty(colour.toArray() as Rgb, height, cloud, pm25 ?? 0));
    this.fog.color.copy(red(dull(look.horizon, 0.7)));
    uniforms.fogColor.value = this.fog.color.clone().convertLinearToSRGB();
    // Changed in place: every material holds these very objects.
    const { r, g, b } = red(dull(look.glow, 0.45)).clone().convertLinearToSRGB();
    Object.assign(air.airGlow.value, { r, g, b });
    Object.assign(air.airSun.value, { x, y: height, z, w: look.tint * (1 - overcast * 0.85) });
    uniforms.moon.value.set(...moon.to, moon.lit);
    this.stars.setMoment(this.date, this.hour, height, cloud, smog, moon.to);
    uniforms.night.value = night;
    uniforms.cover.value = cloud / 100;
    uniforms.bow.value = rainbow(height, rain, this.weather?.wet ?? 0, cloud);
    uniforms.under.value = underlight(height, cloud);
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
    shared.shops.value = evening;
    shared.clock.value = this.hour;
    shared.dusk.value = THREE.MathUtils.smoothstep(evening, 0.3, 0.9);
    air.airLamps.value.w = THREE.MathUtils.smoothstep(evening, 0.45, 1) * 2.1;
    this.bulb.visible = evening > 0.45;
    this.dark = night > 0.6;
    this.actors.setNight(Math.max(night, THREE.MathUtils.smoothstep(evening, 0.3, 0.9) * 0.6), shops, Math.max(smog, Math.min(1, (rain + snow) / 2)), Math.max(Math.min(1, rain * 4), this.weather?.wet ?? 0));

    const month = Number(this.date.slice(5, 7));
    this.fountains?.setMoment(month, night);
    this.parks?.setMoment(month, night);
    this.newYear.setMoment(this.date, this.hour, night);
    const cover = Math.min(1, snowDepth / 0.05);
    const [lawn, wild] = grass(this.date);
    this.ground.color.copy(wild);
    this.green.color.copy(lawn);
    this.court.color.setScalar(1.9);
    this.trees.setMoment(this.date, cover);
    shared.snow.value = cover * 0.92;
    air.airSnow.value.x = cover;
    // Wet asphalt shines, and goes on shining till it has dried.
    const wet = this.weather?.wet ?? (rain > 0 ? 1 : 0);
    for (const m of [this.street, this.avenue, this.pavement]) m.roughness = lerp(0.95, 0.35, wet);
    // Wet leaves do not fly, and under snow nothing is to be seen of any.
    this.leaves.setMoment(this.date, wet);
    this.leaves.group.visible = cover < 0.3 && this.graphics.trees;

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
    const place = distance < 1000 ? city.landmarks?.find(l => l.clear.some(([cx, cz, r]) => Math.hypot(cx - x, cz - z) < r)) : undefined;
    const offset = (place ? new THREE.Vector3(place.face[0], 0, place.face[1]) : this.camera.position.clone().sub(this.controls.target).setY(0)).normalize().multiplyScalar(distance * (place ? 0.66 : 0.82));
    const to = [target, target.clone().add(offset).setY(distance * (place ? 0.24 : 0.5))];
    const instant = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.flight = { from: [this.controls.target.clone(), this.camera.position.clone()], to, start: instant ? -Infinity : performance.now(), length: 2200 };
  }

  /** To a place of a list, as far as it takes to see a famous one whole: a tower from further away than a house. */
  visit(x: number, z: number) {
    const whole = this.famous(x, z).map(({ p, h }) => Math.max((p[2] - p[0]) * 2.2, (p[5] - p[1]) * 2.2, h * 3.9) / 10);
    this.flyTo(x, z, Math.min(420, Math.max(220, ...whole)));
  }
  /** Famous places that stand over this point. */
  private famous(x: number, z: number) {
    return this.landmarks.children.map(g => g.userData.building as Building).filter(({ p }) => x * 10 > p[0] && x * 10 < p[2] && z * 10 > p[1] && z * 10 < p[5]);
  }

  private ray(e: MouseEvent) {
    const box = this.renderer.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2), this.camera);
    return ray;
  }

  /** Nobody drives through metro entrances, and nobody at all through building sites. */
  private fence(t: Transport) {
    const block = (p: number[]) => {
      const key = cellKey(p[0] / 10, p[1] / 10);
      const solid = obstacles(0, 0, [{ p, h: 30, k: Kind.house }]);
      this.walls3x3.set(key, [...(this.walls3x3.get(key) ?? []), solid]);
      return solid;
    };
    for (let i = 0; i < t.entrances.length; i += 3) {
      const [x, z, degrees] = t.entrances.slice(i, i + 3);
      const [c, s] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
      this.fenced.add(block([[-3.5, -2.1], [4.4, -2.1], [4.4, 2.1], [-3.5, 2.1]].flatMap(([u, v]) => [(x + c * u - s * v) * 10, (z + s * u + c * v) * 10])));
    }
    this.plans = t.sites;
    for (const site of t.sites) block(site.p);
    for (const { outer } of t.stadiums) block(outer);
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
  /** Pins over places of a list: those of famous people, museums; null takes them away. */
  showPeople(spots: { x: number; z: number }[] | null, onPick?: (index: number) => void) {
    this.personPicked = onPick;
    // A pin floats over a tower and not inside it.
    this.show('people', spots && pinMesh(spots.map(({ x, z }) => ({ x, y: Math.max(40, ...this.famous(x, z).map(b => b.h / 10 + 12)), z, colour: '#7048e8' }))));
  }

  private pickSite(ray: THREE.Raycaster): { card: SiteCard; distance: number } | null {
    const pin = this.pins?.visible ? ray.intersectObject(this.pins, false)[0] : undefined;
    if (pin) return { card: this.cards[pin.instanceId!], distance: 0 };
    const hit = ray.intersectObjects(this.actors.siteGroup.children.filter(m => m.visible), false)[0];
    if (!hit) return null;
    const { list, starts } = hit.object.userData as { list: Site[]; starts: number[] };
    const number = list[starts.findLastIndex(start => start <= hit.face!.a)]?.s;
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

  /** `width` in decimetres. */
  showRoute(name: string, points: number[] | null, colour = '#1fbf62', width = 34) {
    this.showPaths(name, points && points.length >= 4 ? [points] : null, colour, width);
  }

  /** Many pieces of path at once, as one mesh. */
  showPaths(name: string, pieces: number[][] | null, colour = '#1fbf62', width = 34) {
    if (!pieces?.length) return this.show(name, null);
    const line = new THREE.Mesh(ribbonGeometry(pieces.map(points => ({ p: points.map(v => v * 10), w: width }))), new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.85, depthTest: false, side: THREE.DoubleSide, toneMapped: false, fog: false }));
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

  startTaxi(car: { model: ModelName; colour: string }) {
    this.enter('drive', car);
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
      if (stop && Math.hypot(stop.x - ground.x, stop.z - ground.z) < Math.max(60, this.camera.position.distanceTo(ground) * 0.03)) {
        this.select(null);
        this.flyTo(stop.x, stop.z, 700);
        return this.events.onStation(stop);
      }
    }
    const people = this.extras.get('people');
    const person = people && this.ray(e).intersectObject(people, false)[0];
    if (person) return this.personPicked?.(person.instanceId!);
    const near = this.actors.personAt(this.ray(e).ray);
    if (near && !(this.ray(e).intersectObjects(this.pickable, false)[0]?.distance < near.distance)) {
      this.select(null);
      return this.follow(near.walker, performance.now());
    }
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

  /** The person whose card is open, and the way their line was drawn for. */
  private followed: Walker | null = null;
  private followedAt = 0;
  private lined: unknown = null;
  /** Shows the card of somebody in the street and keeps it true; null closes it. */
  follow(walker: Walker | null, now = 0) {
    const told = walker && this.actors.tell(walker);
    this.followedAt = now;
    this.followed = told ? walker : null;
    const line = told && told.left ? walker!.way : null;
    if (line !== this.lined) this.showRoute('errand', line && told!.points, '#ff8a1f', 7);
    this.lined = line;
    this.events.onWalker(told);
  }

  select(building: Building | null, origin?: THREE.Vector3) {
    if (this.followed) this.follow(null);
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
    this.chosen = building && origin ? { building, x: origin.x, z: origin.z } : null;
    this.dirty = true;
    this.events.onPick(building);
    this.events.onSite(null);
    this.events.onPark(null);
  }

  // ---------- run from outside, see stage.ts ----------

  /** From now on nothing happens by itself: the city lives, and is drawn, only when it is told to. */
  freeze() {
    this.pause(true);
    this.frozen = true;
  }

  /** The size of the picture, in points of the page. */
  resize(width: number, height: number) {
    if (!width || !height) return;
    this.renderer.setSize(width, height);
    this.camera.aspect = width / height;
    this.frameView();
  }

  /** Puts the camera anywhere and turns it to any point; `fov` is what it sees from top to bottom, degrees. */
  look(from: Spot, to: Spot, fov = 45) {
    this.camera.position.set(from.x, from.y, from.z);
    this.camera.lookAt(to.x, to.y, to.z);
    this.camera.fov = fov;
    // Details, shadows and people gather round the target. What is near fills the picture, so for a camera low over the street
    // the target is not where it looks, far away, but on the way there.
    const share = Math.min(1, Math.max(30, from.y * 6) / Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z));
    this.controls.target.set(from.x + (to.x - from.x) * share, 0, from.z + (to.z - from.z) * share);
    this.around.forget();
  }

  // ---------- a window of a house, a photograph, the visitor's settings ----------

  private chosen: { building: Building; x: number; z: number } | null = null;
  private plans: Site[] = [];
  /** The view to come back to, while one looks out of a window. */
  private looked: string | null = null;

  /** The outline, metres, and the storeys of the clicked house, or of the highest block of a building site. */
  houseOf(site?: SiteCard): House | null {
    if (site) {
      const [top] = this.plans.filter(b => b.s !== undefined && this.cards[b.s]?.id === site.id).sort((a, b) => b.floors - a.floors);
      return top ? { p: top.p.map(v => v / 10), floors: top.floors, taken: this.insideAnother() } : null;
    }
    if (!this.chosen) return null;
    const { building: b, x, z } = this.chosen;
    return { p: seenOutline(b).map((v, i) => v / 10 + (i % 2 ? z : x)), floors: b.l ?? storeys((b.h - (b.r ?? 0)) / 10), taken: this.insideAnother(b) };
  }

  /** Whether a place at this height is inside a house of the city other than `own`. */
  private insideAnother(own?: Building) {
    // All the walls that stand: of the detailed squares and of the outline, where the big houses are. A famous place is skipped: its
    // outline here is a square around it, not its walls.
    const houses = this.pickable.map(wall => ({ x: wall.parent!.position.x, z: wall.parent!.position.z, list: wall.userData.list as Building[] }));
    return (px: number, pz: number, y: number) =>
      houses.some(({ x, z, list }) => list.some(b => b !== own && !b.about && y < b.h / 10 + 1 && y > (b.m ?? 0) / 10 && contains(seenOutline(b), (px - x) * 10, (pz - z) * 10)));
  }

  /** Looks out of a window; the camera is not moved by hand until unpeep(). */
  peep({ eye, to }: { eye: Spot; to: Spot }) {
    this.looked ??= this.view();
    this.flight = null;
    this.controls.enabled = false;
    if (this.highlight) this.highlight.visible = false;
    this.look(eye, to, 65);
    this.redraw();
  }

  unpeep() {
    if (this.looked === null) return;
    const view = this.looked;
    this.looked = null;
    this.controls.enabled = true;
    this.camera.fov = 45;
    this.camera.updateProjectionMatrix();
    if (this.highlight) this.highlight.visible = true;
    this.restore(view);
  }

  /** What the camera sees from top to bottom, degrees. */
  get fov() {
    return this.camera.fov;
  }
  set fov(degrees: number) {
    this.camera.fov = degrees;
    this.camera.updateProjectionMatrix();
    this.dirty = true;
  }

  /**
   * The picture drawn once more at this size. With `near` set, twice more with the world cut off just behind what is in the middle,
   * over black and over white: from the two the transparency of what is left is told.
   */
  photograph(width: number, height: number, near: boolean) {
    const { renderer, camera } = this;
    const [size, sharp, aspect, far, clear] = [renderer.getSize(new THREE.Vector2()), renderer.getPixelRatio(), camera.aspect, camera.far, renderer.getClearColor(new THREE.Color())];
    const take = () => {
      this.render(performance.now());
      const copy = Object.assign(document.createElement('canvas'), { width, height });
      copy.getContext('2d')!.drawImage(renderer.domElement, 0, 0);
      return copy;
    };
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.clearViewOffset();
    const whole = take();
    let front: [black: HTMLCanvasElement, white: HTMLCanvasElement] | null = null;
    if (near) {
      const ray = new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2(), camera);
      const ground = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0)), new THREE.Vector3());
      const distance = Math.min(ray.intersectObjects([...this.pickable, this.landmarks], true)[0]?.distance ?? Infinity, ground ? camera.position.distanceTo(ground) : Infinity, 20_000);
      camera.far = distance * 1.15 + 15;
      front = (['#000', '#fff'] as const).map(colour => {
        renderer.setClearColor(colour);
        return take();
      }) as [HTMLCanvasElement, HTMLCanvasElement];
      renderer.setClearColor(clear);
      camera.far = far;
    }
    renderer.setPixelRatio(sharp);
    renderer.setSize(size.x, size.y, false);
    camera.aspect = aspect;
    this.frameView();
    return { whole, front };
  }

  private graphics: Quality = { shadows: true, people: 1, cars: 1, trees: true, far: 1 };

  /** The visitor's settings, applied at once. */
  quality(next: Quality) {
    const was = this.graphics;
    this.graphics = next;
    if (was.shadows !== next.shadows) {
      this.renderer.shadowMap.enabled = next.shadows;
      this.scene.traverse(o => [(o as THREE.Mesh).material].flat().forEach(m => m && (m.needsUpdate = true)));
      this.shaded = ['', ''];
    }
    if (was.people !== next.people) this.actors.people.crowd(next.people);
    this.actors.cars.many = next.cars;
    this.trees.group.visible = this.leaves.group.visible = next.trees;
    this.radius = (this.light ? 1600 : 3200) * next.far;
    this.redraw();
  }

  /** One pass of putting everything in its place while nobody moves. True when nothing has changed and the city stands. */
  settle(now: number) {
    if (this.broken) {
      const why = this.broken;
      // A square that did not come is asked for again. Without the outline of the city there is nothing to go on with.
      if (this.standing) Object.assign(this, { broken: null, failedUntil: 0 });
      throw why;
    }
    const due = this.shadowsDue;
    this.dirty = this.shadowsDue = false;
    this.arrange(now);
    const changed = this.dirty;
    this.live(0, now);
    // Those who live make the picture dirty every time; only what has been built says that shadows are due.
    const built = this.shadowsDue;
    this.shadowsDue ||= due;
    return this.standing && !changed && !built;
  }

  /** Life begins at `now` with nobody in the streets, whatever was looked at before. */
  restart(now: number) {
    Object.assign(this, { clockAt: now, valetAt: now });
    this.actors.restart();
    this.parks?.forget();
  }

  /** One picture. The shadows of the neighbourhood take a frame of their own, see shade(): when they are due, it goes before. */
  draw(now: number) {
    const pictures = this.lighten();
    do this.render(now); while (this.dirty);
    pictures();
  }

  /** Shapes and pictures the video card has its own copy of. */
  private handed = new WeakSet<object>();
  /**
   * Nobody clicks on a city that is run from outside, so what the video card has got is not kept a second time: for Tashkent a gigabyte.
   * Shapes let go of their numbers by themselves; pictures do so when the returned function is called after drawing.
   */
  private lighten() {
    const { handed } = this;
    // Whether one sees past a famous place, and how one walks round it, is found out from its shape.
    const famous = new Set<THREE.Object3D>();
    this.landmarks.traverse(o => famous.add(o));
    const looks = new Set<THREE.Material>();
    this.scene.traverse(o => {
      const { geometry, material, customDepthMaterial } = o as THREE.Mesh;
      for (const look of [material, customDepthMaterial].flat()) if (look) looks.add(look);
      // An instanced shape shares its numbers with the next one made of the same pieces.
      if (!geometry || famous.has(o) || handed.has(geometry) || geometry instanceof THREE.InstancedBufferGeometry) return;
      handed.add(geometry);
      if (!geometry.boundingSphere) geometry.computeBoundingSphere();
      // Actors.find tells how big a model is.
      if (o instanceof THREE.InstancedMesh && !geometry.boundingBox) geometry.computeBoundingBox();
      for (const [name, numbers] of [...Object.entries(geometry.attributes), ['index', geometry.index] as const]) {
        // These go on changing.
        if (!(numbers instanceof THREE.BufferAttribute) || numbers instanceof THREE.InstancedBufferAttribute || numbers.usage !== THREE.StaticDrawUsage || name === 'when') continue;
        numbers.onUpload(() => { numbers.array = numbers.array.slice(0, 0); });
      }
    });
    const pictures = new Map<unknown, THREE.Texture[]>();
    for (const look of looks) for (const texture of Object.values(look)) if (texture instanceof THREE.Texture) {
      texture.onUpdate ??= () => { handed.add(texture); };
      pictures.set(texture.image, [...(pictures.get(texture.image) ?? []), texture]);
    }
    return () => {
      for (const [picture, textures] of pictures) {
        if (!textures.every(t => handed.has(t))) continue;
        if (picture instanceof ImageBitmap) picture.close();
        else if (picture instanceof HTMLCanvasElement) picture.width = picture.height = 0;
      }
    };
  }

  /** Famous places, or whatever Actors.find knows; the nearest first. */
  find(what: string, near: Spot): Found[] {
    const places = () => this.landmarks.children.flatMap(group => {
      const { landmark } = group.userData as { landmark?: Landmark };
      return landmark && group.userData.there ? [(group.userData.found ??= measured(landmark, group)) as Found] : [];
    });
    const away = ({ at }: Found) => Math.hypot(at.x - near.x, at.y - near.y, at.z - near.z);
    return (what === 'landmark' ? places() : this.actors.find(what)).sort((a, b) => away(a) - away(b));
  }

  /** What stands between two places, or around one of them; null when nothing does. The famous place called `but` is looked through. */
  between(from: Spot, to: Spot, but?: string) {
    const sites = this.actors.siteGroup.children.filter(yard => yard.visible).map(({ userData }): Building[] => (userData.risen ??= (userData.list as Site[]).map(rising)));
    return between([...this.squares.values(), ...this.around.sights()], sites, this.landmarks.children.filter(g => g.userData.there && g.userData.landmark?.name !== but), from, to, shared.upTo.value);
  }

  dispose() {
    this.abort.abort();
    for (const stop of this.coming.values()) stop.abort();
    this.masons.dispose();
    this.stars.dispose();
    this.trees.dispose();
    this.renderer.setAnimationLoop(null);
    this.observer.disconnect();
    this.controls.dispose();
    this.scene.traverse(o => o instanceof THREE.Mesh && o.geometry.dispose());
    this.environment?.dispose();
    this.reflections.dispose();
    pressWith(null);
    this.press.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
