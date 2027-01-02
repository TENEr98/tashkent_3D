import * as THREE from 'three';
import { type GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { discard, dismiss, share } from '../ground/handOver.ts';
import { city } from '../city.ts';
import { makeBus, PLAIN } from './bus.ts';
import { press } from './press.ts';
import { makeScooter } from './scooter.ts';
import type { Building } from '../types.ts';
import { Kind } from '../types.ts';

/** A downloaded model, one geometry per material, standing on the ground at the origin and facing +x. */
export type Model = { geometry: THREE.BufferGeometry; material: THREE.Material }[];

interface Source {
  /** In frontend/public/models. */
  folder: string;
  /** Which way the front points in the file. */
  front: '+x' | '-x' | '+z';
  /** By how many degrees it stands askew there. */
  askew?: number;
  /** By how many metres the middle of the body is to the right of the middle of everything: a car with one mirror. */
  aside?: number;
  /** Real length, metres; without it the model is made 1 x 1 x 1. */
  length?: number;
  /** Materials with thousands of triangles nobody can see. */
  skip?: string[];
}
/** The files of one folder of frontend/public/models. */
const lying = <Name extends string>(folder: string, files: Record<Name, Omit<Source, 'folder'>>) =>
  Object.fromEntries(Object.entries<Omit<Source, 'folder'>>(files).map(([name, source]) => [name, { ...source, folder }])) as Record<Name, Source>;
export const SOURCES = {
  ...lying('cars', {
    cobalt: { front: '+x', length: 4.495 },
    'cobalt-far': { front: '+x', length: 4.49 },
    'cobalt-ltz': { front: '+x', length: 4.495 },
    'cobalt-taxi': { front: '+x', length: 4.495 },
    'cobalt-taxi-far': { front: '+x', length: 4.49 },
    gentra: { front: '+x', length: 4.512 },
    'gentra-far': { front: '+x', length: 4.509 },
    'gentra-ltz': { front: '+x', length: 4.512 },
    'gentra-taxi': { front: '+x', length: 4.512 },
    'gentra-taxi-far': { front: '+x', length: 4.509 },
    onix: { front: '+x', length: 4.482 },
    'onix-premier': { front: '+x', length: 4.482 },
    'onix-far': { front: '+x', length: 4.485 },
    spark: { front: '+x', length: 3.65 },
    'spark-far': { front: '+x', length: 3.648 },
    'spark-ltz': { front: '+x', length: 3.65 },
    tracker: { front: '+x', length: 4.271 },
    'tracker-premier': { front: '+x', length: 4.271 },
    'tracker-redline': { front: '+x', length: 4.271 },
    'tracker-far': { front: '+x', length: 4.264 },
    'tracker-redline-far': { front: '+x', length: 4.264 },
    matiz: { front: '+x', length: 3.493 },
    'matiz-best': { front: '+x', length: 3.493 },
    'matiz-old': { front: '+x', length: 3.493 },
    'matiz-far': { front: '+x', length: 3.49 },
    'matiz-taxi': { front: '+x', length: 3.493 },
    'matiz-taxi-far': { front: '+x', length: 3.49 },
    nexia: { front: '+x', length: 4.48 },
    damas: { front: '+x', length: 3.5 },
    police: { front: '+x', length: 4.48 },
    ambulance: { front: '+x', length: 6.6 },
    aveo: { front: '+x', length: 4.31 },
    tico: { front: '+x', askew: -3.7, length: 3.34 },
    k5: { front: '+x', length: 4.91 },
    tucson: { front: '+x', length: 4.47 },
    sportage: { front: '+x', length: 4.44 },
    landcruiser: { front: '+x', askew: -3.8, length: 4.95 },
    v2107: { front: '+x', length: 4.13 },
    eclass: { front: '+x', length: 4.87 },
    x5: { front: '+x', length: 4.94 },
    sprinter: { front: '+x', length: 6.6 },
    logan: { front: '+x', length: 4.25 },
    tahoe: { front: '+x', length: 5.35 },
    niva: { front: '+x', length: 3.74 },
    polo: { front: '+x', length: 4.38 },
    tesla3: { front: '+x', length: 4.69 },
    sclass: { front: '+x', length: 5.12 },
    gclass: { front: '+x', length: 4.66 },
    w124: { front: '+x', length: 4.74 },
    cx5: { front: '+x', length: 4.55 },
    mazda3: { front: '+x', length: 4.58 },
    duster: { front: '+x', length: 4.32 },
    accord: { front: '+x', length: 4.93 },
    octavia: { front: '+x', length: 4.66 },
    passat: { front: '+x', length: 4.7 },
    rangerover: { front: '+x', length: 5 },
    granta: { front: '+x', length: 4.26 },
    lancer: { front: '+x', length: 4.57 },
    uaz452: { front: '+x', length: 4.36 },
    v2104: { front: '+x', length: 4.12 },
    teslas: { front: '+x', length: 4.97 },
    taycan: { front: '+x', length: 4.96 },
    bmw7: { front: '+x', length: 5.07 },
    q7: { front: '+x', length: 5.05 },
    a4: { front: '+x', length: 4.54 },
    p911: { front: '+x', length: 4.52 },
    pajero: { front: '+x', length: 4 },
    evoque: { front: '+x', length: 4.36 },
    passatb3: { front: '+x', length: 4.57 },
    uaz469: { front: '+x', length: 4.03 },
    oka: { front: '+x', aside: 0.058, length: 3.2 },
    mosk: { front: '+x', length: 4.12 },
    isuzu: { front: '+x', length: 6.5 },
    kamaz: { front: '+x', length: 7.4 },
    tipper: { front: '+z', length: 6.9 },
    tanker: { front: '+x', length: 7.4 },
    zil: { front: '+z', aside: -0.05, length: 5.6 },
    engine: { front: '+x', length: 7.6 },
  }),
  ...lying('metro', {
    carriage: { front: '+x', length: 19.2 },
  }),
  ...lying('parks', {
    // Parks: only the proportions matter, parks-models.ts gives them their sizes.
    ferris: { front: '+x', length: 35.54 },
    ferrisbase: { front: '+x', length: 27.23 },
    cabin: { front: '+x', length: 3.6 },
    carousel: { front: '+x', length: 8.6 },
    swans: { front: '+x', length: 24.6 },
    autodrome: { front: '+x', length: 18.6 },
    bumpercar: { front: '+z', length: 2.9 },
    bouncy: { front: '+x', length: 6.9 },
    trampoline: { front: '+x', length: 3.55 },
    playtower: { front: '+x', length: 3 },
    playslide: { front: '+x', length: 7 },
    swings: { front: '+x', length: 7.3 },
    seesaw: { front: '+x', length: 2 },
    lounger: { front: '+z', length: 2.23 },
    umbrella: { front: '+x', length: 2.54 },
    swimring: { front: '+z', length: 1.2 },
    swanboat: { front: '+z', length: 2.57 },
    ticketbooth: { front: '+x', length: 1.52 },
    cafetable: { front: '+x', length: 1.89 },
    popcorn: { front: '+x', length: 0.7 },
    arcbridge: { front: '+x', length: 6.65 },
    stonelantern: { front: '+x', length: 0.64 },
  }),
  ...lying('tea', {
    topchan: { front: '+z', length: 2.59 },
    shoes: { front: '+x', length: 0.314 },
    'topchan-mid': { front: '+z', length: 2.62 },
  }),
  ...lying('animals', {
    bear: { front: '+x', length: 0.77 },
    giraffe: { front: '+z', length: 2.6 },
    elephant: { front: '+x', length: 1.48 },
    hippo: { front: '+z', length: 0.98 },
    zebra: { front: '+z', length: 3.3 },
    tiger: { front: '+z', length: 1.48 },
    pigeon: { front: '+z', length: 0.33 },
    // They stand upright: measured along the ground they are shorter than the books say.
    rook: { front: '+z', length: 0.27 },
    myna: { front: '+x', length: 0.2 },
    sparrow: { front: '+z', length: 0.1 },
    gliding: { front: '+z', length: 0.4 },
  }),
  ...lying('museums', {
    timur: { front: '+x', length: 32.16 },
  }),
  ...lying('houses', {
    block4: { front: '+z' },
    block5: { front: '+z' },
    block6: { front: '+z' },
  }),
};
/** The last two are made of numbers, see bus.ts and scooter.ts. */
export type ModelName = keyof typeof SOURCES | 'bus' | 'scooter';
/** Which way a file faces and how long the thing really is, when the city knows. */
export const sourceOf = (name: string): Source | undefined => (SOURCES as Record<string, Source>)[name];

let coming = false;
Object.assign(THREE.DefaultLoadingManager, { onStart: () => { coming = true; }, onLoad: () => { coming = false; } });
/** Is any model, picture or file of the city still on its way? */
export const isLoading = () => coming;
/** three.js counts what it loads itself; whatever else is fetched has to be counted with it. */
export function counted<T>(file: Promise<T>): Promise<T> {
  THREE.DefaultLoadingManager.itemStart('');
  return file.finally(() => THREE.DefaultLoadingManager.itemEnd(''));
}

/** Models wait until the first view stands: they are heavy and the city can do without them for a moment. */
export let loadModels!: () => void;
export const firstView = new Promise<void>(resolve => (loadModels = resolve));

/** Told of every model that comes, while it is as it came: later its numbers may have been scaled, or have left the memory for the video card. */
export const onModel = new Set<(name: ModelName, model: Model) => void>();

/** Every picture of every model that has come, by what is in its file and how it is laid on. */
const skins = new Map<string, Promise<THREE.Texture>>();
/** A model as it is in its file. Its colours are read in `sharp` places when one looks along them. */
export async function readGltf(url: string, sharp = 4) {
  const gltf = await new GLTFLoader().loadAsync(url);
  gltf.scene.traverse(o => {
    if (o instanceof THREE.Mesh) for (const m of [o.material].flat()) {
      if (m.map) m.map.anisotropy = sharp;
      // Glass with two sides would be drawn twice, and in every frame a shader would be chosen anew for each of them.
      m.forceSinglePass = true;
    }
  });
  return gltf;
}
/** The same for the city itself: the card holds its pictures once and pressed, and no other renderer can draw them. */
export async function loadGltf(url: string, sharp?: number) {
  const gltf = await readGltf(url, sharp);
  await shareSkins(gltf);
  return gltf;
}
/**
 * Versions of one car bring the same pictures, each in its own file, and the light copy for afar brings them once more: fourteen megabytes on the
 * video card every time. Whoever comes later gets those that are there already.
 */
async function shareSkins({ scene, parser }: GLTF) {
  const { textures = [], images = [] } = parser.json as { textures?: { source?: number; extensions?: Record<string, { source: number }> }[]; images?: { bufferView?: number }[] };
  const looks = new Set<THREE.Material>();
  scene.traverse(o => { if (o instanceof THREE.Mesh) for (const m of [o.material].flat()) looks.add(m); });
  const slots = [...looks].flatMap(look => Object.entries(look).filter((e): e is [string, THREE.Texture] => e[1] instanceof THREE.Texture).map(([slot, texture]) => ({ look, slot, texture })));
  // All at once: those that share a picture have to wait for each other.
  share(...new Set(slots.map(s => s.texture)));
  for (const { look, slot, texture } of slots) {
    const made = textures[parser.associations.get(texture)?.textures ?? -1], image = images[Object.values(made?.extensions ?? {}).find(e => e.source !== undefined)?.source ?? made?.source ?? -1];
    if (image?.bufferView === undefined) continue;
    const bytes = new Uint8Array(await parser.getDependency('bufferView', image.bufferView) as ArrayBuffer);
    const key = [fingerprint(bytes), bytes.length, texture.colorSpace, texture.channel, texture.wrapS, texture.wrapT, texture.minFilter, texture.magFilter, texture.anisotropy, ...texture.repeat.toArray(), ...texture.offset.toArray(), texture.rotation].join();
    if (!skins.has(key)) skins.set(key, press(texture).then(() => texture, () => texture));
    const mine = await skins.get(key)!;
    if (mine === texture) continue;
    Object.assign(look, { [slot]: mine });
    dismiss(texture);
  }
}
export function fingerprint(bytes: Uint8Array) {
  let [a, b] = [0x811c9dc5, 0x1000193];
  for (let i = 0; i < bytes.length; i++) {
    a = Math.imul(a ^ bytes[i], 0x01000193);
    b = Math.imul(b ^ bytes[i], 0x85ebca6b) ^ (a >>> 13);
  }
  return `${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`;
}

export async function loadModel(name: ModelName): Promise<Model> {
  await firstView;
  if (name === 'bus' || name === 'scooter') {
    const model = name === 'bus' ? makeBus(city.buses ?? PLAIN) : makeScooter();
    for (const tell of onModel) tell(name, model);
    return model;
  }
  const source: Source = SOURCES[name];
  const { scene } = await loadGltf(`${import.meta.env.BASE_URL}models/${source.folder}/${name}.glb`);
  scene.rotation.y = { '+x': 0, '-x': Math.PI, '+z': Math.PI / 2 }[source.front] + THREE.MathUtils.degToRad(source.askew ?? 0);
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(scene, true);
  const size = box.getSize(new THREE.Vector3());
  const centre = box.getCenter(new THREE.Vector3());
  const scale = source.length ? new THREE.Vector3().setScalar(source.length / size.x) : new THREE.Vector3(1 / size.x, 1 / size.y, 1 / size.z);
  const fit = new THREE.Matrix4().makeScale(...scale.toArray()).multiply(new THREE.Matrix4().makeTranslation(-centre.x, -box.min.y, -centre.z - (source.aside ?? 0) / scale.z));

  const groups = new Map<THREE.Material, THREE.BufferGeometry[]>();
  scene.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return;
    const material = o.material as THREE.MeshStandardMaterial;
    if (source.skip?.includes(material.name)) return;
    const g = (o.geometry as THREE.BufferGeometry).index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const key of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(key)) g.deleteAttribute(key);
    if (!g.getAttribute('uv')) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count * 2), 2));
    // Light files count in whole steps, which hold nothing longer than one: here they are metres.
    for (const key of Object.keys(g.attributes)) {
      const a = g.getAttribute(key);
      if (a.normalized) g.setAttribute(key, new THREE.BufferAttribute(new Float32Array(a.count * a.itemSize).map((_, i) => a.getComponent(Math.floor(i / a.itemSize), i % a.itemSize)), a.itemSize));
    }
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(fit, o.matrixWorld));
    groups.set(material, [...(groups.get(material) ?? []), g]);
  });
  const model = [...groups].map(([material, parts]) => {
    let m = material as THREE.MeshStandardMaterial;
    // Scans come unlit; here they must follow the sun and the night.
    if (material instanceof THREE.MeshBasicMaterial) m = new THREE.MeshStandardMaterial({ name: material.name, map: material.map, roughness: 0.9 });
    // See-through walls are drawn in a changing order and blink: cut holes instead.
    if (name.startsWith('block')) Object.assign(m, { transparent: false, depthWrite: true, alphaTest: m.transparent ? 0.5 : 0 });
    const geometry = mergeGeometries(parts);
    for (const { attributes } of parts) for (const a of Object.values(attributes)) discard((a as THREE.BufferAttribute).array);
    return { geometry, material: m };
  });
  for (const tell of onModel) tell(name, model);
  return model;
}

/** Pictures that several looks share, and everybody who waits for one. */
interface Shared { first: THREE.Texture; waiting: THREE.Texture[] | null }
const photos = new Map<string, Shared>();
/** A photographed surface. Grass lies under four looks and asphalt under six: each may repeat it in its own way, the video card holds it once. */
export function photo(name: string, colour = true) {
  const key = `${name} ${colour}`;
  let shared = photos.get(key);
  if (!shared) {
    const waiting: THREE.Texture[] = [];
    const made: Shared = { waiting, first: new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}textures/${name}`, () => {
      for (const texture of waiting) texture.needsUpdate = true;
      made.waiting = null;
      void press(...waiting);
    }) };
    made.first.wrapS = made.first.wrapT = THREE.RepeatWrapping;
    made.first.anisotropy = 8;
    if (colour) made.first.colorSpace = THREE.SRGBColorSpace;
    photos.set(key, (shared = made));
  }
  const texture = shared.first.clone();
  if (shared.waiting) shared.waiting.push(texture);
  else {
    texture.needsUpdate = true;
    void press(texture);
  }
  return texture;
}

export interface Stand { model: 'block4' | 'block5' | 'block6'; matrices: THREE.Matrix4[] }

/**
 * A typical slab block can be stood in for by a model of the real series: returns which one, and where its sections go.
 * Only for plain rectangles whose proportions the model can take without looking stretched.
 */
export function standIn(b: Building): Stand | null {
  if (b.k !== Kind.block || b.o || b.m || b.rs || b.w || b.p.length < 8 || b.p.length > 24) return null;
  const height = b.h / 10;
  if (height < 11 || height > 26) return null;
  const n = b.p.length / 2;
  let longest = 0;
  let angle = 0;
  let area = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const [dx, dz] = [b.p[j * 2] - b.p[i * 2], b.p[j * 2 + 1] - b.p[i * 2 + 1]];
    area += b.p[i * 2] * b.p[j * 2 + 1] - b.p[j * 2] * b.p[i * 2 + 1];
    if (Math.hypot(dx, dz) > longest) {
      longest = Math.hypot(dx, dz);
      angle = Math.atan2(dz, dx);
    }
  }
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  let [u0, u1, v0, v1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (let i = 0; i < n; i++) {
    const u = (b.p[i * 2] * c + b.p[i * 2 + 1] * s) / 10;
    const v = (b.p[i * 2 + 1] * c - b.p[i * 2] * s) / 10;
    [u0, u1, v0, v1] = [Math.min(u0, u), Math.max(u1, u), Math.min(v0, v), Math.max(v1, v)];
  }
  const [length, width] = [u1 - u0, v1 - v0];
  if (Math.abs(area) / 200 < length * width * 0.88 || width < 8 || width > 19 || length < 14) return null;
  const hash = Math.abs(b.p[0] * 7 + b.p[1] * 3);
  const model = height > 17.5 ? 'block6' : hash % 3 === 0 ? 'block4' : 'block5';
  const section = height * { block4: 2, block5: 1.5, block6: 1.55 }[model];
  const count = Math.max(1, Math.round(length / section));
  if (length / count / section > 1.5 || length / count / section < 0.6) return null;
  // Half of the houses turn their entrances the other way.
  const turned = hash % 2 ? Math.PI : 0;
  const v = (v0 + v1) / 2;
  return {
    model,
    matrices: Array.from({ length: count }, (_, i) => {
      const u = u0 + ((i + 0.5) * length) / count;
      return new THREE.Matrix4().makeRotationY(-angle + turned).scale(new THREE.Vector3((length / count) * 1.001, height * 1.08, width * 1.06)).setPosition(u * c - v * s, 0, u * s + v * c);
    }),
  };
}

/** What one sees of a house from outside, decimetres of its square: of a photographed block the rectangle of its model, else its outline. */
export function seenOutline(b: Building): number[] {
  const stand = standIn(b);
  if (!stand) return b.p;
  const back = stand.matrices[0].clone().invert();
  const box = new THREE.Box2();
  for (const m of stand.matrices) for (const x of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) {
    const corner = new THREE.Vector3(x, 0, z).applyMatrix4(m).applyMatrix4(back);
    box.expandByPoint(new THREE.Vector2(corner.x, corner.z));
  }
  const { min, max } = box;
  return [[min.x, min.y], [max.x, min.y], [max.x, max.y], [min.x, max.y]].flatMap(([x, z]) => {
    const at = new THREE.Vector3(x, 0, z).applyMatrix4(stand.matrices[0]);
    return [at.x * 10, at.z * 10];
  });
}
