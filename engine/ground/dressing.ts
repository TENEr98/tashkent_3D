import * as THREE from 'three';
import { KERB } from './geometry.ts';
import { type Placed, STREET, type StreetKind } from './street.ts';

/** How far small things of the street are seen, how high above it, and how far one goes before they are picked anew; metres. */
const FAR = 280;
const HIGH = 160;
const STEP = 30;

/** Bins, kiosks, post boxes near the viewer: one mesh for each kind, whatever the number of squares. */
export class Dressing {
  readonly group = new THREE.Group();
  private cells = new Map<string, Placed[]>();
  private meshes = new Map<StreetKind, THREE.InstancedMesh>();
  private material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.1 });
  private picked: { x: number; z: number } | null = null;

  has = (key: string) => this.cells.has(key);
  add(key: string, things: Placed[]) {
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

  /** True when the picture has changed. */
  update(x: number, z: number, height: number) {
    const shown = height < HIGH;
    const changed = this.group.visible !== shown;
    this.group.visible = shown;
    if (!shown || (this.picked && Math.hypot(x - this.picked.x, z - this.picked.z) < STEP)) return changed;
    this.picked = { x, z };
    const near = new Map<StreetKind, Placed[]>();
    for (const things of this.cells.values()) for (const t of things) {
      if ((t.x - x) ** 2 + (t.z - z) ** 2 > FAR * FAR) continue;
      const list = near.get(t.kind);
      if (list) list.push(t);
      else near.set(t.kind, [t]);
    }
    for (const mesh of this.meshes.values()) mesh.count = 0;
    const matrix = new THREE.Matrix4();
    for (const [kind, list] of near) {
      let mesh = this.meshes.get(kind);
      if (!mesh || mesh.instanceMatrix.count < list.length) {
        const geometry = mesh?.geometry ?? STREET[kind].make();
        mesh?.removeFromParent();
        mesh?.dispose();
        mesh = new THREE.InstancedMesh(geometry, this.material, Math.ceil(list.length * 1.5) + 4);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        this.group.add(mesh);
        this.meshes.set(kind, mesh);
      }
      // A grate lies on the ground beside the raised pavement, everything else stands on it.
      list.forEach((t, i) => mesh.setMatrixAt(i, matrix.makeRotationY((-t.angle * Math.PI) / 180).setPosition(t.x, kind === 'grate' ? 0.02 : KERB, t.z)));
      mesh.count = list.length;
      mesh.instanceMatrix.needsUpdate = true;
    }
    return true;
  }
}
