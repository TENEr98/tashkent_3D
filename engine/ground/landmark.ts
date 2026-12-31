import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { project } from '../../scripts/geo.ts';
import { firstView } from '../models/assets.ts';
import type { Landmark } from '../../tashkent/landmarks/index.ts';

/** community/<folder>/place.json, described in CONTRIBUTING.md. */
export interface Place {
  name: string;
  about: string;
  sources: string[];
  author: string;
  license: string;
  lat: number;
  lon: number;
  /** Where the front looks, degrees clockwise from north. */
  facing: number;
  /** Front, height and depth, metres. */
  size: [front: number, height: number, depth: number];
  /** Metres around in which the plain buildings of the map give way. */
  clear: number;
  since?: number;
}

/** The same kind of landmark as our own, only its shape comes from a file. The front of the model looks along +z. */
export function landmark(place: Place, model: string): Landmark {
  const [x, z] = project(place.lon, place.lat);
  const turn = Math.PI - (place.facing * Math.PI) / 180;
  return {
    name: place.name,
    about: `${place.about} Модель: ${place.author}, ${place.license}.`,
    clear: [[x, z, place.clear]],
    face: [Math.sin(turn), Math.cos(turn)],
    since: place.since,
    build() {
      const group = new THREE.Group();
      group.position.set(x, 0, z);
      group.rotation.y = turn;
      const [front, height, depth] = place.size;
      // Unseen, but it can be clicked and measured before the model has come.
      const box = new THREE.Mesh(new THREE.BoxGeometry(front, height, depth).translate(0, height / 2, 0), new THREE.MeshStandardMaterial());
      box.visible = false;
      group.add(box);
      // shortcut: every model is loaded once the city stands, by distance when there are more than about fifty.
      firstView.then(() => new GLTFLoader().loadAsync(model)).then(
        ({ scene }) => {
          scene.traverse(o => { o.castShadow = o.receiveShadow = true; });
          group.add(scene);
        },
        error => console.error(`${place.name}: no model`, error),
      );
      return group;
    },
  };
}
