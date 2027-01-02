import * as THREE from 'three';

interface Program { isReady(): boolean; getUniforms(): unknown }
type Look = THREE.Material & { drawnAs?: number; map?: unknown };
/** Thrown and caught here only: the shader of this thing is not ready. */
const LATER = new Error('later');

/**
 * To make a shader takes a browser up to a fifth of a second, and three.js orders them one by one and stands still until each is done: on a first
 * visit the city did not move for two seconds, and it stopped again for every new thing that came into the picture. Here all are made side by side,
 * and whatever has to wait for its own is left out of the picture until then.
 */
export class Patience {
  /** How many things were left out of the last picture. */
  late = 0;
  private renderer: THREE.WebGLRenderer;
  /** What is being drawn with patience. */
  private scene: THREE.Scene | null = null;
  /** May the thing that is being drawn be left out? */
  private may = false;
  /** While a card makes shaders it answers slowly even whether one is ready: so long it is asked in one picture. */
  private until = 0;

  constructor(renderer: THREE.WebGLRenderer) {
    this.renderer = renderer;
    const programs = renderer.info.programs as unknown as Program[], { push } = programs, draw = renderer.renderBufferDirect;
    // The first question to a shader is what three.js waits at.
    programs.push = (...made) => {
      for (const program of made) {
        const ask = program.getUniforms;
        program.getUniforms = () => {
          if (this.may && (performance.now() > this.until || !program.isReady())) throw LATER;
          program.getUniforms = ask;
          return ask.call(program);
        };
      }
      return push.apply(programs, made);
    };
    renderer.renderBufferDirect = (camera, scene, geometry, material, object, group) => {
      const look = material as Look, way = wayOf(look, object);
      // What has been seen once must not vanish when its look changes: that is waited for. So is a picture that this one needs first, as the sky that is mirrored.
      if (!this.scene || (scene && scene !== this.scene) || (look.drawnAs ?? 0) & way) {
        const was = this.may;
        this.may = false;
        draw(camera, scene, geometry, material, object, group);
        this.may = was;
        return;
      }
      this.may = true;
      try {
        draw(camera, scene, geometry, material, object, group);
        look.drawnAs = (look.drawnAs ?? 0) | way;
      } catch (error) {
        if (error !== LATER) throw error;
        this.late++;
      }
      this.may = false;
    };
  }

  /** Draws the scene without what is not ready. */
  render(scene: THREE.Scene, camera: THREE.Camera) {
    this.late = 0;
    this.until = performance.now() + 8;
    this.scene = scene;
    try {
      this.renderer.render(scene, camera);
    } finally {
      this.scene = null;
    }
  }
}
/** One look has several shaders: for single things and for copies with and without colours of their own. That of shadows is lent to everybody and changes with the thing. */
function wayOf(look: Look, object: THREE.Object3D) {
  const copies = object instanceof THREE.InstancedMesh ? (object.instanceColor ? 2 : 1) : 0;
  return 1 << (look instanceof THREE.MeshDepthMaterial ? copies + 3 * ((look.side === THREE.DoubleSide ? 1 : 0) + (look.map ? 2 : 0) + (look.alphaTest > 0 ? 4 : 0)) : copies);
}
