import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { aside, like } from '../aside.ts';
import type { Patience } from '../patience.ts';
import { FLOOR, PITCH } from './car.ts';

// The inside of a car as it is drawn: one shape for everything painted, and what shines showing the salon around it.
// What the file has in it is told in tools/blender/metro/salon.py.

export interface Part { geometry: THREE.BufferGeometry; material: THREE.Material }
/** Colour, roughness, metal and what the surface is like close by, see GRAIN. */
const PAINTS: Record<string, [css: string, rough: number, metal: number, grain: number]> = {
  Wall: ['#e6e4db', 0.42, 0, 0], Ceiling: ['#e4e4df', 0.5, 0, 0], Floor: ['#82705f', 0.5, 0, 1], Back: ['#4f2b1d', 0.34, 0, 3], Seat: ['#2c1d18', 0.45, 0, 2], Base: ['#59615f', 0.55, 0.2, 0],
  Door: ['#a9abc2', 0.42, 0, 0], Trim: ['#b4b7b8', 0.4, 0.7, 0], Rubber: ['#151617', 0.7, 0, 0], Skirt: ['#7c3b2a', 0.6, 0, 0], Box: ['#75849a', 0.5, 0, 0],
};
/** How much light the brightest place of the salon gets. */
const LIGHT = 4.4;

/** Where the two trains are: along the track, height of the rails, across. Shaders have to know in which car they are. */
export const rooms = { value: [new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, -1)] };
export const roomsAt = (track: number, x: number, y: number, z: number) => void rooms.value[track].set(x, y, z);

const ROOM = `
uniform vec3 rooms[2];
varying vec3 vPlace;
// The salon is a box, and its picture was taken from the middle of it: what a ray meets is where it leaves the box.
vec3 inRoom(vec3 ray) {
  vec3 train = abs(vPlace.z - rooms[0].z) < abs(vPlace.z - rooms[1].z) ? rooms[0] : rooms[1];
  float car = train.x + (floor((vPlace.x - train.x) / ${PITCH}) + 0.5) * ${PITCH};
  vec3 p = vPlace - vec3(car, train.y + ${FLOOR}, train.z);
  ray += vec3(1e-5);
  vec3 reach = max((vec3(-8.4, 0.0, -1.3) - p) / ray, (vec3(8.4, 2.18, 1.3) - p) / ray);
  return p + ray * min(reach.x, min(reach.y, reach.z)) - vec3(0.0, 1.25, 0.0);
}`;
const GRAIN = `
varying vec4 vGrain;
varying vec2 vMetres;
float speck(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float cloud(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(speck(i), speck(i + vec2(1, 0)), f.x), mix(speck(i + vec2(0, 1)), speck(i + 1.0), f.x), f.y);
}`;

/**
 * Inside a car there is only the light of its own lamps, counted beforehand: as a picture, or with \`corners\` in the corners of the shape.
 * The lamps of a station do not reach it.
 */
function indoors<M extends THREE.MeshStandardMaterial>(material: M, corners: boolean, painted = false): M {
  material.lightMapIntensity = LIGHT;
  material.customProgramCacheKey = () => `salon ${corners} ${painted} ${material.premultipliedAlpha}`;
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { rooms });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vPlace;${corners ? '\nattribute vec3 lit;\nvarying vec3 vLit;' : ''}${painted ? '\nattribute vec4 grain;\nvarying vec4 vGrain;\nvarying vec2 vMetres;' : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 place = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
        place = instanceMatrix * place;
        #endif
        vPlace = (modelMatrix * place).xyz;${corners ? '\nvLit = lit;' : ''}${painted ? '\nvGrain = grain;\nvMetres = uv;' : ''}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>${ROOM}${corners ? '\nvarying vec3 vLit;' : ''}${painted ? GRAIN : ''}`)
      .replace('#include <envmap_physical_pars_fragment>', THREE.ShaderChunk.envmap_physical_pars_fragment.replaceAll('envMapRotation * reflectVec', 'envMapRotation * inRoom(reflectVec)'))
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace(/NUM_[A-Z_]+/g, '0'))
      .replace('#include <lights_fragment_maps>', THREE.ShaderChunk.lights_fragment_maps
        .replace('irradiance += getIBLIrradiance( geometryNormal );', '')
        .replace('#if defined( RE_IndirectDiffuse )', `#if defined( RE_IndirectDiffuse )${corners ? `\nirradiance += vLit * ${LIGHT.toFixed(2)};` : ''}`));
    if (painted) shader.fragmentShader = shader.fragmentShader
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = vGrain.x;
        if (vGrain.z > 0.5 && vGrain.z < 1.5) {
          // Linoleum: speckled, worn lighter in the middle of the aisle, with old stains.
          float worn = cloud(vMetres * vec2(0.7, 2.1)) * 0.6 + cloud(vMetres * vec2(2.3, 7.0)) * 0.4;
          diffuseColor.rgb *= 0.86 + 0.24 * worn + 0.07 * (speck(floor(vMetres * 260.0)) - 0.5);
          roughnessFactor += (worn - 0.5) * 0.35;
        } else if (vGrain.z > 1.5 && vGrain.z < 2.5) {
          roughnessFactor += (cloud(vMetres * 210.0) - 0.5) * 0.1 + (cloud(vMetres * vec2(3.0, 9.0)) - 0.5) * 0.16;
        } else if (vGrain.z > 2.5) {
          float along = cloud(vMetres * vec2(3.0, 90.0));
          diffuseColor.rgb *= 0.86 + 0.28 * along;
          roughnessFactor += (along - 0.5) * 0.12;
        }`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vGrain.y;');
    // Glass: what it shows is added to what is behind it, however clear it is.
    if (material.premultipliedAlpha) shader.fragmentShader = shader.fragmentShader.replace('#include <premultiplied_alpha_fragment>', '');
  };
  return material;
}

/** A shape out of the file in plain metres. */
function whole(mesh: THREE.Mesh, paint?: (typeof PAINTS)[string]) {
  const from = mesh.geometry as THREE.BufferGeometry, p = from.getAttribute('position'), to = new THREE.BufferGeometry().setIndex(from.index);
  const point = new THREE.Vector3(), places = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) point.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld).toArray(places, i * 3);
  to.setAttribute('position', new THREE.BufferAttribute(places, 3)).setAttribute('normal', from.getAttribute('normal')).setAttribute('uv', from.getAttribute('uv'));
  if (from.getAttribute('uv1')) to.setAttribute('uv1', from.getAttribute('uv1'));
  else to.setAttribute('lit', from.getAttribute('color') ?? new THREE.BufferAttribute(new Float32Array(p.count * 3).fill(0.72), 3));
  if (paint) {
    const [css, rough, metal, grain] = paint, { r, g, b } = new THREE.Color(css);
    const fill = (numbers: number[]) => new THREE.BufferAttribute(new Float32Array(Array.from({ length: p.count }, () => numbers).flat()), numbers.length);
    to.setAttribute('color', fill([r, g, b])).setAttribute('grain', fill([rough, metal, grain, 0]));
  }
  return to;
}
/** The same shape seen in a mirror across the car; words on it stay readable. */
function mirrored(from: THREE.BufferGeometry, words = false) {
  const g = (from.index ? from.toNonIndexed() : from.clone());
  for (const [name, a] of Object.entries(g.attributes)) for (let i = 0; i < a.count; i += 3) for (let k = 0; k < a.itemSize; k++) {
    const [second, third] = [a.getComponent(i + 1, k), a.getComponent(i + 2, k)];
    a.setComponent(i + 1, k, third);
    a.setComponent(i + 2, k, second);
    if ((name === 'position' || name === 'normal') && k === 0) for (const j of [i, i + 1, i + 2]) a.setX(j, -a.getX(j));
    if (words && name === 'uv' && k === 0) for (const j of [i, i + 1, i + 2]) a.setX(j, 1 - a.getX(j));
  }
  return g;
}

/** Pictures on the walls, drawn by the city. */
export interface Papers { posters: THREE.Texture | null; scheme: THREE.Texture | null; number: THREE.Texture | null; words: THREE.Texture | null }

export interface Salon {
  /** Painted things, small things and what shines: from afar only the first are drawn. */
  pieces: Record<'bay' | 'cab' | 'tail', { far: Part[]; near: Part[] }>;
  /** Half a door from inside, its edge at x = 0 and on the side where z > 0: the right one and the left one. */
  leaves: [right: Part[], left: Part[]];
  handle: Part[];
  /** Where pieces go along a car, and how much they are stretched. */
  bays: { x: number; stretch: number }[];
  /** Where handles hang, in the axes of a car: x, y over the rails, z by turns. */
  handles: number[];
  materials: THREE.MeshStandardMaterial[];
  pane: THREE.MeshStandardMaterial;
  /** Takes the picture of the salon that all its shining things show. `among`: the scene it is seen in. False while its shaders are not ready. */
  reflect(maker: THREE.PMREMGenerator, among: THREE.Scene, patience: Patience): boolean;
  dispose(): void;
}

const LAMP = new THREE.Color(1.55, 1.53, 1.47), EYE = new THREE.PerspectiveCamera();

export function salonOf(scene: THREE.Object3D, light: THREE.Texture, papers: Papers): Salon {
  scene.updateMatrixWorld(true);
  light.colorSpace = THREE.SRGBColorSpace;
  light.flipY = false;
  light.channel = 1;
  const painted = indoors(new THREE.MeshStandardMaterial({ vertexColors: true, lightMap: light }), false, true);
  const small = indoors(new THREE.MeshStandardMaterial({ vertexColors: true }), true, true);
  const chrome = indoors(new THREE.MeshStandardMaterial({ color: '#dfe2e4', roughness: 0.14, metalness: 1 }), true);
  const plastic = indoors(new THREE.MeshStandardMaterial({ color: '#dfe8ea', roughness: 0.1, transparent: true, opacity: 0.4 }), true);
  // Window glass: nearly clear, and against the dark of a tunnel it shows the salon.
  const pane = indoors(new THREE.MeshStandardMaterial({ color: '#05080a', roughness: 0.02, transparent: true, opacity: 0.16, premultipliedAlpha: true, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.7 }), false);
  const paper = (map: THREE.Texture | null, clear = false) => indoors(new THREE.MeshStandardMaterial({ map, color: map ? '#ffffff' : '#f1f1ee', roughness: 0.35, transparent: clear, alphaTest: clear ? 0.02 : 0 }), true);
  const pictures: Record<string, THREE.MeshStandardMaterial> = { Paper: paper(papers.posters), Scheme: paper(papers.scheme), number: paper(papers.number), words: paper(papers.words, true) };
  const lamp = new THREE.MeshBasicMaterial({ color: LAMP });
  lamp.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vTube;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTube = uv;');
    // Two tubes behind the frosted glass.
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vTube;').replace('#include <color_fragment>', '#include <color_fragment>\nfloat tube = (abs(vTube.y) - 0.065) / 0.035;\ndiffuseColor.rgb *= 0.72 + 0.4 * exp(-tube * tube);');
  };

  const nodes = new Map<string, THREE.Mesh[]>();
  for (const node of scene.getObjectByName('bay')!.parent!.children) {
    const meshes: THREE.Mesh[] = [];
    node.traverse(o => o instanceof THREE.Mesh && meshes.push(o));
    nodes.set(node.name, meshes);
  }
  /** Painted shapes of a node in one, the others with looks of their own. */
  const parts = (name: string, words = 'number'): Part[] => {
    const found: Part[] = [], groups = new Map<THREE.Material, THREE.BufferGeometry[]>();
    for (const mesh of nodes.get(name) ?? []) {
      const look = (mesh.material as THREE.Material).name, paint = PAINTS[look];
      const material = paint ? (mesh.geometry.getAttribute('uv1') ? painted : small) : look === 'Chrome' ? chrome : look === 'Lamp' ? lamp : look === 'Glass' ? plastic : pictures[look === 'Words' ? words : look];
      if (!material) throw new Error(`salon.glb: ${name}, ${look}?`);
      groups.set(material, [...(groups.get(material) ?? []), whole(mesh, paint)]);
    }
    for (const g of groups.get(pictures.Paper) ?? []) {
      const [p, uv] = [g.getAttribute('position'), g.getAttribute('uv')];
      for (let i = 0; i < p.count; i++) {
        const [x, z] = [p.getX(i), p.getZ(i)], n = (x > 0 ? 1 : 0) + (z > 0 ? 2 : 0) + (x > 5 && z > 0 ? -2 : 0);
        if (x > 9) uv.setXY(i, 0.999, 0.5);
        else uv.setXY(i, ((n % 2) + uv.getX(i)) / 2, (Math.floor(n / 2) + uv.getY(i)) / 2);
      }
    }
    for (const [material, list] of groups) found.push({ geometry: list.length > 1 ? mergeGeometries(list) : list[0], material });
    return found;
  };
  const piece = (name: string) => ({ far: [...parts(name), ...parts(`${name}_metal`).filter(p => p.material === lamp)], near: [...parts(`${name}_small`), ...parts(`${name}_metal`).filter(p => p.material !== lamp)] });
  const pieces = { bay: piece('bay'), cab: piece('cab'), tail: piece('tail') };
  const right = [...parts('leaf'), ...parts('leaf_small', 'words')];
  const left = right.map(({ geometry, material }) => ({ geometry: mirrored(geometry, material === pictures.words), material }));
  const handle = parts('handle');
  const { at, length, doors, handles } = scene.getObjectByName('bay')!.userData as { at: number[]; length: number; doors: number[]; handles: number[] };
  const bays = at.map((x, i) => ({ x, stretch: (doors[i + 1] - doors[i]) / length }));
  const hung = [...bays.flatMap(({ x, stretch }) => handles.map((v, i) => (i % 3 ? v : x + v * stretch))), ...(scene.getObjectByName('tail')!.userData as { handles: number[] }).handles];
  const materials = [painted, small, chrome, plastic, pane, ...Object.values(pictures)];
  let around: THREE.WebGLCubeRenderTarget | null = null, room: THREE.Scene | null = null;
  /** One car alone, in copies of one as it is drawn in a train: so the same shaders do. */
  const alone = (among: THREE.Scene) => {
    const room = like(among);
    // Lamps of a station do not reach inside, but shaders count them.
    among.traverseVisible(o => o instanceof THREE.Light && room.add(o.clone()));
    const put = (list: Part[], x = 0, stretch = 1, turn = 0) => list.forEach(({ geometry, material }) => {
      const mesh = new THREE.InstancedMesh(geometry, material, 1);
      mesh.position.x = x;
      mesh.scale.x = stretch;
      mesh.rotation.y = turn;
      room.add(mesh);
    });
    for (const { far, near } of [pieces.cab, pieces.tail]) put([...far, ...near]);
    for (const { x, stretch } of bays) put([...pieces.bay.far, ...pieces.bay.near], x, stretch);
    for (const x of doors) for (const turn of [0, Math.PI]) for (const side of [right, left]) put(side, x, 1, turn);
    room.background = new THREE.Color('#050607');
    return room;
  };

  return {
    pieces, leaves: [right, left], handle, bays, handles: hung, materials, pane,
    reflect(maker, among, patience) {
      room ??= alone(among);
      if (!patience.prepared(room, EYE, null)) return false;
      const stand = rooms.value;
      // For the time of it there is no train but this car.
      rooms.value = stand.map(() => new THREE.Vector3(-PITCH / 2, 0, 0));
      // Twice: in the second picture the chrome already has something to show.
      for (let i = 0; i < 2; i++) aside(room, () => {
        const next = maker.fromScene(room!, 0, 0.05, 30, { size: 256, position: new THREE.Vector3(0, FLOOR + 1.25, 0) });
        for (const material of materials) material.envMap = next.texture;
        around?.dispose();
        around = next;
      });
      rooms.value = stand;
      for (const o of room.children) if (o instanceof THREE.InstancedMesh) o.dispose();
      return true;
    },
    dispose() {
      around?.dispose();
      light.dispose();
      for (const texture of Object.values(papers)) texture?.dispose();
      for (const material of [...materials, lamp]) material.dispose();
      for (const { geometry } of [...Object.values(pieces).flatMap(p => [...p.far, ...p.near]), ...right, ...left, ...handle]) geometry.dispose();
    },
  };
}
