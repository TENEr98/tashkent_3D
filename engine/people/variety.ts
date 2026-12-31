import * as THREE from 'three';

/**
 * Small differences between copies of one car, by its number, so that the same car always looks the same.
 * scripts/models/car_kit.py names the parts: Plate, Glass, Body, and what only some cars have: Rack, Shades and Visors.
 */
const OPTIONS = ['Rack', 'Shades', 'Visors'];

/** Six independent digits from 0 to 15 in one number that a shader still holds exactly. */
export const marks = (number: number) => {
  let h = Math.imul(Math.abs(Math.round(number)) + 1, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  return (h ^ (h >>> 13)) & 0xffffff;
};
/** Which digit speaks of what. */
const digit = (place: number) => `mod(floor(carMarks / ${16 ** place}.0), 16.0)`;

const LOOKS: Record<string, { vertex: string; vary?: string; fragment?: [string, string] }> = {
  // Sixteen number plates in one picture, two in a row.
  Plate: { vertex: `vMapUv += vec2(mod(${digit(0)}, 2.0) / 2.0, -floor(${digit(0)} / 2.0) / 8.0);` },
  // Every fourth has dark film on its windows; the clear glass of the lamps, the right half of the picture, stays clear.
  Glass: {
    vary: 'varying float vFilm;',
    vertex: `vFilm = uv.x < 0.5 && ${digit(1)} < 4.0 ? 0.62 : 0.0;`,
    fragment: ['#include <map_fragment>', 'diffuseColor.a = mix(diffuseColor.a, 1.0, vFilm);'],
  },
  // Dust from the road on the sills and around the wheels: none on most, up to a lot on the rest.
  Body: {
    vary: 'varying float vDust;',
    vertex: `vDust = max(0.0, ${digit(2)} - 9.0) / 6.0 * 0.6 * smoothstep(0.62, 0.24, position.y + 0.05 * sin(position.x * 9.0 + carMarks));`,
    fragment: ['#include <color_fragment>', 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.28, 0.21), vDust);'],
  },
  Rack: { vertex: `if (${digit(3)} > 3.0) transformed *= 0.0;` },
  Shades: { vertex: `if (${digit(4)} > 3.0) transformed *= 0.0;` },
  Visors: { vertex: `if (${digit(5)} > 3.0) transformed *= 0.0;` },
};

/** Gives the mesh its share of the differences. Returns the marks, one for each copy, shared by all parts of the car. */
export function dress(mesh: THREE.InstancedMesh, list: THREE.InstancedBufferAttribute | null) {
  list ??= new THREE.InstancedBufferAttribute(new Float32Array(mesh.instanceMatrix.count), 1).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
  mesh.geometry.setAttribute('carMarks', list);
  const material = mesh.material as THREE.Material;
  const look = LOOKS[material.name];
  if (!look) return list;
  const change = (own: THREE.Material, of: string) => {
    own.customProgramCacheKey = () => `variety-${of}-${material.name}`;
    own.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\nattribute float carMarks;\n${look.vary ?? ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${look.vertex}`);
      if (look.fragment) shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${look.vary}`).replace(look.fragment[0], look.fragment.join('\n'));
    };
    return own;
  };
  change(material, 'look');
  // Else the shadow of a rack would fall from a car that has none.
  if (OPTIONS.includes(material.name)) mesh.customDepthMaterial = change(new THREE.MeshDepthMaterial(), 'shadow');
  return list;
}
