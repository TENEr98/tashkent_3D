import { readFileSync } from 'node:fs';
import * as THREE from 'three';

/** For tests, where there is no browser: nodes, shapes, names of materials and extras of a .glb, without its pictures. */
export function sceneOf(file: string | URL) {
  const glb = readFileSync(file), size = glb.readUInt32LE(12), json = JSON.parse(glb.subarray(20, 20 + size).toString());
  const data = new DataView(glb.buffer, glb.byteOffset + 28 + size);
  const read = (number: number) => {
    const a = json.accessors[number], view = json.bufferViews[a.bufferView];
    const [bytes, get, most] = ({ 5120: [1, 'getInt8', 127], 5121: [1, 'getUint8', 255], 5122: [2, 'getInt16', 32767], 5123: [2, 'getUint16', 65535], 5125: [4, 'getUint32', 1], 5126: [4, 'getFloat32', 1] } as const)[a.componentType as 5126];
    const width = ({ SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 } as Record<string, number>)[a.type], start = (view.byteOffset ?? 0) + (a.byteOffset ?? 0);
    return Array.from({ length: a.count * width }, (_, i) => {
      const value = data[get](start + Math.floor(i / width) * (view.byteStride ?? width * bytes) + (i % width) * bytes, true);
      return a.normalized ? Math.max(-1, value / most) : value;
    });
  };
  const node = (number: number): THREE.Object3D => {
    const { name = '', mesh, children = [], matrix, translation, rotation, scale, extras = {} } = json.nodes[number], group = Object.assign(new THREE.Group(), { name, userData: extras });
    if (matrix) group.applyMatrix4(new THREE.Matrix4().fromArray(matrix));
    if (translation) group.position.fromArray(translation);
    if (rotation) group.quaternion.fromArray(rotation);
    if (scale) group.scale.fromArray(scale);
    if (mesh !== undefined) for (const p of json.meshes[mesh].primitives) {
      const shape = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(read(p.attributes.POSITION), 3));
      if (p.indices !== undefined) shape.setIndex(read(p.indices));
      group.add(new THREE.Mesh(shape, Object.assign(new THREE.MeshStandardMaterial(), { name: json.materials?.[p.material]?.name ?? '' })));
    }
    return group.add(...children.map(node));
  };
  return { scene: new THREE.Scene().add(...json.scenes[json.scene ?? 0].nodes.map(node)), bytes: glb.length };
}
