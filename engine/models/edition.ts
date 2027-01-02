import * as THREE from 'three';

/**
 * three.js keeps the chosen shader with the look of a thing, and works out which one it must be every time a look goes from single things to copies of
 * one thing, or from copies that have colours of their own to those that have none. Our streets share their looks, and it was done forty times a
 * frame. So where a look is used in several ways each way gets an edition of it: it remembers its own shader, and all else is read from the look as
 * it is at the moment. No more of them than needed: the browser reads such an object slower than an ordinary one.
 */
export function editions(top: THREE.Object3D) {
  const uses = new Map<THREE.Material, { single: boolean; copies: [plain: THREE.InstancedMesh[], coloured: THREE.InstancedMesh[]] }>();
  top.traverse(o => {
    if (!(o instanceof THREE.Mesh) || Array.isArray(o.material)) return;
    const look = ORIGINALS.get(o.material) ?? (o.material as THREE.Material);
    let use = uses.get(look);
    if (!use) uses.set(look, (use = { single: false, copies: [[], []] }));
    if (!(o instanceof THREE.InstancedMesh)) use.single = true;
    else {
      const coloured = +(o.instanceColor !== null);
      use.copies[coloured].push(o);
      o.customDepthMaterial ??= shadeOf(look, coloured);
    }
  });
  for (const [look, { single, copies }] of uses) {
    // Single things keep the look itself: some are known by it.
    let taken = single;
    for (const coloured of [1, 0]) {
      if (!copies[coloured].length) continue;
      const own = taken ? edition(look, coloured) : look;
      taken = true;
      for (const mesh of copies[coloured]) mesh.material = own;
    }
  }
}

const EDITIONS = new WeakMap<THREE.Material, THREE.Material[]>(), ORIGINALS = new WeakMap<THREE.Material, THREE.Material>();
function edition(look: THREE.Material, coloured: number) {
  const all = EDITIONS.get(look) ?? EDITIONS.set(look, []).get(look)!;
  if (!all[coloured]) {
    const { id, uuid } = new THREE.Material();
    all[coloured] = Object.create(look, { id: { value: id }, uuid: { value: uuid, writable: true }, _listeners: { value: undefined, writable: true } });
    ORIGINALS.set(all[coloured], look);
  }
  return all[coloured];
}

/** What the shadows of copies are drawn with, without and with colours, when nothing of their own is needed for it: else three.js sees to it. */
const SHADES = [new THREE.MeshDepthMaterial(), new THREE.MeshDepthMaterial()];
const shadeOf = (look: THREE.Material & { map?: unknown; alphaMap?: unknown; displacementMap?: unknown }, coloured: number) =>
  look.alphaMap || look.displacementMap || look.alphaToCoverage || (look.map && look.alphaTest > 0) ? undefined : SHADES[coloured];
