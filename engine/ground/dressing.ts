import * as THREE from 'three';
import { hash } from './kit.ts';

export interface Dressed { kind: string; x: number; z: number; angle: number }
/** `leaves`: what is drawn with the photographs of the trees; `tints` are for the rest. */
type Models = Record<string, { make(): THREE.BufferGeometry; leaves?(): THREE.BufferGeometry; reach: number; tints?: string[] }>;

/** From how far a thing as big as a bin or a bench is seen, from how far its shadow, and how far one goes before they are picked anew; metres. */
const FAR = 280;
const SHADE = 120;
const STEP = 30;
/** Bigger things are seen from further: a garage would pop up before one's eyes. */
const farOf = (reach: number) => FAR * Math.max(1, reach / 1.3);

/** Small things near the viewer, of the streets or of the yards: one mesh for each kind, whatever the number of squares. */
export class Dressing {
  readonly group = new THREE.Group();
  private cells = new Map<string, Dressed[]>();
  /** Of every kind, the thing itself and its leaves if it has any. */
  private shapes = new Map<string, THREE.BufferGeometry[]>();
  private meshes = new Map<string, THREE.InstancedMesh>();
  private materials: THREE.Material[];
  private models: Models;
  private lift: (kind: string) => number;
  private picked: THREE.Vector3 | null = null;

  /** `lift`: the height each kind stands at. */
  constructor(models: Models, lift: (kind: string) => number, material: THREE.Material, leaves: THREE.Material) {
    this.models = models;
    this.lift = lift;
    this.materials = [material, leaves];
  }

  /** Makes the models that these need and that have not been wanted before, by steps; to be called before add(). */
  *prepare(things: Dressed[]): Generator<void, void> {
    for (const { kind } of things) {
      if (this.shapes.has(kind)) continue;
      const { make, leaves } = this.models[kind];
      this.shapes.set(kind, leaves ? [make(), leaves()] : [make()]);
      yield;
    }
  }
  add(key: string, things: Dressed[]) {
    this.cells.set(key, things);
    this.picked = null;
  }
  remove(key: string) {
    if (this.cells.delete(key)) this.picked = null;
  }

  /** What is near is picked anew even if the viewer has hardly moved. */
  forget() {
    this.picked = null;
  }

  /** Picks what is near the eye; true when the picture has changed. */
  update(eye: THREE.Vector3) {
    if (this.picked && eye.distanceTo(this.picked) < STEP) return false;
    this.picked = eye.clone();
    const away = (t: Dressed) => (t.x - eye.x) ** 2 + (t.z - eye.z) ** 2 + eye.y ** 2;
    const near = new Map<string, Dressed[]>();
    for (const things of this.cells.values()) for (const t of things) {
      if (away(t) > farOf(this.models[t.kind].reach) ** 2) continue;
      const list = near.get(t.kind);
      if (list) list.push(t);
      else near.set(t.kind, [t]);
    }
    let changed = false;
    for (const mesh of this.meshes.values()) {
      changed ||= mesh.visible;
      mesh.visible = false;
    }
    const matrix = new THREE.Matrix4();
    const colour = new THREE.Color();
    for (const [kind, list] of near) for (const [part, shape] of this.shapes.get(kind)!.entries()) {
      let mesh = this.meshes.get(`${kind} ${part}`);
      if (!mesh || mesh.instanceMatrix.count < list.length) {
        mesh?.removeFromParent();
        mesh?.dispose();
        mesh = new THREE.InstancedMesh(shape, this.materials[part], Math.ceil(list.length * 1.5) + 4);
        mesh.receiveShadow = true;
        this.group.add(mesh);
        this.meshes.set(`${kind} ${part}`, mesh);
      }
      const { tints } = this.models[kind];
      list.forEach((t, i) => {
        mesh.setMatrixAt(i, matrix.makeRotationY((-t.angle * Math.PI) / 180).setPosition(t.x, this.lift(kind), t.z));
        // By the place, so the same one keeps its colour when picked anew.
        const luck = hash(Math.round(t.x * 10), Math.round(t.z * 10), 5);
        // The photographs of leaves are dark, see plant() in scene.ts.
        if (part) mesh.setColorAt(i, colour.setRGB(1.5 + luck * 0.3, 1.9, 1.3));
        else if (tints) mesh.setColorAt(i, colour.set(tints[Math.floor(luck * tints.length)]));
      });
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.count = list.length;
      mesh.visible = true;
      mesh.castShadow = list.some(t => away(t) < SHADE ** 2);
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
    return changed || near.size > 0;
  }
}
