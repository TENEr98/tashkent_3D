import * as THREE from 'three';
import { city } from '../city.ts';
import { along, makePath } from '../traffic/net.ts';
import { nearestOn } from '../traffic/traffic.ts';
import { CELL, type Cell, cellKey, cellOrigin, type Transport } from '../types.ts';
import { Dressing } from './dressing.ts';
import { type Dressed, dressed, furnish, solids, ways } from './furnish.ts';
import { KERB } from './geometry.ts';
import { whole } from './kit.ts';
import { gateLights, type Lot, lotsGeometry, vines, wallsAfar } from './lots.ts';
import type { Park } from './parks-layout.ts';
import { type Plot, Plots } from './plots.ts';
import type { Square as Sight } from './sight.ts';
import { STREET } from './street.ts';
import { type Obstacles, obstacles } from './walk.ts';
import { apron, BRUSHES, clearWashes, onWash, type Wash, washGeometry, washLights, washLooks, washParts, washWalls } from './wash.ts';
import { YARD } from './yard.ts';
import { stationary } from './stationary.ts';

/** What the scene lends, and what it wants to be told. */
interface Scene {
  /** Phones see less far. */
  light: boolean;
  trim: THREE.Material;
  /** See Trees.bushes. */
  leaves: THREE.Material;
  asphalt: THREE.Material;
  /** What is big, of the whole city, by square; see whole(). */
  outline: Map<string, Cell>;
  /** Is this square still on its way? Roads may run in from it. */
  coming(key: string): boolean;
  /** The walls and things of a square stand now, and its cars have made room for them. */
  furnished(key: string, what: Dressed): void;
  /** Something has been built or taken away. `afar`: its shadow is seen from far off. */
  changed(afar: boolean): void;
}

interface Square {
  cell: Cell;
  /** The cars as the data has them; in the cell are those that have made room for the walls. */
  parked: number[];
  /** To be furnished, or to be furnished anew: the roads of another neighbour are known now. */
  due: boolean;
  lots: Lot[];
  /** What stops everybody, and the ways in that stop only wheels. */
  solid: Obstacles | null;
  shut: Obstacles | null;
  /** The walls as they are seen from far off. */
  afar: THREE.InstancedMesh | null;
}

/** Yards along the streets are built by squares of this size, metres. */
const TILE = 160;
/** From how far they are seen as they are; further off plain boxes look the same. */
const FULL = 200;
/** One of the two throws the shadow: the walls as they are into the sharp map over what is close, the plain ones into the wide one. */
const close = (map: THREE.Camera) => (map as THREE.OrthographicCamera).right < FULL / 2;

/**
 * What stands around the houses and is worked out from the map instead of being kept in it: walls with their gates, things of the
 * streets and of the yards, car washes. It is made near the viewer and bit by bit, so that no frame waits for it.
 */
export class Surroundings {
  readonly group = stationary(new THREE.Group());
  /** Lamps over the gates and under the roofs of the washes, as LampLight takes them. */
  readonly lamps = new Map<Plot, { x: number; z: number; spots: number[] }>();
  private scene: Scene;
  private squares = new Map<string, Square>();
  private washes: Wash[] = [];
  private washed = new Map<string, Obstacles[]>();
  private transport: Transport | null = null;
  /** Null until they are known. */
  private parks: Park[] | null = null;
  private street: Dressing;
  private yards: Dressing;
  private plots: Plots;
  private plaster = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  /** What is being worked out or built now. */
  private job: Generator<void, void> | null = null;

  constructor(scene: Scene) {
    this.scene = scene;
    this.street = new Dressing(STREET, kind => (kind === 'grate' ? 0.02 : KERB), scene.trim, scene.leaves); // a grate lies on the ground beside the raised pavement
    this.yards = new Dressing({ ...YARD, ...(city.flowerbed && { flowerbed: city.flowerbed }) }, () => 0, scene.trim, scene.leaves);
    this.plots = new Plots((plot, stands) => {
      if (stands) this.lamps.set(plot, { x: plot.x - CELL / 2, z: plot.z - CELL / 2, spots: plot.lamps });
      else this.lamps.delete(plot);
      // The plain walls have thrown the same shadows far and wide already; those of a wash, seen from afar, are new.
      scene.changed(plot.far > 500);
    });
    this.group.add(this.street.group, this.yards.group, this.plots.group);
  }

  // ---------- what is known of the city ----------

  /** To be told before the first square comes: a wash stands in place of some of its trees and cars. */
  learnWashes(washes: Wash[]) {
    this.washes = washes;
    const looks = washLooks(washes);
    this.plots.set('', washes.map((wash, i) => ({ x: wash[0], z: wash[1], far: 1100, lamps: washLights(wash), build: () => this.wash(wash, looks[i]) })));
    for (const wash of washes) if (wash[3]) {
      const key = cellKey(wash[0], wash[1]);
      this.washed.set(key, [...(this.washed.get(key) ?? []), obstacles(0, 0, washWalls(wash))]);
    }
  }
  /** Takes out the billboards that stand where a wash is. */
  learnTransport(transport: Transport) {
    this.transport = transport;
    const { billboard = [] } = transport.things;
    transport.things.billboard = billboard.filter((_, i) => !onWash(this.washes, billboard[i - (i % 4)], billboard[i - (i % 4) + 1], 1));
  }
  learnParks(parks: Park[]) {
    this.parks = parks;
  }
  /** What of a square is left when the washes have taken their places. */
  clear = (key: string, cell: Cell) => clearWashes(key, cell, this.washes);

  arrive(key: string, cell: Cell) {
    this.squares.set(key, { cell, parked: [...cell.parked], due: true, lots: [], solid: null, shut: null, afar: null });
    for (const near of around(key)) {
      const square = this.squares.get(near);
      if (square) square.due = true;
    }
  }
  leave(key: string) {
    drop(this.squares.get(key)?.afar);
    this.squares.delete(key);
    this.street.remove(key);
    this.yards.remove(key);
    this.plots.set(key, []);
  }

  // ---------- what stands ----------

  /** What of a square nobody drives through. On foot one passes through the `doors`. */
  solids(key: string): Obstacles[] {
    const { solid, shut } = (this.shown && this.squares.get(key)) || {};
    return [...(solid ? [solid] : []), ...(shut ? [shut] : []), ...(this.washed.get(key) ?? [])];
  }
  /** The open wickets. */
  readonly doors = new WeakSet<Obstacles>();
  /** The same for the eye, see between() in sight.ts. */
  sights = (): Sight[] => (this.shown ? [...this.squares.values()] : []).flatMap(({ solid }) => (solid ? [{ corner: [solid.x, solid.z], houses: solid.list, trees: null }] : []));

  /** Is there the trunk of a tree within five metres? Those that the next square has beyond the border are not asked. */
  shaded = (x: number, z: number) => {
    const key = cellKey(x, z), [ox, oz] = cellOrigin(key), { trees } = this.squares.get(key)?.cell ?? { trees: [] };
    for (let i = 0; i < trees.length; i += 2) if (Math.abs(trees[i] / 10 + ox - x) < 5 && Math.hypot(trees[i] / 10 + ox - x, trees[i + 1] / 10 + oz - z) < 5) return true;
    return false;
  };

  /** When walls and swings were put up nobody knows: in the city of past years there are none. */
  show(on: boolean) {
    this.plots.group.visible = this.yards.group.visible = on;
  }
  private get shown() {
    return this.plots.group.visible;
  }

  /** What is near is picked anew even if the viewer has hardly moved. */
  forget() {
    this.street.forget();
    this.yards.forget();
  }

  /** Goes on with the work for so many milliseconds and shows what is near the eye. True when something close has changed. */
  update(eye: THREE.Vector3, target: { x: number; z: number }, now: number, ms: number) {
    const until = performance.now() + ms;
    while (performance.now() < until && (this.job ??= this.next(eye, target))) if (this.job.next().done) this.job = null;
    for (const [key, { afar }] of this.squares) if (afar) {
      const [x, z] = cellOrigin(key);
      afar.visible = this.shown && eye.y < 900 && Math.hypot(x + CELL / 2 - target.x, z + CELL / 2 - target.z) < 1400;
    }
    this.plots.turn(now);
    return [this.street.update(eye), this.yards.update(eye)].some(Boolean);
  }

  /** The nearest thing left to be done: a square to furnish, walls or a car wash to build. */
  private next(eye: THREE.Vector3, { x, z }: { x: number; z: number }): Generator<void, void> | null {
    let least = Infinity, wanted = '';
    if (this.transport && this.parks && eye.y < 700) for (const [key, { due }] of this.squares) {
      if (!due) continue;
      const [ox, oz] = cellOrigin(key);
      const away = Math.hypot(Math.max(ox - x, 0, x - ox - CELL), Math.max(oz - z, 0, z - oz - CELL));
      if (away < least && away < (this.scene.light ? 300 : 900) && !around(key).some(this.scene.coming)) [least, wanted] = [away, key];
    }
    const plot = this.plots.next(eye, least);
    return plot ? this.plots.build(plot) : wanted ? this.furnish(wanted, this.squares.get(wanted)!) : null;
  }

  private *furnish(key: string, square: Square): Generator<void, void> {
    square.due = false;
    const [ox, oz] = cellOrigin(key), { cell, parked } = square;
    const all = yield* whole(key, { ...cell, parked }, this.scene.outline, k => this.squares.get(k)?.cell);
    const made = yield* furnish(key, all, { washes: this.washes, transport: this.transport!, parks: this.parks! });
    yield* this.street.prepare(made.street);
    yield* this.yards.prepare(made.yard);
    const plots = this.tiles(made.lots, ox, oz);
    yield;
    const afar = made.lots.length ? wallsAfar(made.lots, this.plaster) : null, green = vines(made.lots);
    if (afar) {
      const { count } = afar;
      afar.onBeforeShadow = (_renderer, _object, _camera, map) => { afar.count = close(map) ? 0 : count; };
      afar.onAfterShadow = () => { afar.count = count; };
      // Leaves are the same from near and from afar.
      if (green) afar.add(Object.assign(new THREE.Mesh(green, this.scene.leaves), { castShadow: true, receiveShadow: true, customDepthMaterial: this.scene.leaves.userData.depth }));
    }
    yield;
    const solid = obstacles(ox, oz, solids(made, ox, oz)), shut = obstacles(ox, oz, ways(made));
    this.doors.add(shut);
    yield;
    const what = dressed(made, ox, oz);
    yield;
    if (this.squares.get(key) !== square) return drop(afar); // left behind meanwhile
    drop(square.afar);
    if (afar) {
      afar.position.set(ox, 0, oz);
      this.group.add(afar);
    }
    Object.assign(square, { lots: made.lots, solid, shut, afar });
    this.street.add(key, made.street);
    this.yards.add(key, made.yard);
    this.plots.set(key, plots);
    // The same list is held by all who have to know where cars stand.
    cell.parked.splice(0, cell.parked.length, ...made.parked);
    this.scene.furnished(key, what);
    this.scene.changed(true);
  }

  /** Walls with their gates, to be built near the viewer: the yards of a square by smaller ones. */
  private tiles(lots: Lot[], ox: number, oz: number): Plot[] {
    const { light, trim } = this.scene;
    const tiles = new Map<string, Lot[]>();
    for (const lot of lots) {
      const k = `${Math.floor(lot.ax / TILE)}_${Math.floor(lot.az / TILE)}`, tile = tiles.get(k);
      if (tile) tile.push(lot);
      else tiles.set(k, [lot]);
    }
    const build = function* (tile: Lot[]) {
      const mesh = new THREE.Mesh(yield* lotsGeometry(tile), trim), { drawRange } = mesh.geometry;
      mesh.onBeforeShadow = (_renderer, _object, _camera, map) => { drawRange.count = close(map) ? Infinity : 0; };
      mesh.onAfterShadow = () => { drawRange.count = Infinity; };
      mesh.position.set(ox, 0, oz);
      return mesh;
    };
    return [...tiles].map(([k, tile]) => {
      const [i, j] = k.split('_').map(Number);
      const lamps = gateLights(tile).map((v, n) => v + [ox, oz, 0][n % 3]);
      return { x: ox + (i + 0.5) * TILE, z: oz + (j + 0.5) * TILE, far: light ? 140 : FULL, lamps, build: () => build(tile) };
    });
  }

  private *wash(place: Wash, look: number): Generator<void, THREE.Mesh> {
    const { trim, asphalt } = this.scene;
    const [x, z, angle, bays, kind] = place;
    const wash = new THREE.Mesh(yield* washGeometry(bays, kind, look), trim);
    wash.position.set(x, 0, z);
    wash.rotation.y = (-angle * Math.PI) / 180;
    if (bays) {
      const ground = new THREE.Mesh(apron(place), asphalt);
      ground.renderOrder = -12;
      wash.add(ground);
    }
    for (const { ahead, aside } of washParts(bays, kind, look).filter(p => p.kind === 'brushes')) for (const { make, x, y, z, axis } of BRUSHES) {
      const brush = new THREE.Mesh(make(), trim);
      brush.position.set(ahead + x, y, aside + z);
      brush.userData.axis = axis;
      wash.add(brush);
    }
    return wash;
  }

  /** Has the looks of what is built on the way compiled ahead, or the first wall or garage would hold up the picture. */
  warm(compile: (samples: THREE.Group) => unknown) {
    const samples = new THREE.Group(), box = new THREE.BoxGeometry(), { trim, leaves } = this.scene;
    for (const [material, tinted] of [[trim, false], [trim, true], [this.plaster, true]] as const) {
      const mesh = new THREE.InstancedMesh(box, material, 1);
      if (tinted) mesh.setColorAt(0, new THREE.Color());
      samples.add(mesh);
    }
    samples.add(new THREE.Mesh(box, leaves));
    compile(samples);
  }

  /** A guest comes to private houses by the street and not over somebody's wall: the nearest street, if there are walls about, and which way along it is nearer to the wanted one. */
  lane(x: number, z: number, wanted: number): [x: number, z: number, heading: number] | null {
    const key = cellKey(x, z), [ox, oz] = cellOrigin(key);
    const { cell, lots = [] } = this.squares.get(key) ?? {};
    if (!cell || !lots.some(l => Math.hypot(ox + l.ax - x, oz + l.az - z) < 80)) return null;
    let least = 150, best: [number, number, number] | null = null;
    for (const near of [key, ...around(key)]) for (const { p, c, y } of this.squares.get(near)?.cell.roads ?? []) {
      if (c || y) continue;
      const path = makePath(p, cellOrigin(near), 0), { distance, s } = nearestOn(path, x, z);
      if (distance >= least) continue;
      const at = along(path, s), side = Math.cos(wanted) * at.dx + Math.sin(wanted) * at.dz < 0 ? -1 : 1;
      [least, best] = [distance, [at.x, at.z, Math.atan2(at.dz * side, at.dx * side)]];
    }
    return best;
  }
}

function drop(afar?: THREE.InstancedMesh | null) {
  afar?.removeFromParent();
  afar?.dispose(); // the shape of the boxes is shared, the leaves are its own
  for (const leaves of afar?.children ?? []) (leaves as THREE.Mesh).geometry.dispose();
}

/** The eight squares around one. */
function around(key: string) {
  const [i, j] = key.split('_').map(Number);
  return [-1, 0, 1].flatMap(a => [-1, 0, 1].flatMap(b => (a || b ? [`${i + a}_${j + b}`] : [])));
}
