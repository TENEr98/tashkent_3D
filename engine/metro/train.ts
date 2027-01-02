import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Patience } from '../patience.ts';
import { carAt, CARS, DOORS, DOORWAY } from './car.ts';
import { type Papers, type Part, roomsAt, type Salon, salonOf } from './salon.ts';

const FILES = `${import.meta.env?.BASE_URL ?? '/'}models/metro/`;
/** How far half a door goes into the wall, metres. */
const SLIDE = 0.61;
/** Cars this near are drawn with every rail, frame and handle. */
const NEAR = 24;
/** Materials of the downloaded carriage that are only inside. */
const INSIDE = /^(Pol_salon|SubMtl12|SubMtl2[012])$/;

/** The blue of the body. The edges of its openings are painted over in the model; in life they are hidden by black rubber. */
const BLUE = 'SubMtl2';

/** Halves of doors that slide together: on one side of the car, all to one end of it. */
export interface Leaves { side: 1 | -1; way: 1 | -1; parts: Part[] }

/** The downloaded carriage without the salon it came with, and its doors apart from the rest. */
export function cut(parts: Part[], rubber: THREE.Material): { shell: Part[]; leaves: Leaves[] } {
  const shell: Part[] = [];
  const leaves: Leaves[] = ([1, -1] as const).flatMap(side => ([1, -1] as const).map(way => ({ side, way, parts: [] as Part[] })));
  for (const { geometry, material } of parts) {
    if (INSIDE.test(material.name)) continue;
    const p = geometry.getAttribute('position'), index = geometry.index;
    // What is rubber comes second.
    const lists: number[][] = Array.from({ length: 10 }, () => []), [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    for (let i = 0; i < (index ?? p).count; i += 3) {
      const corners = [0, 1, 2].map(k => (index ? index.getX(i + k) : i + k));
      const all = (test: (x: number, y: number, z: number) => boolean) => corners.every(c => test(p.getX(c), p.getY(c), Math.abs(p.getZ(c))));
      const middle = (p.getX(corners[0]) + p.getX(corners[1]) + p.getX(corners[2])) / 3;
      const door = DOORS.find(d => Math.abs(middle - d) < DOORWAY);
      [a, b, c].forEach((v, k) => v.fromBufferAttribute(p, corners[k]));
      const edge = material.name === BLUE && all((_, y, z) => y > 1.2 && y < 3.25 && z > 1.26 && z < 1.356) && Math.abs(b.sub(a).cross(c.sub(a)).normalize().z) < 0.5 ? 5 : 0;
      if (door !== undefined && all((x, y, z) => Math.abs(x - door) < DOORWAY + 0.011 && y > 1.148 && y < 3.075 && z > 1.305 && z < 1.356)) {
        const side = p.getZ(corners[0]) > 0 ? 1 : -1, way = middle > door ? 1 : -1;
        lists[edge + 1 + leaves.findIndex(l => l.side === side && l.way === way)].push(...corners);
      } else if (!all((x, y, z) => x > -7.56 && x < 9.09 && y > 1.15 && y < 3.48 && z < 1.3)) lists[edge].push(...corners);
    }
    const piece = (corners: number[], material: THREE.Material) => {
      const g = new THREE.BufferGeometry().setIndex(corners);
      for (const [name, a] of Object.entries(geometry.attributes)) g.setAttribute(name, a);
      return { geometry: g, material };
    };
    lists.forEach((corners, n) => corners.length && (n % 5 ? leaves[(n % 5) - 1].parts : shell).push(piece(corners, n < 5 ? material : rubber)));
  }
  return { shell, leaves };
}

/** Copies of a few shapes that always go together: they share one list of places. */
class Copies {
  private meshes: THREE.InstancedMesh[];
  private places: THREE.InstancedBufferAttribute;
  private count = 0;
  constructor(parts: Part[], most: number, group: THREE.Group) {
    this.places = new THREE.InstancedBufferAttribute(new Float32Array(most * 16), 16).setUsage(THREE.DynamicDrawUsage);
    this.meshes = parts.map(({ geometry, material }) => {
      const mesh = new THREE.InstancedMesh(geometry, material, 0);
      mesh.instanceMatrix = this.places;
      mesh.frustumCulled = false;
      // Glass last, over everything that is seen through it.
      mesh.renderOrder = !material.transparent ? 0 : (material as THREE.MeshStandardMaterial).premultipliedAlpha ? 3 : (material as THREE.MeshStandardMaterial).map ? 1 : 2;
      group.add(mesh);
      return mesh;
    });
  }
  begin() {
    this.count = 0;
  }
  add(place: THREE.Matrix4) {
    place.toArray(this.places.array, this.count++ * 16);
  }
  end() {
    this.places.needsUpdate = true;
    for (const mesh of this.meshes) {
      mesh.count = this.count;
      mesh.visible = this.count > 0;
    }
  }
}

export interface Where { x: number; y: number; z: number; /** 1 along x, -1 against it. */ way: number }
const [car, place, shift] = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()];
const around = new THREE.Matrix4().makeRotationY(Math.PI);

/** The trains that are about, two at a station: the same blue cars with doors that open and a salon one can walk through. */
export class Trains {
  readonly group = new THREE.Group();
  /** Resolves when they are there; until then nothing is drawn. */
  readonly ready: Promise<void>;
  private salon: Salon | null = null;
  private copies: { shell: Copies; leaves: (Leaves & { copies: Copies })[]; far: Record<'bay' | 'cab' | 'tail', Copies>; near: Record<'bay' | 'cab' | 'tail', Copies>; doors: [Copies, Copies]; handles: Copies } | null = null;
  private gone = false;
  private waste: { dispose(): void }[] = [];
  private eye = 0;

  constructor(papers: Papers, most = 2) {
    const loader = new GLTFLoader();
    this.ready = Promise.all([loader.loadAsync(`${FILES}carriage.glb`), loader.loadAsync(`${FILES}salon.glb`), new THREE.TextureLoader().loadAsync(`${FILES}salon-light.webp`)]).then(([carriage, inside, light]) => {
      const salon = salonOf(inside.scene, light, papers);
      carriage.scene.updateMatrixWorld(true);
      const parts: Part[] = [];
      carriage.scene.traverse(o => {
        if (!(o instanceof THREE.Mesh)) return;
        const material = o.material as THREE.MeshStandardMaterial;
        parts.push({ geometry: (o.geometry as THREE.BufferGeometry).applyMatrix4(o.matrixWorld), material: material.name === 'okno_steklo' ? salon.pane : material });
        this.waste.push(o.geometry, material, ...Object.values(material).filter(v => v instanceof THREE.Texture));
      });
      const rubber = new THREE.MeshStandardMaterial({ color: '#17181a', roughness: 0.75, side: THREE.DoubleSide });
      const { shell, leaves } = cut(parts, rubber);
      this.waste.push(salon, rubber, ...[shell, ...leaves.map(l => l.parts)].flat().map(p => p.geometry));
      if (this.gone) return this.dispose();
      const cars = most * CARS, copies = (list: Part[], times = 1) => new Copies(list, cars * times, this.group);
      const three = (of: 'far' | 'near') => ({ bay: copies(salon.pieces.bay[of], salon.bays.length), cab: copies(salon.pieces.cab[of]), tail: copies(salon.pieces.tail[of]) });
      this.copies = {
        shell: copies(shell), leaves: leaves.map(l => ({ ...l, copies: copies(l.parts) })), far: three('far'), near: three('near'),
        doors: [copies(salon.leaves[0], DOORS.length * 2), copies(salon.leaves[1], DOORS.length * 2)], handles: copies(salon.handle, salon.handles.length / 3),
      };
      this.salon = salon;
    });
  }

  /** All that shines in the salon gets a picture of it, as soon as that can be taken. `among`: the scene the trains are in. True once, when it is done. */
  look(maker: THREE.PMREMGenerator, among: THREE.Scene, patience: Patience) {
    return !!this.salon && !this.looked && (this.looked = this.salon.reflect(maker, among, patience));
  }
  private looked = false;

  private every() {
    const c = this.copies!;
    return [c.shell, ...c.leaves.map(l => l.copies), ...Object.values(c.far), ...Object.values(c.near), ...c.doors, c.handles];
  }
  /** `eye`: where along the track somebody looks from. */
  begin(eye: number) {
    this.eye = eye;
    if (this.copies) for (const c of this.every()) c.begin();
  }
  /**
   * `track` 0 or 1. Doors are \`open\`, 0 to 1, on the \`side\` of the platform: 1 where z grows. Handles swing by \`sway\`, radians: across the car and
   * along the track.
   */
  put(track: number, train: Where, open: number, side: number, sway: [across: number, along: number] = [0, 0]) {
    const { copies, salon } = this;
    roomsAt(track, train.x, train.y, train.z);
    if (!copies || !salon) return;
    for (let i = 0; i < CARS; i++) {
      const { x, turn } = carAt(train.x, train.way, i);
      car.makeTranslation(x, train.y, train.z);
      if (turn < 0) car.multiply(around);
      copies.shell.add(car);
      for (const leaves of copies.leaves) leaves.copies.add(place.multiplyMatrices(car, shift.makeTranslation(leaves.side === side * turn ? leaves.way * open * SLIDE : 0, 0, 0)));
      const close = Math.abs(x - this.eye) < NEAR;
      for (const pieces of close ? [copies.far, copies.near] : [copies.far]) {
        pieces.cab.add(car);
        pieces.tail.add(car);
        for (const { x: at, stretch } of salon.bays) pieces.bay.add(place.multiplyMatrices(car, shift.makeScale(stretch, 1, 1).setPosition(at, 0, 0)));
      }
      if (!close) continue;
      for (const door of DOORS) for (const hand of [1, -1]) {
        const slid = hand === side * turn ? open * SLIDE : 0;
        // On the other side of the car the two halves change places.
        copies.doors.forEach((halves, n) => {
          shift.makeTranslation(door + (n ? -1 : 1) * hand * slid, 0, 0);
          halves.add(place.multiplyMatrices(car, hand > 0 ? shift : shift.multiply(around)));
        });
      }
      for (let n = 0; n < salon.handles.length; n += 3) {
        const [hx, hy, hz] = salon.handles.slice(n, n + 3), own = 1 + Math.sin(n * 7.3 + i) * 0.25;
        shift.makeRotationX(sway[0] * own).multiply(place.makeRotationZ(sway[1] * own * turn)).setPosition(hx, hy, hz);
        copies.handles.add(place.multiplyMatrices(car, shift));
      }
    }
  }
  end() {
    if (this.copies) for (const c of this.every()) c.end();
  }
  dispose() {
    this.gone = true;
    for (const thing of this.waste.splice(0)) thing.dispose();
    this.group.traverse(o => o instanceof THREE.InstancedMesh && o.dispose());
  }
}
