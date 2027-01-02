import * as THREE from 'three';

interface Program { isReady(): boolean; getUniforms(): unknown }
/** In which ways a look has been drawn already, and for which it waits for a shader; the ways are those of wayOf(). */
type Look = THREE.Material & { drawnAs?: boolean[]; awaits?: (Program | undefined)[]; map?: unknown };
/** Thrown and caught here only: the shader of this thing is not ready. */
const LATER = new Error('later');
/** So many shaders are made at once. Safari makes them one after another, but in an order of its own: of fifty the walls came last. */
const ATONCE = 4;
/** While a card makes shaders it answers slowly even whether one is ready: it is asked no more often than this, milliseconds. */
const ASKING = 12;

/**
 * To make a shader takes a browser up to a fifth of a second, and three.js orders them one by one and stands still until each is done: on a first
 * visit the city did not move for seconds, and it stopped again for every new thing that came into the picture. Here they are only ordered, a few at
 * a time, and whatever has to wait for its own is left out of the picture until then. Who is ordered first, by compile(), is seen first.
 */
export class Patience {
  /** How many things were left out of the last picture, and how many were drawn. */
  late = 0;
  drawn = 0;
  private renderer: THREE.WebGLRenderer;
  /** What is being drawn with patience. */
  private scene: THREE.Object3D | null = null;
  /** May the thing that is being drawn be left out? */
  private may = false;
  /** The shader that was not ready. */
  private missed: Program | undefined;
  /** Those that are being made, and when the card was last asked about them. */
  private making = new Set<Program>();
  private asked = -Infinity;
  private orders = new WeakMap<THREE.Object3D, Program[]>();

  constructor(renderer: THREE.WebGLRenderer) {
    this.renderer = renderer;
    const programs = renderer.info.programs as unknown as Program[], { push } = programs, draw = renderer.renderBufferDirect;
    // The first question to a shader is what three.js waits at.
    programs.push = (...made) => {
      for (const program of made) {
        const ask = program.getUniforms;
        this.making.add(program);
        program.getUniforms = () => {
          if (this.may && this.making.has(program)) {
            this.missed = program;
            throw LATER;
          }
          this.making.delete(program);
          program.getUniforms = ask;
          return ask.call(program);
        };
      }
      return push.apply(programs, made);
    };
    renderer.renderBufferDirect = (camera, scene, geometry, material, object, group) => {
      const look = material as Look, way = wayOf(look, object);
      // What has been seen once must not vanish when its look changes: that is waited for. So is a picture that this one needs first, as the sky that is mirrored.
      if (!this.scene || (scene && scene !== this.scene) || look.drawnAs?.[way]) {
        const was = this.may;
        this.may = false;
        draw(camera, scene, geometry, material, object, group);
        this.may = was;
        this.drawn++;
        return;
      }
      // One may have been ordered beforehand, by compile().
      const awaited = look.awaits?.[way] ?? (renderer.properties.get(look) as { currentProgram?: Program }).currentProgram;
      if (awaited ? this.making.has(awaited) : this.making.size >= ATONCE) return void this.late++;
      this.may = true;
      try {
        draw(camera, scene, geometry, material, object, group);
        (look.drawnAs ??= [])[way] = true;
        this.drawn++;
      } catch (error) {
        if (error !== LATER) throw error;
        (look.awaits ??= [])[way] = this.missed;
        this.late++;
      }
      this.may = false;
    };
  }

  private look() {
    const now = performance.now();
    if (!this.making.size || now - this.asked < ASKING) return;
    const programs = this.renderer.info.programs as unknown as Program[];
    for (const program of this.making) {
      // One that is not needed any more is never ready: it must not keep its place.
      if (!programs.includes(program)) this.making.delete(program);
      // three.js has some hundred questions to a new shader. In the middle of a picture each would wait until all before it is drawn.
      else if (program.isReady()) program.getUniforms();
    }
    this.asked = performance.now();
  }

  /** Draws a scene without what is not ready, and says how much that is. */
  render(scene: THREE.Object3D, camera: THREE.Camera) {
    this.late = this.drawn = 0;
    this.look();
    this.scene = scene;
    try {
      this.renderer.render(scene, camera);
    } finally {
      this.scene = null;
    }
    return this.late;
  }

  /** For pictures that are drawn aside once and have to be whole: are all shaders of these things ready? They are ordered when this is asked for the first time. `among`: the scene they are in, if they are not one themselves. */
  prepared(things: THREE.Object3D, camera: THREE.Camera, target: THREE.WebGLRenderTarget | null, among?: THREE.Scene) {
    const { renderer } = this;
    this.look();
    let programs = this.orders.get(things);
    if (!programs) {
      if (this.making.size >= ATONCE) return false;
      const before = renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      renderer.compile(things, camera, among);
      renderer.setRenderTarget(before);
      // All that is being made now: what is needed here, and at most a few others.
      this.orders.set(things, programs = [...this.making]);
    }
    return programs.every(program => !this.making.has(program));
  }
}
/** One look has several shaders: for single things and for copies with and without colours of their own. That of shadows is lent to everybody and changes with the thing. */
function wayOf(look: Look, object: THREE.Object3D) {
  const copies = object instanceof THREE.InstancedMesh ? (object.instanceColor ? 2 : 1) : 0;
  return look instanceof THREE.MeshDepthMaterial ? copies + 3 * (look.side + 3 * ((look.map ? 1 : 0) + (look.alphaTest > 0 ? 2 : 0))) : copies;
}
