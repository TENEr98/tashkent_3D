import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { SOURCES } from '../../engine/models/assets.ts';
import { makeBus, PLAIN } from '../../engine/models/bus.ts';

/** For tests: the triangles of a model of frontend/public/models that faces +x, fitted as loadModel in assets.ts fits them. */
export function triangles(name: string, length: number) {
  if (name === 'bus') return makeBus(PLAIN).flatMap(({ geometry }) => Array.from(geometry.getAttribute('position').array));
  const glb = readFileSync(new URL(`../../frontend/public/models/${SOURCES[name as keyof typeof SOURCES].folder}/${name}.glb`, import.meta.url));
  const size = glb.readUInt32LE(12);
  const json = JSON.parse(glb.subarray(20, 20 + size).toString());
  const data = new DataView(glb.buffer, glb.byteOffset + 28 + size);
  const read = (number: number) => {
    const a = json.accessors[number];
    const view = json.bufferViews[a.bufferView];
    const [bytes, get] = ({ 5121: [1, 'getUint8'], 5123: [2, 'getUint16'], 5125: [4, 'getUint32'], 5126: [4, 'getFloat32'] } as const)[a.componentType as 5126];
    const width = a.type === 'VEC3' ? 3 : 1;
    const start = (view.byteOffset ?? 0) + (a.byteOffset ?? 0);
    return Array.from({ length: a.count * width }, (_, i) => data[get](start + Math.floor(i / width) * (view.byteStride ?? width * bytes) + (i % width) * bytes, true));
  };
  const points: THREE.Vector3[] = [];
  const { askew = 0, aside = 0 } = SOURCES[name as keyof typeof SOURCES] as { askew?: number; aside?: number };
  const turn = new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(askew));
  for (const node of json.nodes) {
    const place = new THREE.Matrix4().compose(new THREE.Vector3(...(node.translation ?? [0, 0, 0]) as [number, number, number]), new THREE.Quaternion(...(node.rotation ?? [0, 0, 0, 1]) as [number, number, number, number]), new THREE.Vector3(...(node.scale ?? [1, 1, 1]) as [number, number, number]));
    for (const p of json.meshes[node.mesh].primitives) {
      if (/^(Rack|Visors|Shades)$/.test(json.materials[p.material].name)) continue;
      const position = read(p.attributes.POSITION);
      for (const i of read(p.indices)) points.push(new THREE.Vector3().fromArray(position, i * 3).applyMatrix4(place).applyMatrix4(turn));
    }
  }
  const box = new THREE.Box3().setFromPoints(points);
  const centre = box.getCenter(new THREE.Vector3());
  const scale = length / (box.max.x - box.min.x);
  return points.flatMap(p => p.sub(new THREE.Vector3(centre.x, box.min.y, centre.z + aside / scale)).multiplyScalar(scale).toArray());
}
