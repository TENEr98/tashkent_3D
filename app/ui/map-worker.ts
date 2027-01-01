// Paints the map in a thread of its own, piece by piece: reading a square kilometre and painting it would hold up the city.
import { type Cell, CELL, cellKey, cellOrigin } from '../../engine/types.ts';
import type { NamedStreets } from '../../engine/ground/names.ts';

/** Pixels along one side of a piece. */
export const SIDE = 512;
/** Level 0 has one pixel for a metre, every next one twice as many. From here on a piece shows houses, yards and every lane. */
const CLOSE = -1;

interface Thing { p: ArrayLike<number>; w: number; box: [x0: number, z0: number, x1: number, z1: number] }
type Layer = 'green' | 'pitch' | 'water' | 'stream' | 'plaza' | 'house' | 'path' | 'rail' | 'runway' | 'lane' | 'street' | 'avenue' | 'tree';
type Sheet = Partial<Record<Layer, Thing[]>>;

const LAND = '#14323b';
/** In the order they are painted: areas have only a colour, lines also the least width in pixels. */
const LOOK: [Layer, colour: string, least?: number][] = [
  ['green', '#1f5546'], ['pitch', '#2c6c54'], ['water', '#1d6a93'], ['stream', '#1d6a93', 1], ['plaza', '#21444d'], ['tree', '#2f7355', 1], ['path', '#35565f', 0.8], ['house', '#2d505a'],
  ['rail', '#6d8790', 0.8], ['runway', '#4b6a73', 1], ['lane', '#5c7f88', 0.7], ['street', '#7c9ca4', 1], ['avenue', '#f0dcae', 1.3],
];
const LINES = new Set<Layer>(['stream', 'path', 'rail', 'runway', 'lane', 'street', 'avenue']);

const box = (p: ArrayLike<number>, w = 0): Thing['box'] => {
  const b: Thing['box'] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < p.length; i += 2) [b[0], b[1], b[2], b[3]] = [Math.min(b[0], p[i]), Math.min(b[1], p[i + 1]), Math.max(b[2], p[i]), Math.max(b[3], p[i + 1])];
  return [b[0] - w, b[1] - w, b[2] + w, b[3] + w];
};
/** What a square kilometre has, in metres of the city. */
function read(cell: Partial<Cell>, [x, z]: readonly [number, number], into: Sheet) {
  const put = (layer: Layer, points: ArrayLike<number>, width = 0) => {
    const p = Float32Array.from(points, (v, i) => v / 10 + (i % 2 ? z : x)), w = width / 10;
    (into[layer] ??= []).push({ p, w, box: box(p, w) });
  };
  for (const a of cell.areas ?? []) put(a.k === 'green' || a.k === 'water' || a.k === 'pitch' ? a.k : 'plaza', a.p);
  for (const { p, w } of cell.waterways ?? []) put('stream', p, w);
  for (const b of cell.buildings ?? []) put('house', b.p);
  for (const r of cell.roads ?? []) put(r.c === 1 ? 'avenue' : r.c === 2 ? 'rail' : r.c === 4 ? 'runway' : r.c === 3 ? 'path' : r.w < 45 ? 'lane' : 'street', r.p, r.w);
  if (cell.trees?.length) put('tree', cell.trees);
}

let base = '';
const json = async <T>(file: string) => {
  const res = await fetch(`${base}city/${file}.json`);
  if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
  return res.json() as Promise<T>;
};
/** Avenues, railways, parks, water and large houses of the whole city. */
let whole: Promise<{ sheet: Sheet; cells: Set<string> }> | undefined;
/** The streets that have a name: from high above there is no need for the others. */
let named: Promise<Sheet> | undefined;
const near = new Map<string, Promise<Sheet>>();
const overview = () => (whole ??= json<Record<string, Cell>>('overview').then(all => {
  const sheet: Sheet = {};
  for (const [key, cell] of Object.entries(all)) read(cell, cellOrigin(key), sheet);
  return { sheet, cells: new Set(Object.keys(all)) };
}));
const streets = () => (named ??= json<NamedStreets>('street-names').then(({ lines }) => {
  const sheet: Sheet = {};
  for (const [, rank, ...p] of lines) {
    if (!rank) continue;
    for (let i = 2; i < p.length; i++) p[i] += p[i - 2];
    (sheet[rank > 1 ? 'street' : 'lane'] ??= []).push({ p, w: rank > 1 ? 8 : 5, box: box(p, 8) });
  }
  return sheet;
}));
function square(key: string) {
  let found = near.get(key);
  if (!found) {
    found = json<Cell>(key).then(cell => { const sheet: Sheet = {}; read(cell, cellOrigin(key), sheet); return sheet; });
    found.catch(() => near.delete(key));
  }
  // The one used last stays longest.
  near.delete(key);
  near.set(key, found);
  if (near.size > 30) near.delete(near.keys().next().value!);
  return found;
}

async function paint(level: number, i: number, j: number) {
  const scale = 2 ** level, side = SIDE / scale, [x, z] = [i * side, j * side];
  const { sheet, cells } = await overview(), sheets = [sheet];
  if (level < CLOSE) sheets.push(await streets());
  else {
    // Streets reach out of the square they are kept in.
    const keys = new Set<string>();
    for (let a = x - 450; a <= x + side + CELL; a += CELL) for (let b = z - 450; b <= z + side + CELL; b += CELL) {
      const key = cellKey(Math.min(a, x + side + 450), Math.min(b, z + side + 450));
      if (cells.has(key)) keys.add(key);
    }
    sheets.push(...await Promise.all([...keys].map(square)));
  }
  const canvas = new OffscreenCanvas(SIDE, SIDE), c = canvas.getContext('2d')!;
  c.fillStyle = LAND;
  c.fillRect(0, 0, SIDE, SIDE);
  c.setTransform(scale, 0, 0, scale, -x * scale, -z * scale);
  [c.lineJoin, c.lineCap] = ['round', 'round'];
  for (const [layer, colour, least = 0] of LOOK) {
    if (layer === 'house' && level < -3) continue;
    const widths = new Map<number, Path2D>(), areas = new Path2D();
    for (const { p, w, box: [x0, z0, x1, z1] } of sheets.flatMap(s => s[layer] ?? [])) {
      if (x1 < x || z1 < z || x0 > x + side || z0 > z + side) continue;
      if (layer === 'tree') {
        for (let k = 0; k < p.length; k += 2) if (p[k] > x - 3 && p[k] < x + side + 3 && p[k + 1] > z - 3 && p[k + 1] < z + side + 3) { areas.moveTo(p[k] + 2.2, p[k + 1]); areas.arc(p[k], p[k + 1], 2.2, 0, 7); }
        continue;
      }
      const width = Math.max(w, least / scale), path = LINES.has(layer) ? widths.get(width) ?? new Path2D() : areas;
      path.moveTo(p[0], p[1]);
      for (let k = 2; k < p.length; k += 2) path.lineTo(p[k], p[k + 1]);
      if (path === areas) path.closePath();
      else widths.set(width, path);
    }
    c.fillStyle = c.strokeStyle = colour;
    c.fill(areas);
    for (const [width, path] of widths) { c.lineWidth = width; c.stroke(path); }
  }
  return canvas.transferToImageBitmap();
}

if (typeof document === 'undefined' && typeof self !== 'undefined') {
  // One after another, and what was asked for last comes first: the visitor has moved on.
  const wanted: { id: string; at: [number, number, number] }[] = [];
  let busy = false;
  self.onmessage = async ({ data }) => {
    if (data.base !== undefined) { base = data.base; return; }
    wanted.push(data);
    if (busy) return;
    busy = true;
    for (let next = wanted.pop(); next; next = wanted.pop()) {
      const { id, at } = next;
      await paint(...at).then(image => self.postMessage({ id, image }, { transfer: [image] }), error => self.postMessage({ id, error: String(error) }));
    }
    busy = false;
  };
}
