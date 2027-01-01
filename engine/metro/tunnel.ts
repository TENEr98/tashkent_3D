import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CARS, DOORS, PITCH } from './car.ts';
import { rooms } from './salon.ts';

// A tunnel driven by a shield, as most of them here: rings of ribbed plates a metre wide, cables on brackets, a lamp every ten metres.
// A piece lies along x, its track is in the middle, the heads of the rails are at y = 0.

/** Length of a piece, metres. */
export const PIECE = 10;
const [MIDDLE, RIBS, PLATES, BED] = [1.75, 2.53, 2.63, -0.27];
/** Plates in a ring, each bent in two, from one edge of the bed over the top to the other. */
const ROUND = 8;
const LAMP = new THREE.Vector3(0, 3.35, -1.84);

const [IRON, DIRTY, CONCRETE, WOOD, RAIL, RUBBER, ZINC, COVER] = ['#77726a', '#5f5a52', '#6d6963', '#4b4138', '#9a9691', '#1c1b1b', '#8b8d8c', '#8a6a3c'].map(css => new THREE.Color(css));

/** Shapes of one colour, with the light of the lamps in their corners. */
class Cast {
  private list: THREE.BufferGeometry[] = [];
  add(shape: THREE.BufferGeometry, colour: THREE.Color, glows = 0) {
    const g = shape.index ? shape.toNonIndexed() : shape;
    g.deleteAttribute('uv');
    const [p, n] = [g.getAttribute('position'), g.getAttribute('normal')], colours = new Float32Array(p.count * 3), lit = new Float32Array(p.count);
    const [at, out, to] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    for (let i = 0; i < p.count; i++) {
      at.fromBufferAttribute(p, i);
      out.fromBufferAttribute(n, i);
      let sum = 0.035;
      for (let k = -2; k <= 2; k++) {
        to.copy(LAMP).setX(k * PIECE).sub(at);
        const far = to.length();
        // What is thrown back by the walls reaches also where the lamp itself is not seen.
        sum += (Math.max(0, out.dot(to) / far) * 1.5 + 0.22) / (far * far + 0.35);
      }
      // Soot lies thickest near the floor.
      colour.toArray(colours, i * 3);
      const clean = THREE.MathUtils.clamp(0.72 + at.y * 0.09, 0.6, 1);
      for (let k = 0; k < 3; k++) colours[i * 3 + k] *= clean;
      lit[i] = glows || sum;
    }
    this.list.push(g.setAttribute('color', new THREE.BufferAttribute(colours, 3)).setAttribute('lit', new THREE.BufferAttribute(lit, 1)));
  }
  box(w: number, h: number, d: number, x: number, y: number, z: number, colour: THREE.Color, glows = 0) {
    this.add(new THREE.BoxGeometry(w, h, d).translate(x, y, z), colour, glows);
  }
  done = () => mergeGeometries(this.list);
}
const on = (r: number, a: number) => [MIDDLE + Math.sin(a) * r, Math.cos(a) * r] as const;
const quads = (corners: number[][][]) => {
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(corners.flatMap(([a, b, c, d]) => [...a, ...b, ...c, ...a, ...c, ...d]), 3));
  g.computeVertexNormals();
  return g;
};

/** `near`: every rib and bracket; further off only the round of it, rails and lamps. */
function piece(near: boolean) {
  const cast = new Cast(), low = Math.asin((BED - MIDDLE) / RIBS), span = (Math.PI - low * 2) / ROUND;
  if (near) {
    const [plates, ribs]: number[][][][] = [[], []];
    for (let ring = 0; ring < PIECE; ring++) for (let n = 0; n < ROUND * 2; n++) {
      const [x0, x1] = [ring - PIECE / 2, ring + 1 - PIECE / 2], half = span / 2, [a0, a1] = [low + n * half, low + (n + 1) * half];
      // A rib runs along every second edge: two halves make one plate.
      const [r0, r1] = n % 2 ? [0, 0.022] : [0.022, 0], rim = 0.055;
      const point = (x: number, a: number, r: number) => [x, ...on(r, a)];
      const [u0, u1, b0, b1] = [x0 + rim, x1 - rim, a0 + r0, a1 - r1], [i0, i1, c0, c1] = [u0 + 0.035, u1 - 0.035, b0 + (r0 ? 0.014 : 0), b1 - (r1 ? 0.014 : 0)];
      plates.push([point(i0, c0, PLATES), point(i0, c1, PLATES), point(i1, c1, PLATES), point(i1, c0, PLATES)]);
      // Slopes from the ribs down to the plate.
      plates.push([point(u0, b0, RIBS), point(u0, b1, RIBS), point(i0, c1, PLATES), point(i0, c0, PLATES)], [point(i1, c0, PLATES), point(i1, c1, PLATES), point(u1, b1, RIBS), point(u1, b0, RIBS)]);
      if (r0) plates.push([point(u0, b0, RIBS), point(i0, c0, PLATES), point(i1, c0, PLATES), point(u1, b0, RIBS)]);
      if (r1) plates.push([point(i0, c1, PLATES), point(u0, b1, RIBS), point(u1, b1, RIBS), point(i1, c1, PLATES)]);
      ribs.push([point(x0, a0, RIBS), point(x0, a1, RIBS), point(u0, a1, RIBS), point(u0, a0, RIBS)], [point(u1, a0, RIBS), point(u1, a1, RIBS), point(x1, a1, RIBS), point(x1, a0, RIBS)]);
      if (r0) ribs.push([point(u0, a0, RIBS), point(u0, b0, RIBS), point(u1, b0, RIBS), point(u1, a0, RIBS)]);
      if (r1) ribs.push([point(u0, b1, RIBS), point(u0, a1, RIBS), point(u1, a1, RIBS), point(u1, b1, RIBS)]);
    }
    cast.add(quads(plates), DIRTY);
    cast.add(quads(ribs), IRON);
  } else {
    const around: number[][][] = [];
    for (let n = 0; n < ROUND * 2; n++) for (let k = 0; k < 4; k++) {
      const [a0, a1] = [low + (n * span) / 2, low + ((n + 1) * span) / 2], [x0, x1] = [(k - 2) * 2.5, (k - 1) * 2.5];
      around.push([[x0, ...on(RIBS, a0)], [x0, ...on(RIBS, a1)], [x1, ...on(RIBS, a1)], [x1, ...on(RIBS, a0)]]);
    }
    cast.add(quads(around), DIRTY);
  }
  // The bed with a gutter in the middle, rails on sleepers, and the rail that gives the current under its cover.
  const wide = Math.sqrt(RIBS ** 2 - (BED - MIDDLE) ** 2);
  for (const s of [1, -1]) {
    cast.box(PIECE, 0.1, wide - 0.32, 0, BED - 0.05, s * (0.32 + (wide - 0.32) / 2), CONCRETE);
    cast.box(PIECE, 0.14, 0.07, 0, -0.07, s * 0.795, RAIL);
    if (near) cast.box(PIECE, 0.03, 0.13, 0, -0.16, s * 0.795, WOOD);
  }
  cast.box(PIECE, 0.1, 0.64, 0, BED - 0.17, 0, WOOD);
  cast.box(PIECE, 0.07, 0.17, 0, 0.2, 1.46, COVER);
  if (near) {
    for (let x = 0.3 - PIECE / 2; x < PIECE / 2; x += 0.6) for (const s of [1, -1]) cast.box(0.24, 0.09, 0.82, x, BED + 0.05, s * 0.78, WOOD);
    // Cables sag between their brackets; on the other side run two pipes.
    const line = (a: number, r: number, thick: number, colour: THREE.Color, sag: number) => {
      const steps = sag ? 10 : 1, path = Array.from({ length: steps + 1 }, (_, i) => new THREE.Vector3((i / steps - 0.5) * PIECE, on(r, a)[0] - (i % 2) * sag, on(r, a)[1]));
      cast.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path), steps, thick, 5), colour);
    };
    for (let i = 0; i < 6; i++) line(Math.PI - 0.02 - i * 0.075, 2.40, 0.027, i % 3 === 2 ? ZINC : RUBBER, 0.018);
    for (let i = 0; i < 3; i++) line(0.5 + i * 0.075, 2.41, 0.022, RUBBER, 0.02);
    line(0.02, 2.38, 0.06, ZINC, 0);
    line(0.16, 2.39, 0.045, WOOD, 0);
    for (let x = 0.5 - PIECE / 2; x < PIECE / 2; x += 1) {
      for (const [a, long] of [[Math.PI - 0.21, 0.62], [0.57, 0.34], [0.09, 0.4]] as const) {
        const [y, z] = on(2.45, a);
        cast.add(new THREE.BoxGeometry(0.035, long, 0.05).rotateX(Math.PI / 2 - a + Math.PI / 2).translate(x, y, z), ZINC);
      }
    }
  }
  // The lamp in its cage.
  cast.box(0.42, 0.13, 0.05, LAMP.x, LAMP.y, LAMP.z - 0.03, ZINC);
  cast.box(0.36, 0.085, 0.045, LAMP.x, LAMP.y, LAMP.z + 0.015, new THREE.Color('#fff1d2'), 1.25);
  return cast.done();
}

/** 1 or -1 for each track: where the headlights of the train on it shine; 0 when none is there. */
const heads = { value: new THREE.Vector2() };
export const headsAt = (track: number, way: number) => void heads.value.setComponent(track, way);

/** What the walls get: lamps on them, windows of a train that stands or goes by, and its headlights. */
export function underground() {
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { rooms, heads });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float lit;\nvarying float vLit;\nvarying vec3 vPlace;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vLit = lit;
        vec4 place = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
        place = instanceMatrix * place;
        #endif
        vPlace = (modelMatrix * place).xyz;`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 rooms[2];\nuniform vec2 heads;\nvarying float vLit;\nvarying vec3 vPlace;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        bool first = abs(vPlace.z - rooms[0].z) < abs(vPlace.z - rooms[1].z);
        vec3 train = first ? rooms[0] : rooms[1];
        float way = first ? heads.x : heads.y, along = vPlace.x - train.x, tail = ${((CARS * PITCH) / 2).toFixed(1)};
        vec3 light = vec3(1.0, 0.86, 0.66) * vLit;
        if (way != 0.0) {
          // Windows and doors follow each other every two metres and a bit.
          float pane = 0.72 + 0.28 * cos((along - ${DOORS[1]}) * ${((Math.PI * 2) / 2.216).toFixed(4)}), high = (vPlace.y - train.y - 2.35) / 0.95;
          light += vec3(0.95, 0.97, 1.0) * 0.62 * pane * exp(-high * high) * (1.0 - smoothstep(tail - 1.5, tail, abs(along)));
          float ahead = along * way - tail;
          if (ahead > 0.0) light += vec3(1.0, 0.95, 0.84) * 0.95 * exp(-ahead / 24.0) * smoothstep(0.0, 5.0, ahead);
        }
        diffuseColor.rgb *= light;`);
  };
  return material;
}

/** As many pieces as are in sight, near ones with every rib. */
export class Tunnel {
  readonly group = new THREE.Group();
  private near: THREE.InstancedMesh;
  private far: THREE.InstancedMesh;
  private material = underground();
  constructor(most: number) {
    [this.near, this.far] = [true, false].map(detailed => {
      const mesh = new THREE.InstancedMesh(piece(detailed), this.material, most);
      mesh.frustumCulled = false;
      mesh.count = 0;
      this.group.add(mesh);
      return mesh;
    });
  }
  begin() {
    this.near.count = this.far.count = 0;
  }
  /** `long`: how much it is stretched to fit. `away`: how far it is from who looks, metres. */
  put(x: number, y: number, z: number, away: number, long = 1) {
    const mesh = away < 45 ? this.near : this.far;
    if (mesh.count < mesh.instanceMatrix.count) mesh.setMatrixAt(mesh.count++, spot.makeScale(long, 1, 1).setPosition(x, y, z));
  }
  end() {
    for (const mesh of [this.near, this.far]) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.visible = mesh.count > 0;
    }
  }
  dispose() {
    for (const mesh of [this.near, this.far]) {
      mesh.geometry.dispose();
      mesh.dispose();
    }
    this.material.dispose();
  }
}
const spot = new THREE.Matrix4();
