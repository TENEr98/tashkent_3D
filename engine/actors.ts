import * as THREE from 'three';
import { loadModel, type ModelName } from './models/assets.ts';
import { BOXES, type Car, carNamed, carOf, colourOf, isCourier, isLorry, sizeFor } from './traffic/cars.ts';
import { spinning, wheeled } from './traffic/wheels.ts';
import { AXLES } from './models/axles.ts';
import { benchShadows, CONTACT_RADIUS, CONTACT_VIEW } from './ground/benchShadows.ts';
import type { Dropper, Parked } from './ground/droppings.ts';
import { opened, SEATS } from './traffic/coach.ts';
import { planeAt } from './traffic/flights.ts';
import { bridgeGeometry, deckGeometry, ON_RAILS, ribbonGeometry, siteFloors, siteGeometry, viaductRails } from './ground/geometry.ts';
import { stationary, StillGroup } from './ground/stationary.ts';
import { city } from './city.ts';
import { LOOKS, placeOf, roleName } from './people/errands.ts';
import { PLAIN, saloon, setBoards } from './models/bus.ts';
import * as models from './models/models.ts';
import { closer, Many, type Part, standing } from './models/many.ts';
import { linesOf } from './metro/line.ts';
import { every, LineTimes, spanAt } from './metro/service.ts';
import { entrance, ENTRANCES, entranceKind, PITS } from './metro/stationEntrances.ts';
import { bowl, china, FOOT, teapot } from './tea/china.ts';
import type { Neighbour } from './tea/company.ts';
import { beside, bowlOf, CLOTH, placed, POT, shoesOf, type Table } from './tea/seat.ts';
import { Glare, GLARE } from './traffic/glare.ts';
import { LAMPLIGHT, type Lamps, lampsOf, SHINE } from './traffic/lamps.ts';
import { along, makePath, Network, type Path } from './traffic/net.ts';
import { type Air, Dining } from './people/dining.ts';
import { BUILDERS, dressed, type Name, People } from './people/people.ts';
import * as textures from './models/textures.ts';
import { dress, marks } from './people/variety.ts';
import { type Agent, type Body, Crowd, nearestOn, Neighbours, seen, seeded, Service, standsFor } from './traffic/traffic.ts';
import { marksOf } from './traffic/lanes.ts';
import { Signals } from './traffic/lights.ts';
import { lampLook, lampsOfPost, lampsOfWalk, REACHES, signalPost, walkPost } from './traffic/signalPosts.ts';
import { collide, dent, depth, type Hit, SCAR, type Street, type Wreck, wreck } from './traffic/crash.ts';
import { dentable, OWN, wounds } from './traffic/wounds.ts';
import { type Cabin, cabinOf } from './traffic/cabin.ts';
import { type Blow, noRoom, type Passenger, Riders } from './traffic/riders.ts';
import { Ride, type Spot, Surface } from './traffic/ride.ts';
import { Places, placesOf } from './traffic/trips.ts';
import { CELL, type Cell, cellOrigin, type SiteCard, STOCK, type Stock, type Thing, type Transport } from './types.ts';
import { handOver, PICKED } from './ground/handOver.ts';
import { Birds, type Threat } from './ground/birds.ts';
import { blocked, type Obstacles, obstacles } from './ground/walk.ts';
import { busLines, kerbside, type Walker, Walkers } from './people/walkers.ts';

/** What the lorries are, as often as one meets them. */
const LORRIES = ['isuzu', 'kamaz', 'isuzu', 'tipper', 'zil', 'isuzu', 'tipper', 'tanker'] as const;
/** In the order of the lists of their stations. */
const SERVICES = ['ambulance', 'police', 'engine'] as const;
type Vehicle = 'bus' | (typeof LORRIES)[number];
/** Where their lamps are, see lamps.ts. */
const LAMPS: Record<Vehicle | (typeof SERVICES)[number], Lamps> = {
  bus: { front: [0.68, 0.58, 0.68, 0.765, 0.99, 0.765, 0.99, 0.58], tail: [1.07, 0.56, 1.07, 1.1, 1.19, 1.1, 1.19, 0.56], blink: [0.85, 0.58, 0.85, 0.655, 0.99, 0.655, 0.99, 0.58], old: true },
  isuzu: { front: [0.55, 0.81, 0.51, 1.01, 0.9, 1.01, 0.9, 0.81], tail: [0.67, 0.61, 0.67, 0.69, 1.02, 0.69, 1.02, 0.61], blink: [0.915, 0.81, 0.915, 1.01, 1.09, 1.01, 1.09, 0.81], old: true },
  kamaz: { front: [0.795, 1.225, 0.11], tail: [0.92, 1.06, 0.92, 1.115, 1.22, 1.115, 1.22, 1.06], blink: [0.94, 0.817, 0.05], old: true },
  tipper: { front: [0.75, 1.04, 0.1], tail: [0.72, 1, 0.72, 1.07, 1, 1.07, 1, 1], blink: [0.82, 0.775, 0.05], old: true },
  tanker: { front: [0.795, 1.225, 0.11], tail: [0.93, 1.06, 0.93, 1.135, 1.24, 1.135, 1.24, 1.06], blink: [0.94, 0.817, 0.05], old: true },
  zil: { front: [0.782, 1.28, 0.115], tail: [0.685, 0.79, 0.685, 0.88, 1, 0.88, 1, 0.79], blink: [0.793, 1.087, 0.043], old: true },
  ambulance: { front: [0.64, 0.91, 0.74, 1.12, 0.97, 1.21, 0.95, 0.94], tail: [0.87, 0.87, 0.87, 1.42, 1.02, 1.43, 1.04, 0.87], beacons: [0.45, 0.36, 0.13, 0.33] },
  police: { front: [0.29, 0.6, 0.35, 0.715, 0.72, 0.715, 0.745, 0.6], tail: [0.395, 0.66, 0.52, 0.885, 0.775, 0.88, 0.81, 0.66], old: true, beacons: [-0.25, 0.28, 0.12, 0.26] },
  engine: { front: [0.904, 1.337, 0.09], tail: [0.74, 1.13, 0.74, 1.205, 0.89, 1.205, 0.89, 1.13], blink: [1.1, 1.295, 0.035], old: true, beacons: [1.56, 0.67, 0.075, 0.075] },
};
/** How far before a stop a bus begins to brake, metres. */
const SLOWS = 14;
/** Seconds between the trains of a line. */
/** Top of the rails. */
const RAILHEAD = 0.24;

const matrix = new THREE.Matrix4();
const position = new THREE.Vector3();
const euler = new THREE.Euler(0, 0, 0, 'YZX');
const turn = new THREE.Quaternion();
const one = new THREE.Vector3(1, 1, 1);
const stretch = new THREE.Vector3();
/** Metres from the middle of the car, up, and to each side. */
interface Hearts { front: [number, number, number]; tail: [number, number, number] }
/** Headlights of the simple car: metres ahead of its middle, and to each side. */
const [FRONT, ASIDE] = [2.24, 0.72];
const SIMPLE: Hearts = { front: [FRONT, 0.6, ASIDE], tail: [FRONT, 0.6, ASIDE] };
const SIMPLE_BUS: Hearts = { front: [6.03, 0.95, 0.8], tail: [6.03, 0.95, 0.8] };
/** What the simple car is multiplied by to be as big as the real one. */
const sizeOf = ({ size: [length, height, width] }: Car) => stretch.set(length / 4.48, height / 1.48, width / 1.78);

function lampsFor(name: ModelName) {
  const car = city.cars?.find(c => c.model === name || c.far === name);
  if (car?.own) return models.OWN[car.own];
  const [front, tail, blink] = car?.lamps ?? [];
  // A third brake light came into fashion here together with the cars of the late nineties.
  return front && tail && { front, tail, blink, old: (car!.since ?? 0) < 1998 };
}

/** How long a beat of the indicators is, milliseconds: ninety a minute, for half of it they are on. */
export const BEAT = 680;
/** A parked car by the place where it stood first. */
export const standsAt = ({ x, z }: { x: number; z: number }) => (Math.round(x * 10) + 1e6) * 1e6 + Math.round(z * 10);

/** How something stands that is turned and tilted as the road is. */
const stands = (x: number, y: number, z: number, heading: number, pitch: number, roll = 0) => new THREE.Matrix4().compose(position.set(x, y, z), turn.setFromEuler(euler.set(roll, -heading, pitch)), one);

/** Vehicles drawn with a downloaded model. */
class Closeup extends Many {
  /** The hearts of its headlights and of its tail lamps, see lampsOf. */
  hearts: Hearts | null = null;
  /** Of its front wheels, metres. */
  private rim = 0.3;
  /** Fetched when the first of its kind comes near, and not before: until then, and while it is on its way, the simple one is drawn. */
  private fetch: (() => void) | null;
  /** For those who sit in it; null for what nobody sees into. */
  cabin: Cabin | null = null;
  constructor(name: ModelName, capacity: number, tint: string | null = null, lamps?: Parameters<typeof lampsOf>[1], size?: Car['size']) {
    super([], capacity);
    this.count = 0;
    this.castShadow = this.receiveShadow = true;
    this.fetch = () => loadModel(name).then(
      parts => {
        // What sets each copy apart: only for the cars made for this city, see variety.ts.
        if (parts.some(p => p.material.name === 'Plate')) this.extras.carMarks = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1);
        const axles = AXLES[name];
        if (axles) {
          this.rim = axles[0][2];
          wheeled(parts.map(p => p.geometry), axles);
          this.extras.roll = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 2), 2);
        }
        this.cabin = cabinOf(name, size, parts, tint);
        if (parts.some(p => p.geometry.getAttribute('leaf'))) this.extras.coach = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 2), 2);
        const own: Part[] = parts.map(part => {
          const dressed = this.extras.carMarks ? dress(part) : part;
          return { ...dentable(axles ? spinning(dressed, axles) : dressed, !!axles), plain: part.material.name !== tint };
        });
        this.extras.hurt = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1);
        if (lamps) {
          const geometry = lampsOf(parts, lamps);
          this.hearts = geometry.userData as Hearts;
          this.extras.shines = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1);
          own.push({ geometry, material: LAMPLIGHT, plain: true, shines: true });
        }
        this.parts = own;
      },
      error => console.error(`${name}: the simple model stays`, error),
    );
  }
  wake() {
    this.fetch?.();
    this.fetch = null;
  }
  /** Length, height and width; null until it has loaded. */
  get size() {
    this.wake();
    const box = new THREE.Box3();
    for (const { geometry } of this.parts) box.union(geometry.boundingBox!);
    return this.parts.length ? box.getSize(new THREE.Vector3()) : null;
  }
  begin() {
    this.count = 0;
  }
  /** False when it has not loaded or all copies are in use: draw the simple one. `shines`: which of its lamps are on. `gone`: how far it has driven, metres, and `steer`: how its front wheels stand, radians to the right. */
  put(x: number, y: number, z: number, heading: number, pitch: number, shines = 0, colour?: THREE.Color, number = 0, gone = number * 0.37, steer = 0, hurt = 0, roll = 0) {
    if (!this.parts.length) this.wake();
    if (!this.parts.length || this.count >= this.instanceMatrix.count) return false;
    if (!this.sees(x, y, z)) return true;
    this.setMatrixAt(this.count, matrix.compose(position.set(x, y, z), turn.setFromEuler(euler.set(roll, -heading, pitch)), one));
    if (colour) this.setColorAt(this.count, colour);
    if (this.extras.carMarks) this.extras.carMarks.array[this.count] = marks(number);
    if (this.extras.shines) this.extras.shines.array[this.count] = shines;
    if (this.extras.hurt) this.extras.hurt.array[this.count] = hurt;
    if (this.extras.roll) this.extras.roll.array.set([(gone / this.rim) % (Math.PI * 2), steer], this.count * 2);
    this.count++;
    return true;
  }
  end() {
    this.spread();
  }
}

/** Birds of one kind from a downloaded model; with a clock they beat their wings. */
class Flock extends Many {
  /** How many there are, those out of sight too: each beats its wings in its own time. */
  private birds = 0;
  constructor({ model, colour, size }: { model: ModelName; colour: string | null; size: number }, capacity: number, time?: { value: number }) {
    super([], capacity);
    this.extras.bird = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1);
    loadModel(model).then(
      parts => {
        // One scale for the whole bird: eyes are a part of their own.
        const box = new THREE.Box3();
        for (const { geometry } of parts) {
          geometry.computeBoundingBox();
          box.union(geometry.boundingBox!);
        }
        const k = size / (box.max.x - box.min.x);
        for (const { geometry, material } of parts) {
          geometry.scale(k, k, k);
          const look = material as THREE.MeshStandardMaterial;
          Object.assign(look, { side: THREE.DoubleSide, metalness: 0, roughness: 0.9 });
          if (colour) {
            if (model === 'gliding') look.map = null;
            look.color.set(colour);
          }
          if (time) look.onBeforeCompile = shader => {
            shader.uniforms.time = time;
            shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float bird;\nuniform float time;').replace(
              '#include <begin_vertex>',
              `#include <begin_vertex>
              // Small birds beat faster; now and then every bird glides.
              float beat = time * ${(2.4 / size).toFixed(1)} + bird * 2.1;
              float effort = smoothstep(-0.4, 0.3, sin(time * 0.7 + bird));
              transformed.y += abs(transformed.z) * sin(beat) * 0.95 * effort;`,
            );
          };
        }
        // Wings bend, and a lighter copy may have no points where they do.
        this.parts = parts.map(part => ({ ...part, whole: !!time }));
      },
      error => console.error(`${model}: no such birds today`, error),
    );
  }
  begin() {
    this.count = this.birds = 0;
  }
  put(x: number, y: number, z: number, heading: number, pitch: number) {
    const bird = this.birds++;
    if (bird >= this.instanceMatrix.count || !this.sees(x, y, z)) return;
    this.extras.bird.array[this.count] = bird;
    this.setMatrixAt(this.count++, matrix.compose(position.set(x, y, z), turn.setFromEuler(euler.set(0, -heading, pitch)), one));
  }
}

/** Many copies of one model that move every frame. */
class Fleet {
  mesh: Many;
  palette: THREE.Color[];
  constructor(geometry: THREE.BufferGeometry, material: THREE.Material, count: number, palette: string[]) {
    this.palette = palette.map(c => new THREE.Color(c));
    this.mesh = new Many([{ geometry, material }], count);
    this.mesh.count = 0;
  }
  begin() {
    this.mesh.count = 0;
  }
  /** `who` picks the colour: it belongs to the vehicle, not to its place in the list. */
  put(who: number | THREE.Color, x: number, y: number, z: number, heading: number, pitch = 0, size = one) {
    const i = this.mesh.count;
    if (i >= this.mesh.instanceMatrix.count || !this.mesh.sees(x, y, z)) return;
    matrix.compose(position.set(x, y, z), turn.setFromEuler(euler.set(0, -heading, pitch)), size);
    this.mesh.setMatrixAt(i, matrix);
    this.mesh.setColorAt(i, typeof who === 'number' ? this.palette[(who * 7) % this.palette.length] : who);
    this.mesh.count++;
  }
  end() {
    this.mesh.spread();
  }
}

/** Copies of one model standing about the city, seen from no further than `far` metres. */
const scatter = (geometry: THREE.BufferGeometry, material: THREE.Material, count: number, place: (i: number) => THREE.Matrix4, far = 2500) =>
  standing([{ geometry, material }], Array.from({ length: count }, (_, i) => place(i).clone()), far);
const fixed = (geometry: THREE.BufferGeometry, material: THREE.Material, places: [number, number, number][], y = 0, far?: number) =>
  scatter(geometry, material, places.length, i => {
    const [x, z, degrees] = places[i];
    return matrix.makeRotationY((-degrees * Math.PI) / 180).setPosition(x, y, z);
  }, far);
const triples = (list: number[]) => Array.from({ length: list.length / 3 }, (_, i) => list.slice(i * 3, i * 3 + 3) as [number, number, number]);

/** Shrunk to nothing, deep below. */
const NOWHERE = new THREE.Matrix4().makeScale(0, 0, 0).setPosition(0, -500, 0);
const paints = new Map<string, THREE.Color>();
function paint(css: string) {
  let colour = paints.get(css);
  if (!colour) paints.set(css, (colour = new THREE.Color(css)));
  return colour;
}

/** Does the register say that somebody builds there? Sites it does not know are on the map, so they are taken to be alive. */
/** Who rides in a bus. */
const RIDING = ['clerk', 'student', 'worker', 'pensioner', 'parent', 'schoolchild'] as const;
/** In every eleventh car somebody has turned the music up. */
const plays = ({ taste, rank }: Agent) => rank % 13 !== 6 && !isCourier(rank) && (taste * 613) % 1 < 0.09;
const atWork = ({ s }: Transport['sites'][number], cards: SiteCard[]) => s === undefined || cards[s]?.status === 'building';

function label(text: string, colour: string) {
  const canvas = document.createElement('canvas');
  const c = canvas.getContext('2d')!;
  const font = '600 34px system-ui, sans-serif';
  c.font = font;
  canvas.width = c.measureText(text).width + 36;
  canvas.height = 56;
  c.fillStyle = colour;
  c.roundRect(0, 0, canvas.width, canvas.height, 12);
  c.fill();
  c.font = font;
  c.fillStyle = '#fff';
  c.textBaseline = 'middle';
  c.fillText(text, 18, 30);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, sizeAttenuation: false, fog: false, toneMapped: false }));
  sprite.scale.set((canvas.width / canvas.height) * 0.024, 0.024, 1);
  sprite.center.set(0.5, -0.5);
  sprite.renderOrder = 53;
  return sprite;
}

/** Something in the streets: where it stands, which way it looks, radians from east to south, and how long, high and wide it is, metres. */
export interface Found { name: string; at: { x: number; y: number; z: number }; heading: number; size: { x: number; y: number; z: number } }

export interface View { x: number; z: number; /** Where the viewer is. */ eye: { x: number; y?: number; z: number }; distance: number; hour: number; clock: number; /** The day, 2026-01-31; any when nobody says. */ date?: string; month: number; /** A weekend or a holiday. */ rest: boolean; /** Number of the day. */ day: number; air: Air; wind: number; /** From 0 by day to 1 in the dark. */ night: number }

/** Everything in the city that moves, plus stops and metro. */
export class Actors {
  group = stationary(new THREE.Group());
  metro = new StillGroup();
  cars: Crowd;
  /** Near enough for moving things to cast shadows. */
  close = false;
  people: Walkers;
  /** Tables of cafes and restaurants, and who sits there. */
  dining: Dining;
  private roads = new Network();
  private roadCells = new Map<string, { streets: Path[]; walls: Obstacles; parked: number[] }>();
  private places = new Places();
  private hour = 12;
  private clock = 0;
  /** Places on the roads that are fenced off, x, z by turns. */
  private works: number[] = [];
  private lines: LineTimes[] = [];
  private buses: Service[] = [];
  /** Those that drive the buses, in the order of transport.buses: a board at a stop asks them when. */
  get busServices(): readonly Service[] {
    return this.buses;
  }
  private street = stationary(new THREE.Group());
  private runways: Transport['runways'] = [];
  private solid = models.actorMaterial();
  private folk: People;
  /** Which models may stand for somebody this month. */
  private looks = new Map<readonly Name[], readonly Name[]>();
  /** The topchans of teahouses at arm's length, and a few steps away. */
  private topchans: [Closeup, Closeup];
  /** Shoes of those who sit there, one kind each. */
  private shoes: THREE.InstancedMesh[] = [];
  get guest() {
    return this.table;
  }
  set guest(table: Table | null) {
    this.table = this.people.guest = table;
  }
  private table: Table | null = null;
  /** Those of the street whom somebody else draws, from close by. */
  absent: (id: number) => boolean = () => false;
  private month = 0;
  /** Topchans of the teahouses around the viewer. */
  get tables(): Table[] {
    return this.people.area?.tables ?? [];
  }
  /** Those who sit with the visitor. */
  get company(): Neighbour[] {
    const { table } = this;
    if (!table) return [];
    return this.people.agents.flatMap(w => {
      const like = (w.motion === 'tea' || w.motion === 'teachat') && Math.hypot(w.x - table.x, w.z - table.z) < 1.3 && this.folk.like(w.id);
      return like ? [{ id: w.id, x: w.x, y: w.y, z: w.z, heading: w.heading, ...like }] : [];
    });
  }
  /** Teahouses of the whole city, the nearest first. */
  teahouses(x: number, z: number, most = 5) {
    const near = this.people.atlas.names.filter(([, nx, nz]) => Math.hypot(nx - x, nz - z) < 9000).sort((p, q) => Math.hypot(p[1] - x, p[2] - z) - Math.hypot(q[1] - x, q[2] - z));
    const found: { x: number; z: number }[] = [];
    for (const [name, tx, tz, more] of near) {
      if (found.length === most) break;
      if (placeOf(`${name} ${more ?? ''}`) === 'teahouse' && !found.some(f => Math.hypot(f.x - tx, f.z - tz) < 60)) found.push({ x: tx, z: tz });
    }
    return found;
  }
  private glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  private fleet;
  /** Models of cars, each downloaded when the first such car comes near. */
  private garage = new Map<ModelName, Closeup>();
  private light: boolean;
  /** The buses close to the viewer. */
  private coaches: Body[] = [];
  /** Cars parked around the viewer, and where those stand now that somebody has run into, by the place where they stood first. */
  parked: Parked[] = [];
  shoved = new Map<number, Wreck>();
  private riders = new Riders();
  private stops: [x: number, z: number, degrees: number][] = [];
  private scooters = new Closeup('scooter', 80, 'Box', { front: [0, 0.995, 0.055], tail: [0, 0.67, 0.035], blink: [0.13, 0.62, 0.022], old: true });
  /** What lies in the roads around the viewer, how the cars there ride over it, and what a wheel of the visitor's car has dropped into since somebody asked. */
  surface = new Surface();
  private rides = new Map<number, Ride>();
  bumped: Spot | null = null;
  /** Who is who among the cars of traffic(). */
  private names = new Map<Body, number>();
  /** The walls near a place. */
  walls = (_x: number, _z: number): Obstacles[] => [];
  /** Birds on the wing that may leave a mark, as of the last update. */
  droppers: Dropper[] = [];
  private real: Record<Vehicle | 'metro' | (typeof SERVICES)[number], Closeup>;
  private services: number[][] = [[], [], []];
  /** Lamps of the simple cars and buses, and what they throw. */
  private lights: { lamps: THREE.InstancedMesh; of: Many }[] = [];
  /** Headlights are on. */
  private dark = false;
  private beams = new THREE.MeshBasicMaterial({ fog: false, color: '#ffe9bd', map: textures.spot(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.5 });
  private cones = new THREE.MeshBasicMaterial({ fog: false, color: '#fff0cf', map: textures.fade(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, opacity: 0 });
  /** What the visitor drives. */
  own: Car = carNamed('nexia') ?? carOf(0);
  private ownColour = new THREE.Color('#f7f7f5');
  /** The visitor's car: its speed a frame ago, how it bows, and how far it has driven. */
  private drove = { speed: 0, dip: 0, gone: 0 };
  /** How far every car of the traffic has driven, where it was heading a frame ago, and how its front wheels stand. */
  private rolled = new Float32Array(0);
  private benches = benchShadows([]);
  private signals: Signals | null = null;
  private crossings: [walks: number[], stops: number[]] = [[], []];
  /** Billboards and boards that shine at night. */
  private signs: THREE.MeshStandardMaterial[] = [];
  /** Seconds of the day for the lamps of the traffic lights. */
  private lampClock = { value: 0 };
  private spinners: { mesh: THREE.InstancedMesh; places: number[]; wheel: boolean }[] = [];
  private queues: number[] = [];
  /** Its stations, and which of them is not shown just now. */
  private platforms: { models: Many; places: { x: number; z: number; as: THREE.Matrix4 }[]; gone: number }[] = [];
  /** Somebody who looks out of the metro: where, which way their train goes, and the station that is drawn around them by others. */
  rider: { x: number; z: number; heading: number | null; hall: { x: number; z: number } | null; /** Seconds by which their trains are ahead of the city. */ ahead?: number } | null = null;
  private elevated!: Fleet;
  private railways: Service[] = [];
  /** Level crossings on each of them: metres from its start, and the place. */
  private levels: { s: number; x: number; z: number; heading: number }[][] = [];
  private carriages!: Record<Stock, Fleet>;
  siteGroup = stationary(new THREE.Group());
  private settledSites: Pick<View, 'x' | 'z' | 'distance'> | null = null;
  /** Scanned monuments nobody has come near yet: each is a file of its own, up to a megabyte. */
  private scans: Transport['scans'] = [];
  /** Neighbourhoods with building sites. Those of a whole city are seconds of work and hundreds of megabytes, so each is built when the viewer comes near. */
  private yards: { x: number; z: number; radius: number; make(): THREE.Mesh; mesh?: THREE.Mesh }[] = [];
  /** Something has been built that throws a shadow. */
  grown = false;
  private birds: { kind: models.Species; flying: Flock; standing: Flock | null }[] = [];
  /** Those on the ground around the viewer, and how many have taken wing close by since somebody listened. */
  private grounded: Birds;
  private luck: () => number = Math.random;
  wings = 0;
  private time = { value: 0 };

  constructor(light: boolean) {
    this.light = light;
    // A cone of light has no edge: it melts where one looks along its side, and right before the eyes.
    this.cones.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSide, vEye;').replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vSide = normal;
        #ifdef USE_INSTANCING
        vSide = mat3(instanceMatrix) * vSide;
        #endif
        vSide = normalMatrix * vSide;
        vEye = -mvPosition.xyz;`,
      );
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSide, vEye;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a *= pow(abs(dot(normalize(vSide), normalize(vEye))), 1.5) * smoothstep(5.0, 18.0, length(vEye));');
    };
    this.grounded = new Birds(light ? 3 : 7);
    this.cars = this.crowd();
    this.people = this.walkers();
    this.folk = new People([], 120);
    this.dining = new Dining(light);
    this.topchans = [new Closeup('topchan', light ? 2 : 6), new Closeup('topchan-mid', light ? 6 : 24)];
    loadModel('shoes').then(pairs => {
      this.shoes = pairs.map(({ geometry, material }) => Object.assign(new THREE.InstancedMesh(geometry, material, 24), { count: 0, frustumCulled: false, castShadow: true, receiveShadow: true }));
      this.street.add(...this.shoes);
    }, error => console.error('no shoes by the topchans', error));
    const { material } = this.solid;
    this.real = { bus: new Closeup('bus', 60, null, LAMPS.bus), metro: new Closeup('carriage', light ? 16 : 90), ambulance: new Closeup('ambulance', 260, null, LAMPS.ambulance), police: new Closeup('police', 260, null, LAMPS.police, [4.48, 1.39, 1.66]), engine: new Closeup('engine', 160, null, LAMPS.engine), ...(Object.fromEntries([...new Set(LORRIES)].map(k => [k, new Closeup(k, 60, null, LAMPS[k])])) as Record<(typeof LORRIES)[number], Closeup>) };
    this.fleet = {
      cars: new Fleet(models.car(), material, this.cars.agents.length + 1200, ['#ffffff']),
      /** What the headlights of the real models throw on the road and into the air. */
      beams: new Fleet(models.beam(), this.beams, 700, ['#ffffff']),
      cones: new Fleet(models.cones(0, ASIDE, 0), this.cones, 700, ['#ffffff']),
      glare: new Glare(8000),
      /** Dark ground under whatever stands on it, or it would hover. */
      blots: new Fleet(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0.045, 0), new THREE.MeshBasicMaterial({ color: '#000', alphaMap: textures.contact(), transparent: true, opacity: 0.8, depthWrite: false }), 900, ['#ffffff']),
      feet: new Fleet(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0.045, 0), new THREE.MeshBasicMaterial({ color: '#000', alphaMap: textures.spot(), transparent: true, opacity: 0.75, depthWrite: false }), 600, ['#ffffff']),
      buses: new Fleet(models.bus(city.buses ?? PLAIN), material, 1400, ['#ffffff']),
      topchans: new Fleet(models.topchan(), material, 80, ['#ffffff']),
      // Close topchans come with nothing to drink from: at the visitor's table hands take these.
      teapots: new Fleet(teapot(), china(), light ? 2 : 6, ['#ffffff']),
      bowls: new Fleet(bowl(24, true), china(), light ? 8 : 24, ['#ffffff']),
      planes: new Fleet(models.plane(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, side: THREE.DoubleSide }), 4, ['#ffffff']),
      trains: new Fleet(models.train(), new THREE.MeshBasicMaterial({ color: '#ffffff', depthTest: false, fog: false, toneMapped: false }), 1200, ['#ffffff']),
    };
    for (const [of, place] of [[this.fleet.cars.mesh, [FRONT, 0.6, ASIDE]], [this.fleet.buses.mesh, [6.09, 0.68, 0.84]]] as [Many, [number, number, number]][]) {
      for (const [geometry, look] of [[models.headlights(...place), this.glow], [models.beam(), this.beams], [models.cones(...place), this.cones]] as const) {
        const lamps = new THREE.InstancedMesh(geometry, look, of.instanceMatrix.count);
        lamps.instanceMatrix = of.instanceMatrix;
        lamps.frustumCulled = false;
        if (look !== this.glow) lamps.renderOrder = 2;
        this.lights.push({ lamps, of });
      }
    }
    const { cars, buses, planes, trains, beams, cones } = this.fleet;
    beams.mesh.renderOrder = cones.mesh.renderOrder = 2;
    this.street.add(...Object.values(this.real));
    this.carriages = Object.fromEntries(STOCK.map(kind => [kind, new Fleet(models.stock[kind](), material, 260, ['#ffffff'])])) as Record<Stock, Fleet>;
    this.birds = (city.birds ?? []).map(kind => ({ kind, flying: new Flock(kind.flying, 26 + 48, this.time), standing: kind.standing && new Flock(kind.standing, 48) }));
    for (const { flying, standing } of this.birds) this.street.add(flying, ...(standing ? [standing] : []));
    this.elevated = new Fleet(models.train(), material, 160, ['#e9eef0']);
    trains.mesh.renderOrder = 52;
    this.metro.visible = false;
    this.metro.add(trains.mesh);
    this.fleet.blots.mesh.renderOrder = this.fleet.feet.mesh.renderOrder = 1;
    this.street.add(...this.riders.things, this.scooters, cars.mesh, buses.mesh, beams.mesh, cones.mesh, this.fleet.glare, this.fleet.blots.mesh, this.fleet.feet.mesh, this.folk.group, this.dining.group, ...this.topchans, this.fleet.teapots.mesh, this.fleet.bowls.mesh, this.fleet.topchans.mesh, this.elevated.mesh, ...STOCK.map(k => this.carriages[k].mesh), ...this.lights.map(l => l.lamps));
    this.group.add(this.street, planes.mesh, this.metro);
  }

  /** Cars for the streets, and the drivers' wishes; all that is left to chance is asked of `random`. */
  private crowd(random = Math.random) {
    const cars = new Crowd(this.roads, 'car', 1100 * (this.light ? 0.4 : 1), random);
    cars.agents.forEach((a, i) => Object.assign(a, sizeFor(i, cars.urgent(a), this.light)));
    cars.born = a => wounds.mend(a.rank);
    cars.keepFree(...this.crossings);
    cars.full = noRoom;
    cars.aim = (a, at, starts) => this.places.trip(at, this.hour, random, { starts, lorry: isLorry(a.rank) });
    cars.solid = (x, z) => {
      for (const { walls, parked } of this.roadCells.values()) {
        if (Math.abs(walls.x + CELL / 2 - x) > CELL || Math.abs(walls.z + CELL / 2 - z) > CELL) continue;
        if (blocked([walls], x, z)) return true;
        for (let i = 0; i < parked.length; i += 3) {
          const dx = walls.x + parked[i] / 10 - x;
          if (dx < 3 && dx > -3 && Math.hypot(dx, walls.z + parked[i + 1] / 10 - z) < 3) return true;
        }
      }
      return false;
    };
    cars.obstacles = this.works;
    return cars;
  }
  private walkers = () => new Walkers(220 * (this.light ? 0.4 : 1), city.landmarks ?? []);

  /**
   * The streets as at the first moment: nobody is there yet, and those who come are always the same ones.
   * The squares are taken in anew in an order of their own, because on it depends which road or house comes up by lot.
   */
  restart() {
    const { atlas } = this.people;
    const squares = [...atlas.quarters].sort(([a], [b]) => (a < b ? -1 : 1));
    for (const [id] of squares) this.removeRoads(id);
    // Luck of their own: three.js asks Math.random for the name of every object it makes, and how many it makes depends on what has been loaded.
    this.cars = this.crowd(seeded(1));
    this.luck = seeded(2);
    this.grounded = new Birds(this.light ? 3 : 7, seeded(3));
    this.people = this.walkers();
    this.people.learn(atlas);
    this.people.atlas.known = atlas.known;
    for (const [id, { cell }] of squares) this.addRoads(id, id.replace('o', ''), cell as Cell);
    this.folk.forget();
  }

  addRoads(id: string, key: string, cell: Cell) {
    const [ox, oz] = cellOrigin(key);
    // The lanes of the old town and of yards come only with the cells near the viewer.
    const streets = cell.roads.filter(r => r.c < 2).map(r => makePath(r.p, [ox, oz], r.w / 10, !!r.o, !!r.s, r.y));
    streets.forEach(p => this.roads.add(p));
    this.roadCells.set(id, { streets, walls: obstacles(ox, oz, cell.buildings), parked: cell.parked });
    this.places.set(id, placesOf(cell, [ox, oz]));
    this.cars.paint(id, marksOf(cell.arrows ?? [], [ox, oz]));
    if (streets.length) this.cars.refresh();
    this.people.set(id, { ox, oz, cell });
  }
  removeRoads(id: string) {
    const streets = this.roadCells.get(id)?.streets ?? [];
    streets.forEach(p => this.roads.remove(p));
    this.cars.paint(id);
    if (streets.length) this.cars.refresh();
    this.roadCells.delete(id);
    this.places.set(id, null);
    this.people.set(id);
  }

  /** Walls and garages of a square that are not in its data: nobody parks in them. Nothing when the square is left behind. */
  fence(key: string, solids: Obstacles[] = []) {
    for (const i of [0, 1, 2]) this.roadCells.delete(`${key} ${i}`);
    solids.forEach((walls, i) => this.roadCells.set(`${key} ${i}`, { streets: [], walls, parked: [] }));
  }

  /** All that stands still. */
  private still: Many[] = [];
  private stand(...things: Many[]) {
    this.still.push(...things);
    this.street.add(...things);
  }

  /** Who moves close to a place: what can be heard there. */
  around(x: number, z: number) {
    const cars = this.cars.agents.filter((a, i) => a.path && i < this.cars.active && Math.hypot(a.x - x, a.z - z) < 80);
    const table = beside(this.tables, x, z, 60);
    return {
      cars: cars.length, carSpeed: cars.reduce((sum, a) => sum + a.speed, 0) / (cars.length || 1),
      people: this.people.agents.filter(w => Math.hypot(w.x - x, w.z - z) < 40).length,
      teahouse: table && Math.hypot(table.x - x, table.z - z),
      music: cars.reduce<number | null>((near, a) => (plays(a) ? Math.min(near ?? Infinity, Math.hypot(a.x - x, a.z - z)) : near), null),
    };
  }

  setTransport(t: Transport, cards: SiteCard[]) {
    this.runways = t.runways;
    const { material } = this.solid;
    this.stops = triples(t.busStops);
    this.stand(fixed(models.busStop(), material, this.stops));
    const doors = triples(t.entrances).map(place => ({ place, kind: entranceKind(t.metro, place[0], place[1]) }));
    const below = doors.filter(d => PITS.has(d.kind)).map(d => d.place);
    const mask = fixed(models.metroMask(), new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }), below);
    mask.castShadow = false;
    mask.renderOrder = -1; // after everything painted on the ground, before everything that stands on it
    const pits = fixed(models.metroPit(), models.PIT, below);
    pits.castShadow = false;
    pits.renderOrder = -2;
    this.stand(pits, mask, ...ENTRANCES.map(kind => fixed(entrance[kind](), material, doors.filter(d => d.kind === kind).map(d => d.place))));

    const lines = busLines(t);
    this.buses = lines.map(l => l.service);
    setBoards(t.buses);
    this.people.learn({ transport: t, halts: lines.flatMap(l => l.halts), pits: doors.map(d => PITS.has(d.kind)), sites: t.sites.filter(s => atWork(s, cards)).map(s => s.p) });
    this.furnish(t);
    this.build(t.sites);
    this.queues = t.queues;
    this.cars.obstacles = this.works = t.works;
    // Trains take turns: a passenger one, then a goods one.
    t.rails.forEach((r, i) => this.railways.push(new Service(makePath(r.p, [0, 0], 0, false, false, r.y), [], 15, 0, 540, i * 170)));
    this.levels = this.railways.map(({ path }) => Array.from({ length: t.levels.length / 2 }, (_, i) => t.levels.slice(i * 2, i * 2 + 2)).flatMap(([x, z]) => {
      const near = nearestOn(path, x, z, 1);
      if (near.distance === Infinity) return [];
      const at = along(path, near.s);
      return [{ s: near.s, x, z, heading: Math.atan2(at.dz, at.dx) }];
    }));
    STOCK.forEach((kind, n) => {
      const list: number[] = [];
      for (let i = 0; i < t.stock.length; i += 4) if (t.stock[i + 3] === n) list.push(t.stock[i], t.stock[i + 1], t.stock[i + 2]);
      if (!list.length) return;
      this.stand(fixed(models.stock[kind](), material, triples(list), RAILHEAD));
    });
    this.scans = [...t.scans];
    for (const line of t.metro) {
      if (line.raised) this.raise(line, doors.filter(d => d.kind === 'lift').map(d => d.place));
      // Drawn over the dimmed city: a glow, the line itself, and a white ring at every station.
      const look = (color: string, opacity = 1) => new THREE.MeshBasicMaterial({ color, depthTest: false, fog: false, toneMapped: false, transparent: true, opacity, side: THREE.DoubleSide });
      for (const [width, color, opacity, order] of [[1500, line.colour, 0.1, 50.2], [800, line.colour, 0.18, 50.4], [330, line.colour, 1, 51], [70, '#ffffff', 0.55, 51.2]] as const) {
        const ribbon = new THREE.Mesh(ribbonGeometry([{ p: line.p, w: width }]), look(color, opacity));
        ribbon.renderOrder = order;
        this.metro.add(ribbon);
      }
      for (const [radius, color, order] of [[44, '#ffffff', 51.4], [30, line.colour, 51.6]] as const) {
        const rings = new THREE.InstancedMesh(new THREE.CircleGeometry(radius, 28).rotateX(-Math.PI / 2), look(color), line.stops.length);
        line.stops.forEach(([, x, z], i) => rings.setMatrixAt(i, matrix.makeTranslation(x, 0, z)));
        rings.renderOrder = order;
        rings.frustumCulled = false;
        this.metro.add(rings);
      }
      for (const [name, x, z] of line.stops) {
        const sign = label(name, line.colour);
        sign.position.set(x, 10, z);
        this.metro.add(sign);
      }
    }
    this.lines = linesOf(t.metro).map(line => new LineTimes(line));
  }

  /** Monuments, benches, rides, posters and traffic lights. */
  private furnish(t: Transport) {
    const { material } = this.solid;
    const sized = (geometry: THREE.BufferGeometry, look: THREE.Material, list: number[], far?: number) =>
      this.stand(
        scatter(geometry, look, list.length / 4, i => {
          const [x, z, degrees, size] = list.slice(i * 4, i * 4 + 4);
          return matrix.makeRotationY((-degrees * Math.PI) / 180).scale(new THREE.Vector3(size / 10, size / 10, size / 10)).setPosition(x, 0, z);
        }, far),
      );
    const boards = textures.serviceBoards();
    this.benches = benchShadows(t.things.bench ?? []);
    for (const [kind, list] of Object.entries(t.things) as [Thing, number[]][]) {
      if (/^(wheel|carousel|ride|playground)$/.test(kind)) continue; // parks.ts draws them
      // Benches are drawn in metres, everything else is one unit big.
      // Small things need not be drawn from afar.
      const far = /bench|stele|bust|pumps|playground/.test(kind) ? 500 : undefined;
      sized(models.things[kind](), material, kind === 'bench' ? list.map((v, i) => (i % 4 === 3 ? 10 : v)) : list, far);
      if (kind === 'hospital' || kind === 'police' || kind === 'fire') {
        const look = new THREE.MeshStandardMaterial({ map: boards[kind], emissive: '#fff', emissiveMap: boards[kind], emissiveIntensity: 0.25 });
        this.signs.push(look);
        sized(models.serviceBoard(), look, list);
        this.services[['hospital', 'police', 'fire'].indexOf(kind)] = list;
      }
      if (kind === 'wheel' || kind === 'carousel') {
        const mesh = new THREE.InstancedMesh(models.spinning[kind](), material, list.length / 4);
        mesh.castShadow = true;
        mesh.frustumCulled = false;
        this.street.add(mesh);
        this.spinners.push({ mesh, places: list, wheel: kind === 'wheel' });
      }
      if (kind === 'billboard') {
        const looks = textures.posters().map(map => new THREE.MeshStandardMaterial({ map, roughness: 0.6, emissive: '#fff', emissiveMap: map, emissiveIntensity: 0.12 }));
        this.signs.push(...looks);
        looks.forEach((look, n) => {
          const own: number[] = [];
          for (let i = 0; i * 4 < list.length; i++) if (i % looks.length === n) own.push(...list.slice(i * 4, i * 4 + 4));
          if (own.length) sized(models.poster(), look, own);
        });
      }
    }

    const lit = lampLook(this.lampClock);
    /** Posts with lamps that look to -z of theirs; the arm (+x) reaches left over the road. */
    const posts = (post: THREE.BufferGeometry, lamps: THREE.BufferGeometry, list: { x: number; z: number; degrees: number; green: number }[]) => {
      if (!list.length) return;
      const places = list.map(({ x, z, degrees, green }) => Object.assign(new THREE.Matrix4().makeRotationY(Math.PI / 2 - (degrees * Math.PI) / 180).setPosition(x, 0, z), { green }));
      this.stand(standing([{ geometry: post, material }], places, 1500));
      // standing() has put them in its own order.
      const faces = standing([{ geometry: lamps, material: lit, whole: true }], places, 1500);
      faces.extras.green = new THREE.InstancedBufferAttribute(Float32Array.from(places, p => p.green), 1);
      faces.castShadow = faces.receiveShadow = false;
      this.stand(faces);
    };
    const fives = Array.from({ length: t.posts.length / 5 }, (_, i) => t.posts.slice(i * 5, i * 5 + 5)).map(([x, z, degrees, green, reach]) => ({ x, z, degrees, green, reach: REACHES.reduce((best, r) => (Math.abs(r - reach / 10) < Math.abs(best - reach / 10) ? r : best)) }));
    for (const reach of REACHES) posts(signalPost(reach), lampsOfPost(reach), fives.filter(p => p.reach === reach));
    posts(walkPost(), lampsOfWalk(), Array.from({ length: t.walkPosts.length / 4 }, (_, i) => t.walkPosts.slice(i * 4, i * 4 + 4)).map(([x, z, degrees, green]) => ({ x, z, degrees: degrees + 180, green })));
    this.signals = new Signals(t.signals, t.walks);
    this.crossings = [t.walks, t.signals];
    this.cars.keepFree(...this.crossings);
  }

  /** Static building sites, with cranes over the larger ones. */
  private build(sites: Transport['sites']) {
    const look = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
    // By neighbourhood, so that only the sites in view are drawn.
    const near = new Map<string, Transport['sites']>();
    for (const s of sites) {
      const k = `${Math.floor(s.p[0] / 12_000)}_${Math.floor(s.p[1] / 12_000)}`;
      near.set(k, [...(near.get(k) ?? []), s]);
    }
    this.settledSites = null;
    this.yards = [...near.values()].map(list => {
      const [xs, zs] = [0, 1].map(k => list.flatMap(({ p }) => p.filter((_, i) => i % 2 === k)));
      const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)].map(v => v / 10);
      const make = () => {
        const { geometry, starts } = siteGeometry(list);
        const mesh = stationary(new THREE.Mesh(handOver(geometry, { look, keep: PICKED, seams: starts }), look));
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.userData = { list, starts };
        return mesh;
      };
      return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, radius: Math.hypot(x1 - x0, z1 - z0) / 2, make };
    });
    this.street.add(this.siteGroup);

    // One crane for two blocks is enough. Both parts use the usual static model selection.
    const masts: THREE.Matrix4[] = [], jibs: THREE.Matrix4[] = [];
    for (const [i, site] of sites.entries()) {
      if (site.floors < 5 || i % 2) continue;
      const x = site.p[0] / 10 + 4, z = site.p[1] / 10 + 4;
      const height = siteFloors(site) * 3.2 + 18;
      masts.push(new THREE.Matrix4().makeScale(1, height, 1).setPosition(x, 0, z));
      jibs.push(new THREE.Matrix4().makeRotationY(i * 1.7).setPosition(x, height, z));
    }
    if (!masts.length) return;
    const { material } = this.solid;
    const mast = standing([{ geometry: models.craneMast(), material }], masts, Infinity);
    const jib = standing([{ geometry: models.craneJib(), material }], jibs, Infinity);
    mast.receiveShadow = jib.receiveShadow = false;
    this.stand(mast, jib);
  }

  /** Builds the sites around the viewer, one neighbourhood a frame and the nearest first, and forgets those left far behind. */
  private dig(view: View) {
    const { x, z, distance } = view;
    this.scans = this.scans.filter(({ model, x: sx, z: sz, angle }) => {
      if (Math.hypot(sx - x, sz - z) - distance > 1200) return true;
      loadModel(model).then(
        parts => { this.stand(standing(parts, [new THREE.Matrix4().makeRotationY((-angle * Math.PI) / 180).setPosition(sx, 0, sz)])); this.grown = true; },
        error => console.error(`${model}: scan not shown`, error),
      );
      return false;
    });
    const last = this.settledSites;
    if (last && last.x === x && last.z === z && last.distance === distance) return;
    let [next, least] = [null as (typeof this.yards)[number] | null, 1500];
    for (const yard of this.yards) {
      const away = Math.hypot(yard.x - view.x, yard.z - view.z) - yard.radius - view.distance;
      if (!yard.mesh) {
        if (away < least) [next, least] = [yard, away];
        continue;
      }
      yard.mesh.visible = away < 1500;
      if (away < 2500) continue;
      yard.mesh.removeFromParent();
      yard.mesh.geometry.dispose();
      yard.mesh = undefined;
    }
    // Keep loading one neighbourhood per frame until this view is complete.
    if (!next) {
      this.settledSites = { x, z, distance };
      return;
    }
    this.settledSites = null;
    this.siteGroup.add((next.mesh = next.make()));
    this.grown = true;
  }

  /** The viaduct of a line, its stations and the trains on it, at their real size. */
  private raise({ raised = [], halls = [] }: Transport['metro'][number], lifts: [number, number, number][]) {
    const roads = raised.map(piece => ({ ...piece, w: 95 }));
    const concrete = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide });
    const body = new THREE.Mesh(bridgeGeometry(roads), concrete);
    body.castShadow = body.receiveShadow = true;
    const top = new THREE.Mesh(deckGeometry(roads), new THREE.MeshStandardMaterial({ color: '#8c8982', roughness: 1, side: THREE.DoubleSide }));
    top.receiveShadow = true;
    const steel = new THREE.MeshStandardMaterial({ color: '#8d8a86', metalness: 0.6, roughness: 0.45, side: THREE.DoubleSide });
    this.street.add(body, top, ...viaductRails(roads).map(rail => new THREE.Mesh(rail, steel)));

    const stations = Array.from({ length: halls.length / 4 }, (_, i) => halls.slice(i * 4, i * 4 + 4) as [x: number, z: number, degrees: number, length: number]);
    const mouths: [number, number, number][] = [];
    for (const { p, y } of raised) {
      for (const back of [false, true]) {
        const path = makePath(back ? reversed(p) : p, [0, 0], 0, false, false, back ? [...y].reverse() : y);
        const at = along(path, 0);
        if (!at.y) mouths.push([at.x, at.z, (Math.atan2(at.dz, at.dx) * 180) / Math.PI]);
      }
    }
    const { material } = this.solid;
    this.stand(fixed(models.mouth(), material, mouths));
    const platforms = scatter(models.station(), material, stations.length, i => {
      const [x, z, degrees, length] = stations[i];
      return matrix.makeRotationY((-degrees * Math.PI) / 180).scale(new THREE.Vector3(length / 80, 1, 1)).setPosition(x, 0, z);
    });
    this.stand(platforms);
    this.platforms.push({ models: platforms, places: stations.map(([x, z], i) => { const as = new THREE.Matrix4(); platforms.getMatrixAt(i, as); return { x, z, as }; }), gone: -1 });
    // The stairs to the viaduct end in a tower; from there one crosses to the platform.
    for (const [x, z, degrees] of lifts) {
      const [c, s] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
      const [tx, tz] = [x + 3 * c - s, z + 3 * s + c];
      for (const [hx, hz, turn, length] of stations) {
        const [dx, dz] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
        const [ahead, aside] = [(tx - hx) * dx + (tz - hz) * dz, (tz - hz) * dx - (tx - hx) * dz];
        const [u, v] = [THREE.MathUtils.clamp(ahead, 5 - length / 2, length / 2 - 5), Math.sign(aside) * 7.8];
        const [ex, ez] = [hx + dx * u - dz * v, hz + dz * u + dx * v];
        const far = Math.hypot(ex - tx, ez - tz);
        if (far > 1 && far < 90) this.stand(fixed(models.gangway(far), material, [[tx, tz, (Math.atan2(ez - tz, ex - tx) * 180) / Math.PI]]));
      }
    }
  }

  /** Whether what moves casts shadows just now. */
  shades(on: boolean) {
    on &&= this.close;
    const { cars, buses } = this.fleet;
    for (const l of [cars.mesh, buses.mesh, ...Object.values(this.real), ...this.garage.values(), this.scooters]) l.cast(on);
    this.folk.castShadow = on;
  }
  /** `murk`: how much dust, rain or snow is in the air for the headlights to show, and `wet`: how wet the roads are, 0 to 1. */
  setNight(night: number, shops: number, murk: number, wet: number) {
    this.cones.opacity = night * 0.16 * murk;
    for (const look of this.signs) look.emissiveIntensity = 0.12 + night * (0.35 + 0.75 * shops);
    saloon.value = night * 0.55;
    this.dark = night > 0.3;
    this.beams.opacity = night * 0.42;
    this.fleet.glare.setNight(night, wet);
  }

  /** Nearest place on a road, facing along its right-hand lane. */
  /** Whatever with wheels is on the roads around the visitor and can be run into. */
  vehicles(): Body[] {
    return this.traffic().cars;
  }
  /** The same, and what happens to those the visitor runs into: a car is pushed away, a bus on its line is not. */
  traffic(): Street {
    this.names.clear();
    const agents = new Map<Body, Agent>(), parked = new Map<Body, Parked>();
    for (const a of this.cars.agents) if (a.path || a.loose) {
      const body = a.rejoins ? { ...a, ...seen(a) } : a;
      agents.set(body, a);
      this.names.set(body, a.rank);
    }
    for (const p of this.parked) {
      const { x, z, heading } = this.shoved.get(standsAt(p)) ?? p, body = { x, z, heading, speed: 0 };
      parked.set(body, p);
      this.names.set(body, standsAt(p));
    }
    return {
      cars: [...agents.keys(), ...this.coaches, ...parked.keys()],
      push: car => {
        const [agent, still] = [agents.get(car), parked.get(car)];
        // Nobody knocks over a courier: one stops as at a wall.
        if (agent) return isCourier(agent.rank) ? null : this.cars.knock(agent);
        if (!still) return null;
        let m = this.shoved.get(standsAt(still));
        if (!m) {
          this.shoved.set(standsAt(still), m = wreck(car));
          this.cars.wrecks.push(m);
        }
        m.stood = 0;
        return m;
      },
    };
  }
  /** What the blows of this frame have left on the cars. */
  crashed(hits: Hit[], mine = OWN) {
    for (const { me, other, car, blow, x, z, nx, nz } of hits) {
      const share = other ? other.mass / (me.mass + other.mass) : 1, name = car ? this.names.get(car) : undefined;
      dent(wounds.open(mine), me, { x, z, nx: -nx, nz: -nz }, depth(blow, share));
      if (other && name !== undefined) dent(wounds.open(name), other, { x, z, nx, nz }, depth(blow, 1 - share));
    }
  }
  /** What its driver has got out to look at: the deepest dent. */
  private blow(a: Agent): Blow | null {
    if (!a.loose) return null;
    const dents = wounds.open(a.rank);
    let deepest = 0;
    for (let i = 0; i < dents.length; i += SCAR) if (dents[i + 3] > dents[deepest + 3]) deepest = i;
    return { stood: a.loose.stood, stands: standsFor(a), ahead: dents[deepest], right: dents[deepest + 2], long: a.loose.long, wide: a.loose.wide };
  }
  /** The bus of the visitor: how far its doors are open, what its boards say, and who sits where. */
  private coach: { open: number; route: number; seats: (Passenger | null)[] } = { open: 0, route: -1, seats: [] };
  /** Doors of buses close by that have begun to open or to shut since somebody listened. */
  doors = 0;
  /** At a stop its doors open, and whoever waits there gets on. */
  private attend(body: Body, view: View, dt: number, halted: Body[]) {
    const { coach } = this;
    if (coach.route < 0) {
      // The route that passes closest by, and some who are on their way already.
      let least = Infinity;
      for (const [number, { path }] of this.buses.entries()) {
        const { distance } = nearestOn(path, body.x, body.z);
        if (distance < least) [coach.route, least] = [number, distance];
      }
      coach.route = Math.max(0, coach.route);
      coach.seats = SEATS.map((_, i) => (this.luck() < 0.4 ? { id: 9_000_000 + i, names: this.look(LOOKS[RIDING[Math.floor(this.luck() * RIDING.length)]]) } : null));
    }
    const stands = Math.abs(body.speed) < 0.25 && this.stops.some(([x, z]) => Math.hypot(x - body.x, z - body.z) < 13), was = coach.open;
    coach.open = Math.min(1, Math.max(0, was + (stands ? dt : -dt) / 1.3));
    if (dt && ((stands && was === 0) || (!stands && was === 1))) this.doors++;
    if (coach.open < 0.9) return;
    halted.push({
      x: body.x, z: body.z, heading: body.heading, speed: 0,
      took: ({ id, look }) => {
        const empty = coach.seats.flatMap((who, i) => (who ? [] : i));
        if (empty.length) coach.seats[empty[Math.floor(this.luck() * empty.length)]] = { id, names: this.look(look as readonly Name[]) };
      },
      gives: () => {
        const taken = coach.seats.flatMap((who, i) => (who ? i : []));
        if (!taken.length) return false;
        coach.seats[taken[Math.floor(this.luck() * taken.length)]] = null;
        return true;
      },
    });
  }
  /** What goes on in a car close by: a blow, somebody who has got in, a word through the window. */
  private inside = (a: Agent) => ({ blow: this.blow(a), fare: a.fare && { id: a.fare.id, names: this.look(a.fare.look as readonly Name[]) }, talks: !!a.halt?.stood });
  /** Those who wait behind a car that was hit sound the horn: how many have done so since somebody listened. */
  horns = 0;
  /** For how many seconds the visitor has held up those behind. */
  private keeps = 0;
  private impatient(dt: number, view: View, visitor: { body: Body; driving: boolean } | null) {
    // The visitor stands though it is green, or in the middle of a street; a bus that lets people on may.
    const me = visitor?.driving && Math.abs(visitor.body.speed) < 0.3 && !this.coach.open ? visitor.body : null;
    this.keeps = me && this.signals?.ahead(me, view.clock) === Infinity ? this.keeps + dt : 0;
    if (this.keeps > 2.5 && this.luck() < dt * 0.35) this.cars.urge(me!);
    for (const a of this.cars.honks.splice(0)) if (Math.hypot(a.x - view.x, a.z - view.z) < 80) this.horns++;
    const stand = this.cars.agents.filter(a => a.loose && a.loose.stood > 1 && Math.hypot(a.x - view.x, a.z - view.z) < 70);
    for (const w of stand) for (const a of this.cars.agents) if (a.path && a.waited > 1.5 && Math.hypot(a.x - w.x, a.z - w.z) < 16 && this.luck() < dt * 0.22) this.horns++;
  }
  /** What was pushed and still moves pushes on what it meets, and stops at walls. */
  private jostle(dt: number) {
    const moves = (m?: Wreck | null) => !!m && Math.abs(m.vx) + Math.abs(m.vz) > 0.2;
    if (!this.cars.wrecks.some(moves) && !this.cars.agents.some(a => moves(a.loose))) return;
    const street = this.traffic(), names = new Map(this.names);
    for (const [car, name] of names) {
      const m = this.cars.agents[name]?.loose ?? this.shoved.get(name);
      if (m && moves(m)) this.crashed(collide(m, street, this.walls(m.x, m.z), dt, car.y, car), name);
    }
  }
  /** The parked cars as they stand now. */
  get standing(): Parked[] {
    return this.shoved.size ? this.parked.map(p => { const m = this.shoved.get(standsAt(p)); return m ? { number: p.number, x: m.x, z: m.z, heading: m.heading } : p; }) : this.parked;
  }
  /** How wide the road under a place is; undefined beside all roads. Asked every frame, so it looks again only after some metres. */
  private roadUnder(x: number, z: number) {
    const { under } = this;
    if (Math.hypot(x - under.x, z - under.z) > 4) Object.assign(under, { x, z, width: [...this.roads.paths].find(p => nearestOn(p, x, z, p.width / 2 + 0.5).distance < p.width / 2 + 0.5)?.width });
    return under.width;
  }
  private under: { x: number; z: number; width?: number } = { x: Infinity, z: Infinity };
  nearestRoad(x: number, z: number): Body | null {
    let best: { path: Path; s: number; distance: number } | null = null;
    for (const path of this.roads.paths) {
      const near = nearestOn(path, x, z);
      if (!best || near.distance < best.distance) best = { path, ...near };
    }
    if (!best) return null;
    const { path, s } = best, side = path.oneway ? 0 : path.width / 4, others = this.vehicles();
    const places = [0, 9, -9, 18, -18, 27, -27, 36, -36].filter(off => !off || (s + off > 2 && s + off < path.length - 2)).map(off => {
      const at = along(path, s + off);
      return { x: at.x - at.dz * side, z: at.z + at.dx * side, heading: Math.atan2(at.dz, at.dx), speed: 0, y: at.y };
    });
    const free = places.find(p => !others.some(o => Math.hypot(o.x - p.x, o.z - p.z) < 6.5 + (o.long ?? 0)));
    // In a solid jam whoever stands there makes way.
    if (!free) this.cars.clear(places[0], 8);
    return free ?? places[0];
  }

  /** Somewhere on a road between `min` and `max` metres from here. */
  randomRoad(x: number, z: number, min: number, max: number) {
    const near: { path: Path; s: number }[] = [];
    for (const path of this.roads.paths) {
      const s = path.length / 2;
      const at = along(path, s);
      const d = Math.hypot(at.x - x, at.z - z);
      if (d > min && d < max && at.y < 0.5 && path.width > 6) near.push({ path, s });
    }
    const chosen = near[Math.floor(Math.random() * near.length)];
    if (!chosen) return null;
    // At the kerb, where a taxi can stop.
    const at = along(chosen.path, chosen.s);
    const side = chosen.path.width / 2 - 1.5;
    return { x: at.x - at.dz * side, z: at.z + at.dx * side };
  }

  /** The next car of the visitor. */
  setOwn(model: ModelName, css: string) {
    this.own = carNamed(model) ?? this.own;
    this.coach = { open: 0, route: -1, seats: [] };
    this.ownColour.set(css);
    wounds.mend(OWN);
  }

  /** The dark where something meets the ground: without it cars and people seem to float, in the shade and at night most of all. */
  private blot(view: View, x: number, y: number, z: number, heading: number, length: number, width: number, under = this.fleet.blots) {
    if (view.distance < CONTACT_VIEW && Math.hypot(x - view.x, z - view.z) < CONTACT_RADIUS) under.put(0, x, y, z, heading, 0, stretch.set(length, 1, width));
  }

  /** How a car rocks on the road, close by only: nobody sees it from further away. */
  private sway(car: number, dt: number, view: View, x: number, z: number, heading: number, speed: number, width: number | undefined) {
    let ride = this.rides.get(car);
    if (Math.hypot(x - view.eye.x, z - view.eye.z) > 110) {
      if (ride) this.rides.delete(car);
      return null;
    }
    if (!ride) this.rides.set(car, (ride = new Ride()));
    // Avenues are laid anew every few years, small streets are not.
    const hit = dt ? ride.step(dt, this.surface, x, z, heading, speed, !width ? 3.4 : width > 11 ? 1.5 : width > 6.4 ? 2.2 : 3) : null;
    if (hit && car === OWN && (!this.bumped || hit.deep > this.bumped.deep)) this.bumped = hit;
    return ride;
  }

  /** Draws the car with this number: the real model close by, a simple one of the same size and colour further away. `shines`: which of its lamps are on. */
  private car(view: View, number: number, x: number, y: number, z: number, heading: number, pitch = 0, shines = this.dark ? SHINE.lit : 0, gone?: number, steer = 0, hurt = 0, roll = 0) {
    const car = carOf(number, this.light);
    const colour = paint(colourOf(car, number));
    const lens = closer();
    const far = (this.light ? 60 : 170) * lens;
    const away = Math.hypot(x - view.x, z - view.z);
    const model = this.model(car.far && away + view.distance > 110 * lens ? car.far : car.model);
    if (view.distance < 420 * lens && away < far && model.put(x, y, z, heading, pitch, shines, colour, number, gone, steer, hurt, roll)) {
      this.beam(model, x, y, z, heading, pitch, shines);
      return model;
    }
    this.fleet.cars.put(colour, x, y, z, heading, pitch, sizeOf(car));
    this.glare(SIMPLE, x, y, z, heading, pitch, shines);
    return null;
  }
  /** What the headlights of a real model throw ahead of it. */
  private beam({ hearts }: Closeup, x: number, y: number, z: number, heading: number, pitch: number, shines: number) {
    if (!hearts || !(shines & SHINE.lit)) return;
    this.glare(hearts, x, y, z, heading, pitch, shines);
    const [ahead, up, aside] = hearts.front;
    const [dx, dz, climb] = [Math.cos(heading), Math.sin(heading), Math.tan(pitch)];
    const off = ahead - FRONT;
    this.fleet.beams.put(0, x + dx * off, y + climb * off, z + dz * off, heading, pitch);
    this.fleet.cones.put(0, x + dx * ahead, y + up + climb * ahead, z + dz * ahead, heading, pitch, stretch.set(1, 1, aside / ASIDE));
  }

  /** The light around its lamps at night. */
  private glare({ front, tail }: Hearts, x: number, y: number, z: number, heading: number, pitch: number, shines: number) {
    if (!(shines & SHINE.lit)) return;
    const dx = Math.cos(heading), dz = Math.sin(heading), climb = Math.tan(pitch), { glare } = this.fleet;
    for (let side = 1; side > -2; side -= 2) {
      const blinks = shines & (side > 0 ? SHINE.right : SHINE.left);
      for (let end = 1; end > -2; end -= 2) {
        const place = end > 0 ? front : tail, up = place[1], ahead = place[0] * end, out = place[2] * side;
        const px = x + dx * ahead - dz * out, py = y + up + climb * ahead, pz = z + dz * ahead + dx * out;
        glare.put(px, py, pz, up, dx * end, dz * end, end > 0 ? GLARE.head : shines & SHINE.brake ? GLARE.brake : GLARE.tail);
        if (blinks) glare.put(px, py, pz, up, dx * end, dz * end, GLARE.blink);
      }
    }
  }

  private model(name: ModelName) {
    let found = this.garage.get(name);
    if (!found) {
      this.garage.set(name, (found = new Closeup(name, this.light ? 12 : name.endsWith('-far') ? 200 : 60, 'Body', lampsFor(name), carNamed(name)?.size)));
      this.street.add(found);
    }
    return found;
  }

  /** Cars waiting for fuel: every 50 seconds the first one leaves and the rest move up. */
  private queue(view: View) {
    for (let i = 0; i < this.queues.length; i += 4) {
      const x = this.queues[i], z = this.queues[i + 1], degrees = this.queues[i + 2], places = this.queues[i + 3];
      if (Math.hypot(x - view.x, z - view.z) > 1500) continue;
      const a = (degrees * Math.PI) / 180;
      const turnover = (view.clock + i * 13) / 50;
      const round = Math.floor(turnover);
      const shift = Math.max(0, 1 - (turnover - round) * 8); // the move itself takes a few seconds
      for (let n = 0; n < places; n++) {
        const back = 3 + (n + shift) * 6.2;
        const [number, cx, cz] = [round + n + i, x - Math.cos(a) * back, z - Math.sin(a) * back], shown = this.car(view, number, cx, 0, cz, a);
        if (shown?.cabin) this.riders.add(100_000 + number, shown.cabin, stands(cx, 0, cz, a, 0), 0, 0);
      }
    }
  }

  /** The birds on the ground: nearest first is the one most often met. */
  private settle(view: View, dt: number, visitor: { body: Body; driving: boolean } | null) {
    const { month } = view, kinds = this.birds.filter(({ kind: { months: [from, to] }, standing }) => standing && (from <= to ? month >= from && month <= to : month >= from || month <= to));
    if (!kinds.length || view.night >= 0.5 || view.distance >= 200) return;
    const me = visitor?.body, free = (x: number, z: number) => {
      if (blocked(this.walls(x, z), x, z)) return false;
      // Beside the roads, or a step inside their edge.
      for (const p of this.roads.paths) if (nearestOn(p, x, z, p.width / 2 - 0.9).distance < Infinity) return false;
      return true;
    };
    const near = <T extends Body>(list: Iterable<T>) => [...list].filter(b => Math.abs(b.x - view.x) < 100 && Math.abs(b.z - view.z) < 100);
    const threats: Threat[] = [...near(this.cars.agents.filter(a => a.path || a.loose)), ...near(this.coaches)].map(({ x, z, heading, speed }) => ({ x, z, heading, speed, car: true }));
    threats.push(...near(this.people.agents).map(({ x, z, heading, speed }) => ({ x, z, heading, speed, car: false })));
    if (me) threats.push({ x: me.x, z: me.z, heading: me.heading, speed: me.speed, car: visitor!.driving });
    const rose = dt ? this.grounded.update(Math.min(dt, 0.1), { x: view.x, z: view.z, ...(visitor?.driving && { vx: Math.cos(me!.heading) * me!.speed, vz: Math.sin(me!.heading) * me!.speed }) }, free, threats) : 0;
    if (rose) this.wings += rose;
    for (const { flock, x, y, z, heading, pitch, flies } of this.grounded.all) {
      if (x === Infinity) continue;
      const { flying, standing } = kinds[[0, 1, 0, 2, 0, 1, 3][flock % 7] % kinds.length];
      if (flies) flying.put(x, y + 0.05, z, heading, pitch);
      else standing!.put(x, 0.02, z, heading, pitch);
    }
  }
  private spin(now: number, view: View, dt: number, visitor: { body: Body; driving: boolean } | null) {
    this.droppers = [];
    this.birds.forEach(({ kind, flying, standing }, n) => {
      flying.begin();
      standing?.begin();
      const [from, to] = kind.months;
      const here = from <= to ? view.month >= from && view.month <= to : view.month >= from || view.month <= to;
      // After sunset they are all on their roosts.
      if (here && view.night < 0.5 && view.distance < 900) {
        // Each flock circles a place of its own; swifts and swallows race, rooks row slowly.
        const swift = kind.standing || kind.name === 'домовый воробей' ? 1 : 2.4;
        for (let i = 0; i < 24; i++) {
          const flock = i % 3;
          const t = ((now * swift) / (11_000 + flock * 2100)) * (1 - kind.flying.size * 0.5) + n * 2.3 + flock * 2.1 + (i % 8) * 0.045;
          const radius = 26 + flock * 34 + n * 9 + (i % 8) * 1.3;
          const [x, z] = [view.x + Math.cos(t) * radius, view.z + Math.sin(t * 1.3) * radius];
          const y = kind.height * (0.7 + flock * 0.3) + Math.sin(t * 3 + i) * kind.height * 0.12;
          const heading = Math.atan2(Math.cos(t * 1.3) * 1.3, -Math.sin(t));
          flying.put(x, y, z, heading, 0);
          if (kind.drops) this.droppers.push({ x, y, z, heading, size: kind.drops });
        }
      }
    });
    this.settle(view, dt, visitor);
    for (const { flying, standing } of this.birds) {
      flying.spread();
      standing?.spread();
    }
    for (const { mesh, places, wheel } of this.spinners) {
      for (let i = 0; i * 4 < places.length; i++) {
        const [x, z, degrees, size] = places.slice(i * 4, i * 4 + 4);
        const angle = (-degrees * Math.PI) / 180;
        matrix.makeRotationFromEuler(wheel ? new THREE.Euler(0, angle, now / 14_000, 'YXZ') : new THREE.Euler(0, now / 2500, 0)).scale(new THREE.Vector3(size / 10, size / 10, size / 10)).setPosition(x, wheel ? (size / 10) * 0.52 : 0, z);
        mesh.setMatrixAt(i, matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /** Those of the wanted models that are dressed for the month and were loaded for this device. */
  private look(wanted: readonly Name[]) {
    let names = this.looks.get(wanted);
    if (!names) {
      const fit = wanted === BUILDERS ? wanted : wanted.filter(n => this.folk.names.includes(n));
      this.looks.set(wanted, (names = fit.length ? fit : this.folk.names));
    }
    return names;
  }
  /** Topchans of the teahouses around: the model only where one can see the bowls on the table. */
  private furnishTea(view: View) {
    const { topchans, teapots, bowls } = this.fleet;
    const [close, middling] = this.topchans;
    for (const t of [close, middling, topchans, teapots, bowls]) t.begin();
    for (const pair of this.shoes) pair.count = 0;
    for (const table of this.tables) {
      const { x, z, angle } = table;
      const near = Math.hypot(x - view.x, z - view.z);
      if (near > 500) continue;
      if (view.distance < 140 && near < 20 && close.put(x, 0, z, angle, 0)) {
        const ours = x === this.guest?.x && z === this.guest?.z;
        const sitting = this.people.agents.filter(w => (w.motion === 'tea' || w.motion === 'teachat') && Math.hypot(w.x - x, w.z - z) < 1.3).map(w => w.id);
        if (ours) sitting.push(0, 2); // the visitor and the host
        sitting.forEach((id, n) => {
          const pair = this.shoes[id % this.shoes.length];
          if (!pair || pair.count >= pair.instanceMatrix.count) return;
          const [sx, sz, heading] = shoesOf(table, n, sitting.length);
          pair.setMatrixAt(pair.count++, matrix.makeRotationY(-heading).setPosition(sx, 0.01, sz));
          pair.instanceMatrix.needsUpdate = true;
        });
        if (ours) continue;
        const [px, pz] = placed(table, ...POT);
        teapots.put(0, px, CLOTH, pz, angle - 0.9);
        for (const [ahead, aside] of [[0.55, 0.8], [0.55, -0.8], [0, 0.8], [0, -0.8]]) {
          const [bx, bz] = placed(table, ...bowlOf(ahead, aside));
          bowls.put(0, bx, CLOTH + FOOT, bz, angle + ahead + aside);
        }
      } else if (!(view.distance < 140 && near < (this.light ? 40 : 75) && middling.put(x, 0, z, angle, 0))) topchans.put(0, x, 0, z, angle);
    }
    for (const t of [close, middling, topchans, teapots, bowls]) t.end();
  }
  /** Somebody under the pointer, and how far away they are. */
  personAt(ray: THREE.Ray): { walker: Walker; distance: number } | null {
    let best: { walker: Walker; distance: number } | null = null;
    if (!this.folk.group.visible) return null;
    for (const w of this.people.agents) {
      position.set(w.x, w.y + 0.9, w.z);
      const distance = ray.origin.distanceTo(position);
      if (distance > 500) continue; // a dot, not a person
      // A finger is no needle: from afar the target is wider than the person.
      const miss = ray.distanceToPoint(position);
      if (miss < Math.max(0.8, distance * 0.012) && (!best || distance < best.distance)) best = { walker: w, distance };
    }
    return best;
  }
  /** What the card says of somebody; null when they have gone in, or away. */
  tell(w: Walker) {
    if (!this.people.agents.includes(w)) return null;
    const her = /^b?[fg]/.test(this.folk.face(w.id) ?? '');
    return { ...this.people.about(w), role: roleName(w.who, her, w.child) };
  }

  /**
   * All that is about of one kind: 'car' or a model of car with all its trims, 'person', 'bus', 'train', 'topchan'.
   * Of a train it is the first carriage.
   */
  find(what: string): Found[] {
    const { clock, hour, real } = this;
    const found: Found[] = [];
    const add = (name: string, { x, y = 0, z }: { x: number; y?: number; z: number }, heading: number, [length, height, width]: readonly number[]) => found.push({ name, at: { x, y, z }, heading, size: { x: length, y: height, z: width } });
    const measured = (model: Closeup) => model.size?.toArray() ?? [6, 2.5, 2.2];
    switch (what) {
      case 'person':
        for (const w of this.people.agents) add(w.who, w, w.heading, [0.5, w.child ? 1.3 : 1.75, 0.5]);
        break;
      case 'topchan':
        for (const t of this.tables) add(t.name ?? what, t, t.angle, measured(this.topchans[1]));
        break;
      case 'bus':
        if (hour >= 6 && hour < 23) for (const service of this.buses) for (const s of service.positions(clock)) {
          const at = pose(service.path, s, 4);
          add(what, { ...kerbside(at), y: at.y }, kerbside(at).heading, measured(real.bus));
        }
        break;
      case 'train':
        for (const service of this.railways) for (const s of service.positions(clock)) if (s > 9.4) {
          const at = pose(service.path, s - 9.4, 6.6);
          add('engine', { ...at, y: at.y + RAILHEAD }, Math.atan2(at.dz, at.dx), [18.8, 4.6, 3.1]);
        }
        for (const at of this.metroCars(clock, true)) if (!at.car) add('metro', { x: at.x - at.dz * 2.2, y: at.y + 0.06, z: at.z + at.dx * 2.2 }, Math.atan2(at.dz, at.dx), measured(real.metro));
        break;
      default: {
        const wanted = (name: string) => what === 'car' || name === what || name.startsWith(`${what}-`);
        for (const a of this.cars.agents) {
          if (!a.path) continue;
          const big = this.cars.urgent(a) ? SERVICES[a.rank % 3] : isCourier(a.rank) ? 'scooter' : isLorry(a.rank) ? LORRIES[Math.floor(a.rank / 9) % LORRIES.length] : null;
          const car = carOf(a.rank, this.light);
          if (wanted(big ?? car.model)) add(big ?? car.model, a, a.heading, big ? measured(big === 'scooter' ? this.scooters : real[big]) : car.size);
        }
        for (const { walls, parked } of this.roadCells.values()) for (let i = 0; i < parked.length; i += 3) {
          const car = carOf(parked[i] + parked[i + 1], this.light);
          if (wanted(car.model)) add(car.model, { x: walls.x + parked[i] / 10, z: walls.z + parked[i + 1] / 10 }, (parked[i + 2] * Math.PI) / 180, car.size);
        }
      }
    }
    return found;
  }

  /** Returns whether anything visible may have moved. With no time gone by (`dt` 0) all are only shown where they are. */
  update(dt: number, now: number, view: View, visitor: { body: Body; driving: boolean; brakes?: boolean; steer?: number; signal?: number } | null) {
    [this.hour, this.clock] = [view.hour, view.clock];
    this.solid.time.value = 0;
    const { cars, beams, cones, glare, blots, feet, buses, planes, trains } = this.fleet;
    const lit = this.dark ? SHINE.lit : 0;
    const { bus, metro } = this.real;
    const services = SERVICES.map(k => this.real[k]);
    const lorries = LORRIES.map(k => this.real[k]);
    const lens = closer();
    const near = view.distance < 4500;
    this.street.visible = near;
    this.close = false;
    const day = view.hour >= 6.5 && view.hour < 21 ? 1 : view.hour >= 5.5 && view.hour < 24 ? 0.5 : 0.18;

    if (near) {
      const running = view.hour >= 6 && view.hour < 23;
      const neighbours = new Neighbours();
      const ownBus = visitor?.driving && this.own.model === 'bus';
      if (visitor) neighbours.add(ownBus ? { ...visitor.body, long: this.own.size[0] / 2 - 2.3, wide: this.own.size[2] / 2 } : visitor.body);
      // Cars wait while a train comes and passes; the longest one is 340 m.
      this.railways.forEach((service, n) => {
        const trains = service.positions(view.clock);
        for (const level of this.levels[n]) if (trains.some(head => head > level.s - 150 && head < level.s + 350)) neighbours.add({ ...level, speed: 0 });
      });
      this.riders.begin(view.eye, now, lens);
      buses.begin();
      bus.begin();
      this.scooters.begin();
      beams.begin();
      cones.begin();
      glare.begin();
      const halted: Body[] = [];
      this.coaches = [];
      if (running) {
        for (const [number, service] of this.buses.entries()) {
          for (const { s, run, since, left } of service.runs(view.clock)) {
            if (away(along(service.path, s, HERE), view) > 5050) continue;
            const at = pose(service.path, s, 4);
            const { x, z, heading } = kerbside(at);
            if (Math.hypot(x - view.x, z - view.z) > 5000) continue;
            if (Math.hypot(x - view.x, z - view.z) < 550) halted.push({ ...kerbside(along(service.path, s)), speed: 0 });
            if (Math.hypot(x - view.x, z - view.z) < 60) this.coaches.push({ x, z, heading, speed: 0, y: at.y, long: 3.78, wide: 1.28 });
            const pitch = Math.atan(at.climb);
            // It shows that it draws in, and that it wants to go again.
            const next = service.stops.find(stop => stop >= s) ?? Infinity, side = since && left < 3.5 ? SHINE.left : next - s < 32 ? SHINE.right : 0;
            const shines = lit + (next - s < SLOWS ? SHINE.brake : 0) + ((now / BEAT + number * 0.37) % 1 < 0.5 ? side : 0);
            const before = bus.count;
            if (view.distance < 700 * lens && Math.hypot(x - view.x, z - view.z) < 400 * lens && bus.put(x, at.y, z, heading, pitch, shines, undefined, 0, s)) {
              this.beam(bus, x, at.y, z, heading, pitch, shines);
              // Out of sight it is not in the list, and nobody sees who rides in it.
              if (away(at, view) < 40 && ((since > 0.5 && since - dt <= 0.5) || (left > 0 && left < 2.3 && left + dt >= 2.3))) this.doors++;
              if (bus.count > before) {
                bus.extras.coach?.array.set([opened(since, left), number], before * 2);
                this.riders.coach(number * 1009 + (run % 997), stands(x, at.y, z, heading, pitch), since ? 0 : 8, view.hour, saloon.value);
              }
            }
            else {
              buses.put(number, x, at.y, z, heading, pitch);
              this.glare(SIMPLE_BUS, x, at.y, z, heading, pitch, shines);
            }
            // Cars must not drive into its tail: count both halves.
            for (const l of [-3.5, 3]) neighbours.add({ x: x + at.dx * l, z: z + at.dz * l, heading, speed: 0, y: at.y });
          }
        }
      }
      buses.end();
      if (ownBus) this.attend(visitor!.body, view, dt, halted);

      const reach = THREE.MathUtils.clamp(view.distance * 1.6, 500, 2600);
      // Streets nearby are the fullest: from afar nobody counts the cars.
      this.cars.active = this.cars.agents.length * (this.cars.forced ?? this.cars.many * day * Math.min(1, (reach / 2000) ** 0.85));
      // One that was pushed off its way stands there like anything else.
      this.cars.agents.forEach((a, i) => (a.loose ? neighbours.add({ x: a.x, z: a.z, heading: a.heading, speed: 0, y: a.y, long: a.long, wide: a.wide }) : a.path && i < this.cars.active && neighbours.add(a)));
      for (const { x, z, heading } of this.cars.wrecks) neighbours.add({ x, z, heading, speed: 0 });
      if (view.distance < 900) for (const w of this.people.onRoad()) neighbours.add(w);
      if (dt) this.cars.update(dt, view.x, view.z, reach, neighbours, a => this.signals?.ahead(a, view.clock) ?? Infinity);
      if (dt) {
        this.jostle(dt);
        this.impatient(dt, view, visitor);
      }
      cars.begin();
      for (const l of [...services, ...lorries]) l.begin();
      blots.begin();
      feet.begin();
      for (const c of this.garage.values()) c.begin();
      if (visitor?.driving) {
        const { x, y = 0, z, heading, climb = 0, speed } = visitor.body;
        const { drove } = this;
        const brakes = Math.abs(speed) < 0.1 || visitor.brakes;
        // It bows a little when it brakes and sits down when it pulls away.
        if (dt) drove.dip += (THREE.MathUtils.clamp(((speed - drove.speed) / dt) * 0.0022, -0.018, 0.012) - drove.dip) * Math.min(1, dt * 7);
        if (dt) drove.speed = speed;
        const sway = this.sway(OWN, dt, view, x, z, heading, speed, this.roadUnder(x, z)), [up, roll] = [y + (sway?.up ?? 0), sway?.roll ?? 0];
        const [mine, pitch] = [ownBus ? bus : this.model(this.own.model), Math.atan(climb) + drove.dip + (sway?.nod ?? 0)];
        this.blot(view, x, y, z, heading, this.own.size[0] + 0.9, this.own.size[2] + 0.95);
        const shines = lit + (brakes ? SHINE.brake : 0) + (speed < -0.1 ? SHINE.back : 0) + (visitor.signal ?? 0);
        drove.gone += speed * dt;
        if (mine.put(x, up, z, heading, pitch, shines, this.ownColour, 0, drove.gone, visitor.steer, wounds.of(OWN), roll)) {
          this.beam(mine, x, up, z, heading, pitch, shines);
          if (mine.cabin) this.riders.add(-1, mine.cabin, stands(x, up, z, heading, pitch, roll), visitor.steer ?? 0, Math.abs(speed), 'driver');
          if (ownBus && bus.count) {
            bus.extras.coach?.array.set([this.coach.open, this.coach.route], (bus.count - 1) * 2);
            this.riders.coach(0, stands(x, up, z, heading, pitch, roll), Math.abs(speed), view.hour, saloon.value, { turned: visitor.steer ?? 0, seats: this.coach.seats });
          }
        }
        else cars.put(this.ownColour, x, y, z, heading, pitch, sizeOf(this.own));
      }
      const flash = Math.floor(now / 260) % 2 ? SHINE.blue : SHINE.red;
      if (this.rolled.length < this.cars.agents.length * 3) this.rolled = new Float32Array(this.cars.agents.length * 3);
      this.cars.agents.forEach((a, i) => {
        if (!a.path && !a.loose) return;
        const { rolled } = this, way = a.speed * dt;
        if (dt) {
          // The sharper it turns on its way, the further its wheels are turned; standing they stay as they are.
          const bend = Math.sin(a.heading - rolled[i * 3 + 1]);
          if (way > 0.004) rolled[i * 3 + 2] += (THREE.MathUtils.clamp(Math.atan((bend / way) * 2.6), -0.6, 0.6) - rolled[i * 3 + 2]) * Math.min(1, dt * 8);
          // Kept small, or after an hour the numbers grow too coarse; the seam is seen by nobody.
          rolled[i * 3] = (rolled[i * 3] + way) % 5000;
          rolled[i * 3 + 1] = a.heading;
        }
        const { x, z, heading } = seen(a), sway = this.sway(a.rank, dt, view, x, z, heading, a.speed, a.path?.width), roll = sway?.roll ?? 0;
        const pitch = Math.atan(a.climb ?? 0) + (sway?.nod ?? 0), y = (a.y ?? 0) + (sway?.up ?? 0);
        this.blot(view, x, a.y ?? 0, z, heading, 5.4 + (a.long ?? 0) * 2, isCourier(a.rank) ? 1 : 2.7);
        // Whoever was run into stands with all four indicators on.
        const blink = a.loose || a.halt?.stood ? SHINE.left + SHINE.right : a.halt && Math.hypot(a.halt.x - a.x, a.halt.z - a.z) < 45 ? SHINE.right : a.turning ? (a.turning > 0 ? SHINE.right : SHINE.left) : 0;
        const shines = (a.flashes > 0 ? Math.ceil(a.flashes / 0.18) % 2 * SHINE.lit : lit) + (a.braking ? SHINE.brake : 0) + ((now / BEAT + a.taste) % 1 < 0.5 ? blink : 0), hurt = wounds.of(a.rank);
        if (isCourier(a.rank)) {
          // Into a turn one leans, the more the faster; standing, onto the foot that is down.
          const lean = a.speed < 0.3 ? -0.07 : Math.atan((a.speed * a.speed * Math.tan(rolled[i * 3 + 2])) / 2.6 / 9.81), { scooters } = this, before = scooters.count;
          scooters.put(x, y, z, heading, pitch, shines, paint(BOXES[a.rank % BOXES.length]), 0, rolled[i * 3], rolled[i * 3 + 2] * 0.6, 0, roll + lean);
          this.beam(scooters, x, y, z, heading, pitch, shines);
          if (scooters.count > before) this.riders.courier(a.rank, stands(x, y, z, heading, pitch, roll + lean), a.speed);
          return;
        }
        // Every ninth is a lorry.
        const big = this.cars.urgent(a) ? services[a.rank % 3] : isLorry(i) && lorries[Math.floor(i / 9) % lorries.length];
        if (big && big.put(x, y, z, heading, pitch, this.cars.urgent(a) ? shines + flash : shines, undefined, 0, rolled[i * 3], rolled[i * 3 + 2], hurt, roll)) {
          this.beam(big, x, y, z, heading, pitch, shines);
          if (big.cabin) this.riders.add(a.rank, big.cabin, stands(x, y, z, heading, pitch, roll), rolled[i * 3 + 2], a.speed, 'all', this.inside(a));
        }
        else {
          const shown = this.car(view, a.rank, x, y, z, heading, pitch, shines, rolled[i * 3], rolled[i * 3 + 2], hurt, roll);
          if (shown?.cabin) this.riders.add(a.rank, shown.cabin, stands(x, y, z, heading, pitch, roll), rolled[i * 3 + 2], a.speed, 'all', this.inside(a));
        }
      });
      this.queue(view);
      // The lamps of the simple ones follow the list, and those who are parked come last in it.
      const awake = cars.mesh.count;
      for (const p of this.parked) {
        const { x, z, heading } = this.shoved.get(standsAt(p)) ?? p;
        const shown = this.car(view, p.number, x, 0, z, heading, 0, 0, undefined, 0, wounds.of(standsAt(p)));
        if (shown?.cabin?.bare) this.riders.add(p.number, shown.cabin, stands(x, 0, z, heading, 0), 0, 0, 'none');
        this.blot(view, x, 0, z, heading, 5.4, 2.7);
      }
      // Two vehicles stand ready at every station.
      this.services.forEach((list, kind) => {
        for (let i = 0; i < list.length; i += 4) {
          const x = list[i], z = list[i + 1];
          if (Math.hypot(x - view.x, z - view.z) > 1500) continue;
          const a = (list[i + 2] * Math.PI) / 180;
          for (const side of [4, 8]) services[kind].put(x - Math.sin(a) * side, 0, z + Math.cos(a) * side, a, 0);
        }
      });
      cars.end();
      beams.end();
      cones.end();
      glare.end();
      for (const c of this.garage.values()) c.end();
      this.scooters.end();
      for (const l of [...services, ...lorries, bus]) l.end();
      for (const { lamps, of } of this.lights) {
        const count = of === cars.mesh ? awake : of.count;
        Object.assign(lamps, { count, visible: this.dark && count > 0 });
      }
      this.lampClock.value = view.clock;
      this.time.value = now / 1000;
      for (const things of this.still) {
        things.visible = view.distance < things.far * 1.6;
        if (things.visible) things.settle(view);
      }
      this.dig(view);
      this.spin(now, view, dt, visitor);
      for (const kind of STOCK) this.carriages[kind].begin();
      this.railways.forEach((service, n) => {
        for (const s of service.positions(view.clock)) {
          // No train is longer than 330 metres: one that is far off as a whole need not be looked at car by car.
          if (away(along(service.path, s, HERE), view) > 5400) continue;
          const goods = (Math.floor((view.clock - s / 15) / 540) + n) % 2 === 0;
          let back = 0;
          for (let i = 0; i < (goods ? 22 : 11); i++) {
            const kind: Stock = i === 0 ? 'engine' : goods ? (['box', 'tank', 'hopper'] as const)[Math.floor(i / 6) % 3] : 'coach';
            const size = kind === 'engine' ? 18.8 : kind === 'coach' ? 25.4 : 14.6;
            back += size / 2;
            if (s - back > 0) {
              const at = pose(service.path, s - back, size * 0.35);
              if (Math.hypot(at.x - view.x, at.z - view.z) < 5000) this.carriages[kind].put(0, at.x, at.y + RAILHEAD, at.z, Math.atan2(at.dz, at.dx), Math.atan(at.climb));
            }
            back += size / 2;
          }
        }
      });
      for (const kind of STOCK) {
        this.carriages[kind].end();
        this.carriages[kind].mesh.cast(view.distance < 900);
      }
      this.elevated.begin();
      metro.begin();
      const { rider } = this;
      for (const hall of this.platforms) {
        const at = rider?.hall, gone = at ? hall.places.findIndex(p => Math.hypot(p.x - at.x, p.z - at.z) < 60) : -1;
        if (gone === hall.gone) continue;
        hall.places.forEach(({ as }, i) => hall.models.setMatrixAt(i, i === gone ? NOWHERE : as));
        hall.models.instanceMatrix.needsUpdate = true;
        hall.gone = gone;
      }
      for (const at of this.metroCars(view.clock + (rider?.ahead ?? 0), true, view.date)) {
        const [x, z] = [at.x - at.dz * 2.2, at.z + at.dx * 2.2];
        const heading = Math.atan2(at.dz, at.dx);
        const [y, pitch] = [at.y + ON_RAILS, Math.atan(at.climb)];
        // The train of the visitor is drawn by others, and so are those at their platform.
        if (rider && ((rider.hall && Math.hypot(x - rider.hall.x, z - rider.hall.z) < 190) || (rider.heading !== null && Math.cos(heading - rider.heading) > 0 && Math.hypot(x - rider.x, z - rider.z) < 260))) continue;
        if (!(Math.hypot(x - view.x, z - view.z) < 1200 * lens && metro.put(x, y, z, heading, pitch))) this.elevated.put(0, x, y, z, heading, pitch);
      }
      this.elevated.end();
      metro.end();

      this.dining.update(view);
      this.folk.group.visible = view.distance < 900;
      this.close = view.distance < 260;
      if (this.folk.group.visible) {
        if (dt) this.people.update(dt, view, THREE.MathUtils.clamp(view.distance, 160, 420), { signals: this.signals, cars: this.cars.agents.filter((a, i) => a.path && i < this.cars.active), buses: halted, lifts: this.cars });
        if (view.month !== this.month) {
          this.month = view.month;
          this.folk.names = dressed(view.month).filter((_, i) => !this.light || i % 3 === 0);
          this.looks.clear();
        }
        this.folk.begin(now);
        for (const w of this.people.agents) {
          if (this.absent(w.id)) continue;
          this.folk.put(w.id, w.x, w.y, w.z, w.heading, w.speed ? 'stand' : w.motion, this.look(w.look));
          if (w.y > -0.1 && w.y < 0.3) this.blot(view, w.x, w.y, w.z, w.heading, 0.95, 0.95, this.fleet.feet);
        }
        this.dining.serve(view, this.folk);
        this.riders.serve(this.folk);
        this.folk.end();
        this.furnishTea(view);
      }
      const benches = this.benches(view);
      if (benches) for (let i = 0; i < benches.length; i += 3) this.blot(view, benches[i], 0, benches[i + 1], benches[i + 2], 0.9, 2.2, feet);
      blots.end();
      feet.end();
    }

    planes.begin();
    this.runways.forEach((runway, i) => {
      const plane = planeAt(runway, i, view.clock, view.wind);
      if (plane) planes.put(0, plane.x, plane.y, plane.z, plane.heading, plane.pitch);
    });
    planes.end();

    if (this.metro.visible) {
      trains.begin();
      for (const at of this.metroCars(view.clock, false, view.date)) trains.put(0, at.x - at.dz * 4, 6, at.z + at.dx * 4, Math.atan2(at.dz, at.dx));
      trains.end();
    }
    return near || this.metro.visible;
  }

  /** Every car of the metro at a moment, four to a train: on the map all of them, or only those `raised` above the streets. Trains keep to the right of (dx, dz). */
  private *metroCars(clock: number, raised: boolean, date = '2026-01-01') {
    for (const times of this.lines) {
      const { line } = times, { intervals, hours } = city.metro ?? {}, hour = clock / 3600;
      if (raised && !line.open.length) continue;
      const span = spanAt(day => hours?.(line.name, day) ?? [0, 24], date, hour);
      for (const { s, way } of times.trains(clock, every(intervals?.[line.name] ?? 300, hour), span)) for (let car = 0; car < 4; car++) {
        const here = s - way * car * 19.6, piece = raised ? line.open.find(({ from, to }) => here >= from && here <= to) : null;
        if (raised ? !piece : here < 0 || here > line.path.length) continue;
        const at = piece ? pose(piece.path, ((here - piece.from) * piece.path.length) / (piece.to - piece.from), 8) : pose(line.path, here, 8);
        yield { ...at, dx: at.dx * way, dz: at.dz * way, climb: at.climb * way, car };
      }
    }
  }
}

const HERE = { x: 0, z: 0, dx: 0, dz: 0, y: 0, climb: 0 }, BACK = { ...HERE }, AHEAD = { ...HERE };
const away = (at: { x: number; z: number }, view: { x: number; z: number }) => Math.hypot(at.x - view.x, at.z - view.z);
function pose(path: Path, s: number, half: number) {
  const at = along(path, s), a = along(path, s - half, BACK), b = along(path, s + half, AHEAD), length = away(b, a);
  if (length) {
    at.dx = (b.x - a.x) / length;
    at.dz = (b.z - a.z) / length;
  }
  return at;
}
function reversed(p: number[]) {
  const result: number[] = [];
  for (let i = p.length - 2; i >= 0; i -= 2) result.push(p[i], p[i + 1]);
  return result;
}
