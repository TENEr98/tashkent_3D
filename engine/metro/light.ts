import * as THREE from 'three';
import { SkinMaterial } from './skin.ts';

// The light of a station was worked out beforehand, ray by ray, and lies in a small file of its own: for every corner of every shape how
// much light falls there, of what colour, and from where. The shapes are built by the same code as then, so that they only have to be counted.

const MARK = 0x54455653;
/** Everything that is lit so, always in the same order. */
export function lit(scene: THREE.Object3D) {
  const found: THREE.Mesh<THREE.BufferGeometry, SkinMaterial>[] = [];
  for (const name of ['hall', 'bay', 'up_1', 'up_2']) scene.getObjectByName(name)?.traverse(o => { if (o instanceof THREE.Mesh && o.material instanceof SkinMaterial) found.push(o as THREE.Mesh<THREE.BufferGeometry, SkinMaterial>); });
  return found;
}

/** `light`: three numbers a corner, 1 is what makes white stone white; `lead`: the way most of it comes from, three more. */
export function pack(counts: number[], light: Float32Array, lead: Float32Array) {
  const all = light.length / 3, sorted = Float32Array.from({ length: all }, (_, i) => Math.max(light[i * 3], light[i * 3 + 1], light[i * 3 + 2])).sort(), bright = sorted[Math.floor(all * 0.998)] || 1;
  const head = new DataView(new ArrayBuffer(12 + counts.length * 4)), body = new Uint8Array(all * 6);
  [MARK, 0, counts.length, ...counts].forEach((v, i) => head.setUint32(i * 4, v, true));
  head.setFloat32(4, bright, true);
  // Green, what red and blue have more or less than it, and the way of the light in steps of a thirtieth; of everything only how it differs
  // from the corner before: a file of almost nothing but small numbers can be packed to half its size.
  const [now, was] = [new Uint8Array(6), new Uint8Array(6)];
  for (let i = 0; i < all; i++) {
    const [r, g, b] = [0, 1, 2].map(k => Math.round(Math.sqrt(Math.min(1, Math.max(0, light[i * 3 + k]) / bright)) * 255));
    now.set([g, r - g, b - g, ...[0, 1, 2].map(k => Math.round(THREE.MathUtils.clamp(lead[i * 3 + k], -1, 1) * 31))]);
    for (let k = 0; k < 6; k++) body[k * all + i] = now[k] - was[k];
    was.set(now);
  }
  const out = new Uint8Array(head.byteLength + body.length);
  out.set(new Uint8Array(head.buffer));
  out.set(body, head.byteLength);
  return out;
}

/** The light of a station from its address. */
export async function fetchLight(url: string) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return new Response(r.body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

/** Puts the light onto a station. What is wrong, in words, or null. */
export function shine(scene: THREE.Object3D, file: ArrayBuffer): string | null {
  const view = new DataView(file), meshes = lit(scene);
  if (file.byteLength < 12 || view.getUint32(0, true) !== MARK) return 'это не файл света';
  const counts = Array.from({ length: view.getUint32(8, true) }, (_, i) => view.getUint32(12 + i * 4, true)), now = meshes.map(m => m.geometry.getAttribute('position').count);
  if (counts.join() !== now.join()) return `свет посчитан для другой формы станции: было ${counts.join(', ')}, стало ${now.join(', ')}`;
  const all = counts.reduce((a, b) => a + b, 0), body = new Uint8Array(file, 12 + counts.length * 4);
  let from = 0;
  // Bytes that go round after 255: nothing is lost by cutting the differences to one.
  const at = new Uint8Array(6);
  for (const { geometry } of meshes) {
    const { count } = geometry.getAttribute('position'), [light, lead] = [new Uint8Array(count * 3), new Int8Array(count * 3)];
    for (let i = 0; i < count; i++) {
      for (let k = 0; k < 6; k++) at[k] += body[k * all + from + i];
      light.set([at[0] + at[1], at[0], at[0] + at[2]], i * 3);
      lead.set([at[3] * 4, at[4] * 4, at[5] * 4], i * 3);
    }
    geometry.setAttribute('light', new THREE.BufferAttribute(light, 3, true)).setAttribute('lead', new THREE.BufferAttribute(lead, 3, true));
    from += count;
  }
  (scene.userData as { bright: { value: number } }).bright.value = view.getFloat32(4, true);
  return null;
}
