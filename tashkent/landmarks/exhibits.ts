import type * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/** x and z in city metres, where the front looks as in Model, height above the ground. */
export type Spot = [x: number, z: number, degrees: number, y?: number];

/** Fetches models and puts them among the parts of a landmark, for its `near`. Small ones are seen only from close by. */
export const exhibits = (models: Record<string, Spot[]>, small = false) => (group: THREE.Group) => Promise.all(Object.entries(models).map(async ([name, spots]) => {
  try {
    const { scene } = await new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}models/museums/${name}.glb`);
    scene.traverse(o => { o.castShadow = o.receiveShadow = true; });
    for (const [x, z, degrees, y = 0] of spots) {
      const copy = scene.clone();
      copy.position.set(x, y, z);
      copy.rotation.y = (-degrees * Math.PI) / 180;
      if (small) copy.name = 'fine';
      group.add(copy);
    }
  } catch (error) {
    console.error(`${name}: the place stays empty`, error);
  }
}));
