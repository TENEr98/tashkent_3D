import * as THREE from 'three';
import { KERB } from './geometry.ts';
import { hash } from './kit.ts';
import { STREET } from './street.ts';

export interface Dressed { kind: string; x: number; z: number; angle: number }
type Models = Record<string, { make(): THREE.BufferGeometry; tints?: string[] }>;

/** How far small things of the street are seen, how high above it, and how far one goes before they are picked anew; metres. */
const FAR = 280;
const HIGH = 160;
const STEP = 30;

/** Small things near the viewer, of the streets or of the yards: one mesh for each kind, whatever the number of squares. */
export class Dressing {
  readonly group = new THREE.Group();
  private cells = new Map<string, Dressed[]>();
  private meshes = new Map<string, THREE.InstancedMesh>();
  private material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.1 });
  private models: Models;
  private lift: (kind: string) => number;
  private picked: { x: number; z: number } | null = null;

  // A grate lies on the ground beside the raised pavement, everything else of the street stands on it.
  constructor(models: Models = STREET, lift = (kind: string) => (kind === 'grate' ? 0.02 : KERB)) {
    this.models = models;
    this.lift = lift;
  }

  has = (key: string) => this.cells.has(key);
  add(key: string, things: Dressed[]) {
    this.cells.set(key, things);
    this.picked = null;
  }
  remove(key: string) {
    if (this.cells.delete(key)) this.picked = null;
  }

  /** True when the picture has changed. */
  update(x: number, z: number, height: number) {
    const shown = height < HIGH;
    const changed = this.group.visible !== shown;
    this.group.visible = shown;
    if (!shown || (this.picked && Math.hypot(x - this.picked.x, z - this.picked.z) < STEP)) return changed;
    this.picked = { x, z };
    const near = new Map<string, Dressed[]>();
    for (const things of this.cells.values()) for (const t of things) {
      if ((t.x - x) ** 2 + (t.z - z) ** 2 > FAR * FAR) continue;
      const list = near.get(t.kind);
      if (list) list.push(t);
      else near.set(t.kind, [t]);
    }
    for (const mesh of this.meshes.values()) mesh.count = 0;
    const matrix = new THREE.Matrix4();
    const colour = new THREE.Color();
    for (const [kind, list] of near) {
      let mesh = this.meshes.get(kind);
      if (!mesh || mesh.instanceMatrix.count < list.length) {
        const geometry = mesh?.geometry ?? this.models[kind].make();
        mesh?.removeFromParent();
        mesh?.dispose();
        mesh = new THREE.InstancedMesh(geometry, this.material, Math.ceil(list.length * 1.5) + 4);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        this.group.add(mesh);
        this.meshes.set(kind, mesh);
      }
      const { tints } = this.models[kind];
      list.forEach((t, i) => {
        mesh.setMatrixAt(i, matrix.makeRotationY((-t.angle * Math.PI) / 180).setPosition(t.x, this.lift(kind), t.z));
        // By the place, so the same one keeps its colour when picked anew.
        if (tints) mesh.setColorAt(i, colour.set(tints[Math.floor(hash(Math.round(t.x * 10), Math.round(t.z * 10), 5) * tints.length)]));
      });
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.count = list.length;
      mesh.instanceMatrix.needsUpdate = true;
    }
    return true;
  }
}
