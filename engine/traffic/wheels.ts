import * as THREE from 'three';
import type { Axle } from '../models/axles.ts';
import type { Part } from '../models/many.ts';

// Wheels are one shape with the rest of a car: the video card turns them. Every corner knows its wheel, every car how far it has rolled and how
// its front wheels stand.

/** Most wheels a model has here. */
const MOST = 6;
/** Where the wheels of a model are: along, up and across, and whether they steer; the right one and the left one of every axle. */
export const hubsOf = (axles: Axle[]) => axles.flatMap(([x, y, , from, to], i) => [1, -1].map(side => new THREE.Vector4(x, y, (side * (from + to)) / 2, i ? 0 : 1)));

/**
 * Tells every triangle of a model which wheel it belongs to: one that lies inside of it from edge to edge. Wheels that stand turned in the file are
 * straightened. Returns how many triangles the wheels have.
 */
export function wheeled(geometries: THREE.BufferGeometry[], axles: Axle[]) {
  const hubs = hubsOf(axles), turned = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  let found = 0;
  for (const geometry of geometries) {
    const [p, n] = [geometry.getAttribute('position'), geometry.getAttribute('normal')], wheel = new Uint8Array(p.count);
    for (let i = 0; i + 2 < p.count; i += 3) {
      const k = hubs.findIndex((h, k) => {
        const axle = axles[k >> 1], reach = axle[2] * 1.04, half = (axle[4] - axle[3]) / 2 + 0.02, angle = ((axle[5] ?? 0) * Math.PI) / 180, cos = Math.cos(angle), sin = Math.sin(angle);
        for (let c = i; c < i + 3; c++) {
          const x = p.getX(c) - h.x, y = p.getY(c) - h.y, z = p.getZ(c) - h.z;
          if (Math.hypot(x * cos + z * sin, y) > reach || Math.abs(z * cos - x * sin) > half) return false;
        }
        return true;
      });
      if (k < 0) continue;
      found++;
      const askew = ((axles[k >> 1][5] ?? 0) * Math.PI) / 180;
      for (let c = i; c < i + 3; c++) {
        wheel[c] = k + 1;
        if (!askew) continue;
        const { x, y, z } = hubs[k], hub = new THREE.Vector3(x, y, z);
        turned.fromBufferAttribute(p, c).sub(hub).applyAxisAngle(up, askew).add(hub);
        p.setXYZ(c, turned.x, turned.y, turned.z);
        if (!n) continue;
        turned.fromBufferAttribute(n, c).applyAxisAngle(up, askew);
        n.setXYZ(c, turned.x, turned.y, turned.z);
      }
    }
    geometry.setAttribute('wheel', new THREE.BufferAttribute(wheel, 1));
  }
  return found;
}

const TURN = `
attribute float wheel;
attribute vec2 roll;
uniform vec4 hubs[${MOST}];
void spin(inout vec3 v, bool place) {
  if (wheel < 0.5) return;
  vec4 hub = hubs[int(wheel + 0.5) - 1];
  if (place) v -= hub.xyz;
  float c = cos(roll.x), s = sin(roll.x);
  // Rolling ahead the top goes forward.
  v.xy = vec2(c * v.x + s * v.y, c * v.y - s * v.x);
  float turn = roll.y * hub.w;
  c = cos(turn); s = sin(turn);
  v.xz = vec2(c * v.x - s * v.z, s * v.x + c * v.z);
  if (place) v += hub.xyz;
}`;
/** The same part with wheels that turn. \`roll\` of every car: how far its wheels have turned and how the front ones stand, radians. */
export function spinning(part: Part, axles: Axle[]): Part {
  const { material } = part, before = material.onBeforeCompile, key = material.customProgramCacheKey.bind(material);
  const hubs = hubsOf(axles);
  while (hubs.length < MOST) hubs.push(new THREE.Vector4());
  const name = key();
  material.customProgramCacheKey = () => `${name} wheels`;
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.uniforms.hubs = { value: hubs };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>${TURN}`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nspin(objectNormal, false);')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nspin(transformed, true);');
  };
  return part;
}
