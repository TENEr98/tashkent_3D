import * as THREE from 'three';

/**
 * A shape that the video card has got is not kept a second time: for a whole city those copies are hundreds of megabytes, more than a phone
 * gives to a page. `keep` are the numbers that somebody reads later, as a click looks for the wall it meets. What goes on changing stays too.
 */
export function handOver<T extends THREE.BufferGeometry>(geometry: T, keep: string[] = []): T {
  squeeze(geometry);
  // How large it is must be known before its places are gone.
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  for (const [name, numbers] of [...Object.entries(geometry.attributes), ['index', geometry.index] as const]) {
    if (!(numbers instanceof THREE.BufferAttribute) || numbers instanceof THREE.InstancedBufferAttribute || numbers.usage !== THREE.StaticDrawUsage || keep.includes(name)) continue;
    numbers.onUpload(() => { numbers.array = numbers.array.slice(0, 0); });
  }
  return geometry;
}
/** What a click on a wall and the look through a famous place need: where its corners are and how they make triangles. */
export const PICKED = ['position', 'index'];
/** Walls: also the years and the evening hours, which are written anew. */
export const WALLS = [...PICKED, 'year', 'shut'];

/**
 * Directions and colours come as numbers of four bytes, of which the eye sees one or two: a direction is kept to a six-hundredth of a degree, a
 * colour to one step of 255, as the walls of the city have them. Colours brighter than white stay as they are.
 */
export function squeeze(geometry: THREE.BufferGeometry) {
  const { normal, color } = geometry.attributes, plain = (a: unknown): a is THREE.BufferAttribute => a instanceof THREE.BufferAttribute && !(a instanceof THREE.InstancedBufferAttribute) && a.array instanceof Float32Array && !a.normalized && a.usage === THREE.StaticDrawUsage;
  if (plain(normal)) geometry.setAttribute('normal', new THREE.BufferAttribute(Int16Array.from(normal.array, v => Math.round(Math.max(-1, Math.min(1, v)) * 32767)), 3, true));
  if (plain(color) && color.array.every(v => v >= 0 && v <= 1)) geometry.setAttribute('color', new THREE.BufferAttribute(Uint8Array.from(color.array, v => Math.round(v * 255)), color.itemSize, true));
  return geometry;
}
