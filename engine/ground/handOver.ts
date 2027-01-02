import * as THREE from 'three';
import { press } from '../models/press.ts';

/**
 * The one way by which shapes reach the video card. What nobody reads is left out, each corner is kept once, and once the card has the numbers
 * the page lets go of them: for a whole city the difference is hundreds of megabytes, more than a phone gives to a page.
 * `keep` are the numbers that somebody reads later, as a click looks for the wall it meets; what goes on changing stays too.
 * `seams`, see fit().
 */
export function handOver<T extends THREE.BufferGeometry>(geometry: T, { look, keep, seams }: { look?: THREE.Material | THREE.Material[]; keep?: string[]; seams?: number[] } = {}): T {
  return release(prepare(geometry, { places: !look || [look].flat().some(readsPlaces), seams }), keep);
}
/** The first half: the numbers as they will lie on the card. May be done in another thread. `places`: does the look ask where on a picture a corner lies? */
export function prepare<T extends THREE.BufferGeometry>(geometry: T, { places = true, seams }: { places?: boolean; seams?: number[] } = {}): T {
  if (!places) geometry.deleteAttribute('uv');
  squeeze(geometry);
  fit(geometry, seams);
  // How large it is must be known before its places are gone.
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  return geometry;
}
/** The second half: once the card has them, the page lets go. */
export function release<T extends THREE.BufferGeometry>(geometry: T, keep: string[] = []): T {
  for (const [name, numbers] of [...Object.entries(geometry.attributes), ['index', geometry.index] as const]) {
    if (!numbers || keep.includes(name) || !still(numbers)) continue;
    const store = numbers instanceof THREE.InterleavedBufferAttribute ? numbers.data : numbers as THREE.BufferAttribute;
    store.onUpload(() => {
      const { array } = store;
      store.array = array.slice(0, 0);
      if (OWN.has(array.buffer)) discard(array);
    });
  }
  return geometry;
}
/** Lists of numbers that belong to one shape only. */
const OWN = new WeakSet<ArrayBufferLike>();
export function own<T extends THREE.TypedArray>(array: T) {
  OWN.add(array.buffer);
  return array;
}
/** Gives the room of these numbers back at once. Left to itself a browser tidies up late: two hundred megabytes of them lay about while one drove, and a phone counts those too. */
export const discard = (array: THREE.TypedArray) => void (array.buffer as ArrayBuffer & { transfer?(size: number): ArrayBuffer }).transfer?.(0);

/** What a click on a wall and the look through a famous place need: where its corners are and how they make triangles. */
export const PICKED = ['position', 'index'];
/** Walls: also the years and the evening hours, which are written anew. */
export const WALLS = [...PICKED, 'when'];

type Numbers = THREE.BufferAttribute | THREE.InterleavedBufferAttribute | THREE.GLBufferAttribute;
/** Written once and the same for every copy of the shape. */
const still = (a: Numbers): a is THREE.BufferAttribute | THREE.InterleavedBufferAttribute =>
  a instanceof THREE.InterleavedBufferAttribute ? a.data.usage === THREE.StaticDrawUsage && !(a.data instanceof THREE.InstancedInterleavedBuffer)
    : a instanceof THREE.BufferAttribute && !(a instanceof THREE.InstancedBufferAttribute) && a.usage === THREE.StaticDrawUsage;

/**
 * Does this look ask where on a picture a corner lies? One that has no picture does not, unless it is drawn in a way of its own: then it says so
 * itself by `userData.places`, as does one that gets its picture later.
 */
export const readsPlaces = (m: THREE.Material) => {
  const ownWay = m instanceof THREE.ShaderMaterial || m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile;
  return ((m.userData.places as boolean | undefined) ?? ownWay) || Object.values(m).some(v => v instanceof THREE.Texture);
};

/**
 * Directions and colours come as numbers of four bytes, of which the eye sees one or two: a direction is kept to a six-hundredth of a degree, a
 * colour to one step of 255, as the walls of the city have them. Colours brighter than white stay as they are.
 */
export function squeeze(geometry: THREE.BufferGeometry) {
  const { normal, color } = geometry.attributes, plain = (a: unknown): a is THREE.BufferAttribute => a instanceof THREE.BufferAttribute && still(a) && a.array instanceof Float32Array && !a.normalized;
  if (plain(normal)) {
    const { array } = normal, short = new Int16Array(array.length);
    for (let i = 0; i < short.length; i++) short[i] = Math.round(Math.max(-1, Math.min(1, array[i])) * 32767);
    geometry.setAttribute('normal', new THREE.BufferAttribute(short, 3, true));
  }
  if (plain(color)) {
    const { array } = color, bytes = new Uint8Array(array.length);
    let i = 0;
    for (; i < bytes.length && array[i] >= 0 && array[i] <= 1; i++) bytes[i] = Math.round(array[i] * 255);
    if (i === bytes.length) geometry.setAttribute('color', new THREE.BufferAttribute(bytes, color.itemSize, true));
  }
  return geometry;
}

/**
 * Lays the numbers out as the video card takes them. A point of a shape steps on by whole fours of bytes: of other steps the cards of Apple, all
 * iPhones among them, silently make a second copy. And a point that several triangles share is kept once, which is a third less for a wall and
 * much less for a dome.
 * `seams` are the first points of things that change by themselves, as the houses of a square do: they share nothing with each other, and the
 * list is moved to where they begin now. Corner number i of the shape is point `index.getX(i)` afterwards.
 */
export function fit(geometry: THREE.BufferGeometry, seams?: number[]) {
  const all = Object.entries(geometry.attributes), { count } = geometry.getAttribute('position');
  if (geometry.index || count < 6 || !all.every(([, a]) => a instanceof THREE.BufferAttribute && still(a) && a.count === count)) {
    for (const [name, a] of all) if (a instanceof THREE.BufferAttribute && still(a) && (a.itemSize * a.array.BYTES_PER_ELEMENT) % 4) geometry.setAttribute(name, evenly(a));
    return geometry;
  }
  // Every point as one row of whole numbers of four bytes: from which list each comes, how far apart they lie there, and where the first is.
  const parts = all.map(([name, a]) => { const even = evenly(a as THREE.BufferAttribute); return { name, a: even, array: even instanceof THREE.InterleavedBufferAttribute ? even.data.array : even.array }; });
  const [from, apart, first]: [Uint32Array[], number[], number[]] = [[], [], []];
  for (const { array } of parts) {
    const step = array.byteLength / 4 / count, words = new Uint32Array(array.buffer, array.byteOffset, count * step);
    // Less than nothing is nothing, or a corner would differ from itself.
    if (array instanceof Float32Array) for (let i = 0; i < words.length; i++) if (words[i] === 0x80000000) words[i] = 0;
    for (let k = 0; k < step; k++) { from.push(words); apart.push(step); first.push(k); }
  }
  const wide = from.length, rows = new Uint32Array((count + 1) * wide), index = new Uint32Array(count);
  let points = 0, begins = 0, next = 0;
  LATELY.fill(-1);
  for (let i = 0; i < count; i++) {
    for (; seams && i === seams[next]; next++) seams[next] = begins = points;
    // It is written down after the last one, and stays there if it is new.
    const row = points * wide;
    let hash = 0;
    for (let k = 0; k < wide; k++) {
      const word = rows[row + k] = from[k][i * apart[k] + first[k]];
      hash = Math.imul(hash ^ word ^ (hash >>> 15), 0x9e3779b1);
    }
    // Triangles that share a corner mostly follow each other: to look among the last few thousand is enough, and ten times as fast.
    const at = (hash >>> 20) ^ (hash & 4095), point = LATELY[at];
    let k = point < begins ? -1 : 0;
    if (k === 0) while (k < wide && rows[point * wide + k] === rows[row + k]) k++;
    if (k === wide) index[i] = point;
    else LATELY[at] = index[i] = points++;
  }
  for (; seams && next < seams.length; next++) seams[next] = points;
  let begin = 0;
  for (const { name, a, array } of parts) {
    const step = array.byteLength / 4 / count, words = new Uint32Array(points * step);
    for (let i = 0, at = begin, to = 0; i < points; i++, at += wide) for (let k = 0; k < step; k++) words[to++] = rows[at + k];
    begin += step;
    const mine = own(new (array.constructor as Float32ArrayConstructor)(words.buffer));
    geometry.setAttribute(name, a instanceof THREE.InterleavedBufferAttribute ? new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(mine, a.data.stride), a.itemSize, 0, a.normalized) : new THREE.BufferAttribute(mine, a.itemSize, a.normalized));
  }
  // The very last number of two bytes means to the card that the figure begins anew.
  discard(rows);
  return geometry.setIndex(new THREE.BufferAttribute(own(points < 65_536 ? Uint16Array.from(index) : index), 1));
}
const LATELY = new Int32Array(4096);
/** The same numbers with room after every point, up to a whole four of bytes. */
function evenly(a: THREE.BufferAttribute) {
  const { array, itemSize, count, normalized } = a, per = array.BYTES_PER_ELEMENT, step = (Math.ceil((itemSize * per) / 4) * 4) / per;
  if (step === itemSize) return a;
  const wide = own(new (array.constructor as Uint8ArrayConstructor)(count * step));
  if (itemSize === 3) for (let from = 0, to = 0; from < count * 3; from += 3, to += step) {
    wide[to] = array[from];
    wide[to + 1] = array[from + 1];
    wide[to + 2] = array[from + 2];
  } else for (let i = 0, from = 0, to = 0; i < count; i++, to += step) for (let k = 0; k < itemSize; k++) wide[to + k] = array[from++];
  return new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(wide, step), itemSize, 0, normalized);
}
/** Writes one of the numbers of a run of points anew. */
export function write(a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, which: number, value: number, from: number, to = a.count) {
  for (let i = from; i < to; i++) a.setComponent(i, which, value);
  a.needsUpdate = true;
}

/** Who still has to get each picture. */
const waiting = new WeakMap<THREE.Texture['source'], Set<THREE.Texture>>();
/** Once the card has a picture, the page lets go of its own copy. One that several looks share goes when all of them have it. */
export function share(...textures: THREE.Texture[]) {
  for (const texture of textures) {
    (waiting.get(texture.source) ?? waiting.set(texture.source, new Set()).get(texture.source)!).add(texture);
    texture.onUpdate = () => dismiss(texture);
  }
}
/**
 * Pictures that nobody paints anew: walls, boards, the skins of models. They do not wait until somebody looks at them: as soon as the city stands
 * they go to the card one by one and are pressed there, see models/press.ts. A page full of painted sheets is a quarter of a gigabyte.
 */
export function handOverPictures<T extends THREE.Texture>(...textures: T[]) {
  share(...textures);
  for (const texture of textures) void press(texture);
  return textures[0];
}
/** This one has its picture, or will never ask for it. */
export function dismiss(texture: THREE.Texture) {
  const { source } = texture, those = waiting.get(source), picture: unknown = source.data;
  texture.onUpdate = null;
  if (!those?.delete(texture) || those.size) return;
  if (typeof ImageBitmap !== 'undefined' && picture instanceof ImageBitmap) picture.close();
  else if (typeof HTMLCanvasElement !== 'undefined' && picture instanceof HTMLCanvasElement) picture.width = picture.height = 0;
}
