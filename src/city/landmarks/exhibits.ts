import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/** x and z in city metres, where the front looks as in Model, height above the ground. */
export type Spot = [x: number, z: number, degrees: number, y?: number];

/** Puts downloaded models among the parts of a landmark. They are fetched once somebody comes near, so the city starts without them. */
export function exhibits(group: THREE.Group, models: Record<string, Spot[]>, reach = 900) {
  const middle = new THREE.Box3().setFromObject(group).getCenter(new THREE.Vector3());
  let asked = false;
  (group.children[0] as THREE.Mesh).onBeforeRender = (_renderer, _scene, camera) => {
    if (asked || camera.position.distanceTo(middle) > reach) return;
    asked = true;
    for (const [name, spots] of Object.entries(models)) {
      new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}models/${name}.glb`).then(({ scene }) => {
        for (const [x, z, degrees, y = 0] of spots) {
          const copy = scene.clone();
          copy.position.set(x, y, z);
          copy.rotation.y = (-degrees * Math.PI) / 180;
          copy.traverse(o => { o.castShadow = o.receiveShadow = true; });
          group.add(copy);
        }
      }, error => console.error(`${name}: the place stays empty`, error));
    }
  };
  return group;
}
