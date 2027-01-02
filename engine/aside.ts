import * as THREE from 'three';
import { air } from './sky/air.ts';

/**
 * Draws a picture of this scene that something else will show: a mirror, a polished wall. For such pictures three.js makes a second shader of every look,
 * only because light is written down there as it is and not as the screen wants it. A station has thirty looks, and each took a phone a quarter of a
 * second. So three.js is told that this picture is a screen as well, and the shaders ask airAside which of the two they draw, see sky/air.ts.
 *
 * It is the same shader only where the scene has the same haze, surroundings and number of lamps as the one its things are seen in, see like().
 * All looks in it have to take part in the haze, the question is asked there; a scene without haze is drawn as three.js does it.
 */
export function aside(scene: THREE.Scene, draw: () => void, haze = false) {
  if (!scene.fog) return draw();
  const { onBeforeRender, onAfterRender } = scene, { value } = air.airAside;
  let back = () => {};
  const begin = (_renderer: unknown, _scene: unknown, _camera: unknown, target: THREE.WebGLRenderTarget) => {
    const { background } = scene, { texture } = target, { colorSpace } = texture;
    // This colour three.js writes down by itself, as the screen wants it.
    if (background instanceof THREE.Color) scene.background = background.clone().convertSRGBToLinear();
    texture.colorSpace = THREE.SRGBColorSpace;
    Object.assign(target, { isXRRenderTarget: true });
    Object.assign(value, { x: 1, y: haze ? 0 : 1 });
    back = () => {
      scene.background = background;
      texture.colorSpace = colorSpace;
      Object.assign(target, { isXRRenderTarget: false });
      Object.assign(value, { x: 0, y: 0 });
      back = () => {};
    };
  };
  // A scene is told where it is drawn, though the types do not know it.
  Object.assign(scene, { onBeforeRender: begin, onAfterRender: () => back() });
  try {
    draw();
  } finally {
    back();
    Object.assign(scene, { onBeforeRender, onAfterRender });
  }
}

/** An empty stage where looks need the same shaders as in this scene. Its surroundings give no light. */
export function like(scene: THREE.Scene) {
  return Object.assign(new THREE.Scene(), { fog: scene.fog, environment: scene.environment, environmentIntensity: 0 });
}
