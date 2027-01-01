import * as THREE from 'three';

/** What shines into the eye at night: a headlight, a tail lamp, a brake light, an indicator. */
export const GLARE = { head: 0, tail: 1, brake: 2, blink: 3 };
/** Of each: its colour, how wide the light spreads around it, metres, and the fewest points of the picture it takes from afar. */
const LOOKS: [css: string, wide: number, least: number][] = [['#fff1d2', 1.5, 5], ['#ff2413', 0.7, 3], ['#ff2413', 1.3, 4.5], ['#ff9a1a', 0.9, 4]];

const VERTEX = `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 spot;
/** Where the lamp looks, x and z, what it is, and how high over the road. */
attribute vec4 aim;
/** How many points of the picture a metre takes that is a metre away. */
uniform float scale;
uniform float strength;
uniform vec3 colours[4];
uniform vec2 sizes[4];
varying vec3 vShine;
varying vec2 vAt;
void main() {
  vec3 eye = cameraPosition - spot;
  float away = length(eye);
  eye /= away;
  int what = int(aim.z + 0.5);
  float facing = max(0.0, dot(eye.xz, aim.xy));
  float least = sizes[what].y * away / scale;
  float wide = max(sizes[what].x, least);
  // Smaller than a spark it only grows dimmer, and right before the eyes it is not a fog.
  float bright = strength * (0.15 + 0.85 * facing) * step(0.02, facing) * max(0.3, min(1.0, sizes[what].x / least)) * smoothstep(1.0, 9.0, away);
  vAt = position.xy;
`;
/** A spot that always faces the viewer. It is a little before the lamp, or the body of the car would cut it in two. */
const HALO = `
  vec4 mvPosition = viewMatrix * vec4(spot + eye * min(0.45, away * 0.5), 1.0);
  mvPosition.xy += position.xy * wide * 0.5;
`;
/** A streak on the wet road from under the lamp towards the viewer. In a still puddle the lamp would be seen just where vAt.y is 1. */
const STREAK = `
  float ground = spot.y - aim.w, up = max(0.2, cameraPosition.y - ground), far = max(0.1, length(cameraPosition.xz - spot.xz));
  vec2 along = (cameraPosition.xz - spot.xz) / far;
  float mirrored = aim.w * far / (up + aim.w), at = mix(0.1, min(far * 0.9, mirrored * 2.4 + 0.4), position.y * 0.5 + 0.5);
  vec2 off = along * at + vec2(-along.y, along.x) * position.x * (0.16 + 0.022 * at);
  vAt.y = at / (mirrored + 0.15);
  // Water mirrors best what one sees at a low angle, but nobody sees a road on a bridge from below.
  bright *= step(0.3, cameraPosition.y - ground) * (0.25 + 0.75 * pow(1.0 - up / length(vec2(up, far)), 2.0));
  vec4 mvPosition = viewMatrix * vec4(spot.x + off.x, ground + 0.06, spot.z + off.y, 1.0);
`;
const END = `
  vShine = colours[what] * bright;
  gl_Position = bright > 0.01 ? projectionMatrix * mvPosition : vec4(2.0, 2.0, 2.0, 1.0);
  #include <logdepthbuf_vertex>
}`;
const fragment = (light: string) => `
#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 vShine;
varying vec2 vAt;
void main() {
  #include <logdepthbuf_fragment>
  ${light}
  gl_FragColor = vec4(vShine * light, 1.0);
  #include <colorspace_fragment>
}`;

/** The light around lamps that look towards the viewer: a lamp far away is a spark, not a dark speck. On a wet road each has its streak. Everything is drawn with two commands. */
export class Glare extends THREE.Group {
  private geometry = new THREE.InstancedBufferGeometry();
  private spots: THREE.InstancedBufferAttribute;
  private aims: THREE.InstancedBufferAttribute;
  /** How many lamps there are just now. */
  private many = 0;
  private halos: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private streaks: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;

  constructor(most: number) {
    super();
    [this.spots, this.aims] = [3, 4].map(size => new THREE.InstancedBufferAttribute(new Float32Array(most * size), size).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute);
    this.geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)).setIndex([0, 1, 2, 2, 1, 3]);
    this.geometry.setAttribute('spot', this.spots).setAttribute('aim', this.aims);
    const scale = { value: 1 }, size = new THREE.Vector2();
    const layer = (shape: string, light: string) => {
      const mesh = new THREE.Mesh(this.geometry, new THREE.ShaderMaterial({
        uniforms: { scale, strength: { value: 0 }, colours: { value: LOOKS.map(([css]) => new THREE.Color(css)) }, sizes: { value: LOOKS.map(([, wide, least]) => new THREE.Vector2(wide, least)) } },
        vertexShader: VERTEX + shape + END, fragmentShader: fragment(light),
        blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
      }));
      mesh.onBeforeRender = (renderer, _scene, camera) => {
        scale.value = (renderer.getDrawingBufferSize(size).y * camera.projectionMatrix.elements[5]) / 2;
      };
      this.add(mesh);
      return Object.assign(mesh, { frustumCulled: false, renderOrder: 3 });
    };
    this.streaks = layer(STREAK, 'float light = exp(-4.0 * vAt.x * vAt.x) * smoothstep(0.0, 0.7, vAt.y) * smoothstep(2.3, 0.9, vAt.y) * (1.0 - vAt.x * vAt.x);');
    this.halos = layer(HALO, 'float off = min(1.0, length(vAt)), light = smoothstep(0.34, 0.0, off) + 0.4 * (1.0 - off) * (1.0 - off);');
  }

  /** How dark it is and how wet the road, 0 to 1. */
  setNight(night: number, wet: number) {
    this.halos.material.uniforms.strength.value = night;
    this.streaks.material.uniforms.strength.value = night * wet * 0.4;
  }
  begin() {
    this.many = 0;
  }
  /** `up`: metres over the road; `dx`, `dz`: where the lamp looks. */
  put(x: number, y: number, z: number, up: number, dx: number, dz: number, what: number) {
    if (this.many >= this.spots.count) return;
    this.spots.setXYZ(this.many, x, y, z);
    this.aims.setXYZW(this.many++, dx, dz, what, up);
  }
  end() {
    this.geometry.instanceCount = this.many;
    for (const layer of [this.halos, this.streaks]) layer.visible = this.many > 0 && layer.material.uniforms.strength.value > 0.01;
    for (const numbers of [this.spots, this.aims]) {
      numbers.clearUpdateRanges();
      numbers.addUpdateRange(0, this.many * numbers.itemSize);
      numbers.needsUpdate = true;
    }
  }
}
