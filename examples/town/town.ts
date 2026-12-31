// A made-up town in the format of engine/types.ts: streets every 250 metres, blocks of flats, little houses with gardens and a park.
// A real city is made from a map in the same format, see scripts/build-city.ts.
import * as THREE from 'three';
import { type Building, type Cell, cellKey, cellOrigin, type City, Kind, type Landmark, type Road } from '../../engine/index.ts';

const [HALF, STEP] = [750, 250];
const LINES = Array.from({ length: (HALF * 2) / STEP + 1 }, (_, i) => i * STEP - HALF);
/** The two streets through the middle are avenues, 16 metres wide; the others have 8. */
const width = (line: number) => (line ? 8 : 16);

type Lists = Pick<Cell, 'buildings' | 'roads' | 'areas' | 'trees' | 'lamps' | 'pavements' | 'crossings' | 'parked'>;
const cells: Record<string, Lists> = {};
/** The square that holds this place, and its way of writing coordinates: decimetres from its corner. */
function square(x: number, z: number) {
  const key = cellKey(x, z);
  const [ox, oz] = cellOrigin(key);
  return { cell: (cells[key] ??= { buildings: [], roads: [], areas: [], trees: [], lamps: [], pavements: [], crossings: [], parked: [] }), dm: (...xz: number[]) => xz.map((v, i) => Math.round((v - (i % 2 ? oz : ox)) * 10)) };
}
const box = (x: number, z: number, l: number, w: number) => [x - l / 2, z - w / 2, x + l / 2, z - w / 2, x + l / 2, z + w / 2, x - l / 2, z + w / 2];
function house(x: number, z: number, l: number, w: number, floors: number, more: Partial<Building> = {}) {
  const { cell, dm } = square(x, z);
  cell.buildings.push({ p: dm(...box(x, z, l, w)), h: floors * 31, l: floors, k: floors > 3 ? Kind.block : Kind.house, ...more });
}
/** Always the same luck, so the town is the same on every visit. */
let seed = 7;
const luck = () => (seed = (seed * 48271) % 2147483647) / 2147483647;

// Streets: one line with a point at every crossing. Turned over, `along` and `across` make the other direction.
for (const turned of [false, true]) for (const line of LINES) {
  const at = (along: number, across: number) => (turned ? [across, along] : [along, across]);
  const { cell, dm } = square(...(at(-1, line) as [number, number]));
  cell.roads.push({ p: dm(...LINES.flatMap(v => at(v, line))), w: width(line) * 10, c: line ? 0 : 1, s: 1 } satisfies Road);
  for (const from of LINES.slice(0, -1)) for (const side of [-1, 1]) {
    const edge = line + side * (width(line) / 2);
    const here = square(...(at(from + STEP / 2, edge) as [number, number]));
    here.cell.pavements.push(here.dm(...at(from + 14, edge + side * 1.6), ...at(from + STEP - 14, edge + side * 1.6)));
    for (let v = from + 25; v < from + STEP - 10; v += 14) here.cell.trees.push(...here.dm(...at(v, edge + side * 6)));
    for (let v = from + 30; v < from + STEP; v += 42) here.cell.lamps.push(...here.dm(...at(v, edge + side * 0.6)), turned ? (side > 0 ? 180 : 0) : side > 0 ? -90 : 90);
    const [x, z] = at(from + 11, line);
    if (side > 0) here.cell.crossings.push(...square(x, z).dm(x, z), turned ? 90 : 0, width(line) * 10);
  }
}

// Blocks between the streets.
for (const left of LINES.slice(0, -1)) for (const top of LINES.slice(0, -1)) {
  const [x, z] = [left + STEP / 2, top + STEP / 2];
  const { cell, dm } = square(x, z);
  cell.areas.push({ k: 'green', p: dm(...box(x, z, STEP - 26, STEP - 26)) });
  const path = (...xz: number[]) => cell.roads.push({ p: dm(...xz), w: 30, c: 3 });
  if (x === STEP / 2 && z === STEP / 2) {
    for (let i = 0; i < 140; i++) cell.trees.push(...dm(x + (luck() - 0.5) * 200, z + (luck() - 0.5) * 200));
    path(left + 9, z, x, z, left + STEP - 9, z);
    path(x, top + 9, x, z, x, top + STEP - 9);
  } else if (Math.hypot(x, z) < 480) {
    const floors = [4, 5, 9][Math.floor(luck() * 3)];
    for (const side of [-1, 1]) {
      house(x, z + side * 82, 130, 13, floors);
      house(x + side * 88, z, 13, 90, floors, { n: side > 0 && luck() < 0.4 ? 'Магазин' : undefined });
    }
    for (let i = 0; i < 9; i++) cell.parked.push(...dm(x - 50 + i * 11, z + 58), 90);
    // Paths past the doors and out to the pavements: people go only where there is a way.
    path(...box(x, z, 144, 132), x - 72, z - 66);
    for (const side of [-1, 1]) for (const end of [-1, 1]) path(x + side * 72, z + end * 66, x + side * 72, z + end * (STEP / 2 - 9));
  } else for (let j = -2; j <= 2; j++) {
    path(left + 9, z + j * 42 - 9, left + STEP - 9, z + j * 42 - 9);
    for (let i = -2; i <= 2; i++) if (luck() < 0.85) {
      house(x + i * 42, z + j * 42, 9 + luck() * 5, 8 + luck() * 3, 1);
      cell.trees.push(...dm(x + i * 42 + 12, z + j * 42 + 10));
    }
  }
}

/** A place built by hand: a shape in metres, what is known of it, and how much room it needs. */
export const tower: Landmark = {
  name: 'Часовая башня',
  about: 'Стоит посреди парка и видна отовсюду.',
  clear: [[125, 125, 14]],
  face: [0, 1],
  build() {
    const group = new THREE.Group();
    const add = (shape: THREE.BufferGeometry, color: string, y: number) => {
      const mesh = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ color, roughness: 0.8 }));
      mesh.position.set(125, y, 125);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    };
    add(new THREE.BoxGeometry(12, 1, 12), '#b9b4aa', 0.5);
    add(new THREE.BoxGeometry(6, 26, 6), '#d8c7a4', 14);
    add(new THREE.BoxGeometry(7, 5, 7), '#efe6d2', 29.5);
    add(new THREE.ConeGeometry(5.6, 8, 4).rotateY(Math.PI / 4), '#8c3b2e', 36);
    return group;
  },
};

// From afar one sees the streets and the big houses, up close everything. No file repeats what the other has.
const big = (b: Building) => b.k !== Kind.house;
export const files: Record<string, unknown> = {
  'index.json': { cells: Object.keys(cells), years: {} },
  'overview.json': Object.fromEntries(Object.entries(cells).map(([key, c]) => [key, { buildings: c.buildings.filter(big), roads: c.roads.filter(r => r.c < 3) }])),
  ...Object.fromEntries(Object.entries(cells).map(([key, c]) => [`${key}.json`, { ...c, buildings: c.buildings.filter(b => !big(b)), roads: c.roads.filter(r => r.c === 3) }])),
  'transport.json': {
    things: { bench: [112, 131, 0, 10, 138, 131, 0, 10, 112, 119, 180, 10, 138, 119, 180, 10] },
    buses: [{ ref: '1', p: LINES.flatMap(v => [v * 10, 0]), stops: [-600, 0, -100, 0, 400, 0] }],
    busStops: [-600, 10, -90, -100, 10, -90, 400, 10, -90],
  },
  'sites.json': [],
  'marks.json': {},
  'search.json': [['Парк', 125, 125]],
  'parks.json': { parks: [], pools: [], slides: [], towers: [], coasters: [], rails: [], props: {}, signs: [] },
};

export const town: City = {
  name: 'Городок',
  at: { lat: 43, lon: 44, zone: 3 },
  // Any source will do: files made from a map, a server, or, as here, a few objects made on the spot.
  load: async <T>(file: string) => files[file] as T,
  landmarks: [tower],
};
