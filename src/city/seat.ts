import * as THREE from 'three';

/** A topchan and where its open side looks, radians. */
export interface Table { x: number; z: number; angle: number; name?: string }

/** The seat of honour is the one furthest from the way in; metres towards the open side, and the eyes of somebody sitting there. */
const SEAT = -0.66;
const EYES = 1.38;
/** How far a sitting person turns the head, radians. */
const SIDE = 1.9;
const UP = 0.55;
const DOWN = -0.95;
/** Where the guest's bowl and the teapot stand: towards the open side, to the right of who looks out, up. */
const BOWL = [0.06, -0.05, 0.835] as const;
const POT = [0.26, 0.12, 0.81] as const;
/** From the middle of a tilted teapot to the end of its spout, sideways. */
const SPOUT = 0.2075;

export function placed({ x, z, angle }: Table, ahead: number, aside: number): [x: number, z: number] {
  const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
  return [x + dx * ahead - dz * aside, z + dz * ahead + dx * aside];
}
/** Where the teapot of a table stands. */
export function potOf(table: Table): [x: number, y: number, z: number] {
  const [x, z] = placed(table, POT[0], POT[1]);
  return [x, POT[2], z];
}
export function eyes(table: Table): [x: number, y: number, z: number] {
  const [x, z] = placed(table, SEAT, 0);
  return [x, EYES, z];
}
/** Where one stands after getting up: before the open side. */
export const outside = (table: Table) => placed(table, 2.3, 0);

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** The nearest direction a sitting person can look in. */
export function look(table: Table, heading: number, pitch: number) {
  const turn = Math.atan2(Math.sin(heading - table.angle), Math.cos(heading - table.angle));
  return { heading: table.angle + clamp(turn, -SIDE, SIDE), pitch: clamp(pitch, DOWN, UP) };
}
/** The topchan one stands beside, if any. */
export function beside(tables: Table[], x: number, z: number, reach = 3.4) {
  let best: Table | null = null;
  for (const t of tables) {
    const d = Math.hypot(t.x - x, t.z - z);
    if (d < reach) [best, reach] = [t, d];
  }
  return best;
}

/** Tea is poured to the half: the host shows that the guest is welcome to stay. A bowl lasts for three sips. */
export const FULL = 0.5;
const SIP = 2.8;
const POUR = 3.4;

/** What the bowl does at a moment of a sip or of pouring, 0 to 1. */
export function sipping(t: number) {
  const lift = THREE.MathUtils.smoothstep(t, 0, 0.36) * (1 - THREE.MathUtils.smoothstep(t, 0.66, 1));
  return { lift, tip: THREE.MathUtils.smoothstep(t, 0.3, 0.45) * (1 - THREE.MathUtils.smoothstep(t, 0.58, 0.7)), drunk: THREE.MathUtils.smoothstep(t, 0.38, 0.62) };
}
export function pouring(t: number) {
  const over = THREE.MathUtils.smoothstep(t, 0, 0.26) * (1 - THREE.MathUtils.smoothstep(t, 0.76, 1));
  return { over, stream: t > 0.3 && t < 0.72, filled: THREE.MathUtils.smoothstep(t, 0.32, 0.74) };
}

const porcelain = new THREE.MeshStandardMaterial({ color: '#f3f5f6', roughness: 0.12, side: THREE.DoubleSide });
const brew = new THREE.MeshStandardMaterial({ color: '#a8691c', roughness: 0.05, transparent: true, opacity: 0.92 });

/** The bowl and the teapot before the guest. */
export class TeaSet {
  readonly group = new THREE.Group();
  /** Share of the bowl that is full. */
  level = FULL;
  private table: Table | null = null;
  private bowl = new THREE.Group();
  private tea: THREE.Mesh;
  private pot = new THREE.Group();
  private stream: THREE.Mesh;
  private steam: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private act: { kind: 'sip' | 'pour'; from: number; level: number } | null = null;

  constructor() {
    const shape = [[0.001, -0.022], [0.021, -0.022], [0.022, -0.014], [0.04, 0.004], [0.05, 0.028], [0.0475, 0.0285], [0.037, 0.006], [0.02, -0.01], [0.001, -0.012]];
    this.tea = new THREE.Mesh(new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2), brew);
    this.bowl.add(new THREE.Mesh(new THREE.LatheGeometry(shape.map(([x, y]) => new THREE.Vector2(x, y)), 40), porcelain), this.tea);
    this.stream = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.002, 1, 8), brew);
    const seeds = Float32Array.from({ length: 14 }, (_, i) => (i * 0.618) % 1);
    this.steam = new THREE.Points(
      new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(seeds.length * 3), 3)).setAttribute('seed', new THREE.BufferAttribute(seeds, 1)),
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { time: { value: 0 }, thick: { value: 0.3 }, size: { value: 300 } },
        vertexShader: `#include <common>
          #include <logdepthbuf_pars_vertex>
          attribute float seed; uniform float time, thick, size; varying float alpha;
          void main() {
            float t = fract(time * 0.22 + seed);
            vec3 p = vec3(sin(t * 5.0 + seed * 40.0) * 0.012 * (0.5 + t * 2.0) + (seed - 0.5) * 0.03, 0.01 + t * 0.2, cos(t * 4.0 + seed * 25.0) * 0.012 * (0.5 + t * 2.0));
            alpha = thick * smoothstep(0.0, 0.2, t) * (1.0 - t);
            vec4 seen = modelViewMatrix * vec4(p, 1.0);
            gl_Position = projectionMatrix * seen;
            gl_PointSize = size * (0.035 + t * 0.06) / -seen.z;
            #include <logdepthbuf_vertex>
          }`,
        fragmentShader: `#include <logdepthbuf_pars_fragment>
          varying float alpha;
          void main() {
            #include <logdepthbuf_fragment>
            gl_FragColor = vec4(vec3(1.0), alpha * smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5)));
          }`,
      }),
    );
    this.steam.frustumCulled = false;
    this.bowl.add(this.steam);
    this.group.add(this.bowl, this.pot, this.stream);
    this.group.visible = false;
    for (const o of [this.bowl.children[0], this.tea]) o.castShadow = o.receiveShadow = true;
  }

  /** The teapot of the guest's own table: this one can be lifted. */
  setPot(model: { geometry: THREE.BufferGeometry; material: THREE.Material }[]) {
    if (this.pot.children.length) return;
    this.pot.add(...model.map(({ geometry, material }) => Object.assign(new THREE.Mesh(geometry, material), { castShadow: true, receiveShadow: true })));
  }

  lay(table: Table | null) {
    this.table = table;
    this.group.visible = !!table;
    this.level = FULL;
    this.act = null;
  }
  /** Drinks, or has the bowl filled again when it is empty. `now` in seconds. */
  sip(now: number) {
    if (this.table && !this.act) this.act = { kind: this.level > 0.01 ? 'sip' : 'pour', from: now, level: this.level };
  }
  get busy() {
    return !!this.act;
  }

  /** `cold`: 0 in the heat, 1 in the frost. True while something moves. */
  update(now: number, camera: THREE.PerspectiveCamera, height: number, cold: number) {
    if (!this.table) return false;
    const { bowl, pot, stream, table, act } = this;
    const home = placed(table, BOWL[0], BOWL[1]);
    bowl.position.set(home[0], BOWL[2], home[1]);
    bowl.rotation.set(0, 0, 0);
    pot.position.set(...potOf(table));
    pot.rotation.set(0, -table.angle, 0);
    stream.visible = false;
    if (act) {
      const t = Math.min(1, (now - act.from) / (act.kind === 'sip' ? SIP : POUR));
      if (act.kind === 'sip') {
        const { lift, tip, drunk } = sipping(t);
        const lips = new THREE.Vector3(0, -0.1, -0.2).applyMatrix4(camera.matrixWorld);
        bowl.position.lerp(lips, lift);
        bowl.position.y += Math.sin(Math.PI * Math.min(1, lift)) * 0.02;
        const towards = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
        bowl.quaternion.setFromAxisAngle(towards, tip * 0.75);
        this.level = act.level - (FULL / 3) * drunk;
      } else {
        const { over, stream: flows, filled } = pouring(t);
        // The spout looks to the left of who sits at the open side, over the bowl when the pot has been lifted.
        const [x, z] = placed(table, BOWL[0], BOWL[1] + SPOUT);
        pot.position.lerp(new THREE.Vector3(x, POT[2] + 0.13, z), over);
        pot.rotation.set(0, -table.angle, 0);
        pot.rotateX(-over * 0.62);
        this.level = act.level + (FULL - act.level) * filled;
        stream.visible = flows;
        stream.position.set(home[0], BOWL[2] + 0.06, home[1]);
        stream.scale.y = 0.12;
      }
      if (t >= 1) this.act = null;
    }
    // The bowl is wider at the top: the round of the tea grows with it.
    const depth = Math.max(0.02, this.level);
    this.tea.visible = this.level > 0.015;
    this.tea.position.y = -0.009 + depth * 0.036;
    this.tea.scale.setScalar(0.02 + Math.sqrt(depth) * 0.0255);
    this.steam.material.uniforms.time.value = now;
    this.steam.material.uniforms.thick.value = this.level > 0.02 ? 0.1 + cold * 0.22 : 0;
    this.steam.material.uniforms.size.value = height;
    return true;
  }
}
