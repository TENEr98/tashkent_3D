import * as THREE from 'three';
import { handOverPictures } from '../ground/handOver.ts';
import { counted } from '../models/assets.ts';
import { centuries, horizonRows } from './sun.ts';

/** frontend/public/sky/stars.json, written by tools/map/stars.ts: hundredths of a degree of right ascension and declination (J2000), tenths of magnitude and of B-V. */
export interface Catalogue {
  stars: number[];
  /** Lines as pairs of star numbers. */
  figures: { name: string; lines: number[] }[];
}

const RAD = Math.PI / 180;
export function equatorial(ra: number, dec: number): [number, number, number] {
  return [Math.cos(dec * RAD) * Math.cos(ra * RAD), Math.cos(dec * RAD) * Math.sin(ra * RAD), Math.sin(dec * RAD)];
}

/** Turns J2000 equatorial vectors into the world of the scene: precession to the date (Meeus, chapter 21), then the turn of the Earth. */
export function skyMatrix(date: string, hour: number) {
  const t = centuries(date, hour);
  const arc = (a: number, b: number, c: number) => ((a * t + b * t * t + c * t ** 3) / 3600) * RAD;
  const [x, y, z] = horizonRows(date, hour);
  return new THREE.Matrix4()
    .set(...x, 0, ...y, 0, ...z, 0, 0, 0, 0, 1)
    .multiply(new THREE.Matrix4().makeRotationZ(arc(2306.2181, 1.09468, 0.018203)))
    .multiply(new THREE.Matrix4().makeRotationY(-arc(2004.3109, -0.42665, -0.041833)))
    .multiply(new THREE.Matrix4().makeRotationZ(arc(2306.2181, 0.30188, 0.017998)));
}

// https://ssd.jpl.nasa.gov/planets/approx_pos.html, table 1 (1800-2050): a, e, I, L, long. of perihelion, node; then the change in a century.
const EARTH = [1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0, 0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0];
/** Orbit, brightness one astronomical unit from both sun and Earth, B-V of its colour. */
export const PLANETS = [
  { name: 'Меркурий', bright: -0.4, bv: 0.9, orbit: [0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593, 0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081] },
  { name: 'Венера', bright: -4.4, bv: 0.8, orbit: [0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255, 0.0000039, -0.00004107, -0.0007889, 58517.81538729, 0.00268329, -0.27769418] },
  { name: 'Марс', bright: -1.5, bv: 1.4, orbit: [1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891, 0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343] },
  { name: 'Юпитер', bright: -9.4, bv: 0.8, orbit: [5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909, -0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106] },
  { name: 'Сатурн', bright: -8.9, bv: 1, orbit: [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448, -0.0012506, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794] },
];

/** Where a body on such an orbit is, seen from the sun, in the J2000 ecliptic. */
function place(orbit: number[], t: number) {
  const [a, e, i, l, peri, node] = orbit.slice(0, 6).map((v, n) => v + orbit[n + 6] * t);
  const mean = ((l - peri) % 360) * RAD;
  let E = mean;
  for (let n = 0; n < 8; n++) E -= (E - e * Math.sin(E) - mean) / (1 - e * Math.cos(E));
  const z = new THREE.Vector3(0, 0, 1);
  return new THREE.Vector3(a * (Math.cos(E) - e), a * Math.sqrt(1 - e * e) * Math.sin(E), 0)
    .applyAxisAngle(z, (peri - node) * RAD)
    .applyAxisAngle(new THREE.Vector3(1, 0, 0), i * RAD)
    .applyAxisAngle(z, node * RAD);
}

/** J2000 equatorial directions of the five planets one sees with the eye, and their rough magnitudes. */
export function planets(date: string, hour: number) {
  const t = centuries(date, hour);
  const earth = place(EARTH, t);
  return PLANETS.map(({ name, orbit, bright, bv }) => {
    const sun = place(orbit, t);
    const seen = sun.clone().sub(earth);
    // shortcut: no phase term, Mercury and Venus may be a magnitude or so off; add it if their brightness matters.
    const mag = bright + 5 * Math.log10(sun.length() * seen.length());
    const to = seen.applyAxisAngle(new THREE.Vector3(1, 0, 0), 23.43928 * RAD).normalize();
    return { name, to, mag, bv };
  });
}

/** Noise of the clouds, shared with the sky dome so that stars hide behind the very clouds one sees. */
export const CLOUDS = `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float clouds(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 11.0; a *= 0.5; }
    return v;
  }
  vec2 cloudPlane(vec3 d, float time) { return d.xz / (d.y + 0.12) * 1.6 + time * vec2(0.006, 0.002); }
  float cloudThickness(vec2 p, float cover) { return smoothstep(0.72 - cover * 0.5, 0.95 - cover * 0.4, clouds(p) + 0.12); }`;

/** How far the dusk has gone for the stars, 0 by day. `height` is the sine of the sun's height. */
export const starlight = (height: number, cloud: number) => (cloud > 80 ? 0 : 1 - THREE.MathUtils.smoothstep(height, -0.2, -0.05));

const FAR = 25_000;

/** Stars and planets in one draw call, constellations on top when asked for. */
export class Stars {
  /** Goes where the camera goes. */
  readonly group = new THREE.Group();
  readonly figures = new THREE.Group();
  private turning = new THREE.Group();
  private points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial> | null = null;
  private loading = false;
  private abort = new AbortController();
  private moment = { date: '', hour: 0 };
  private uniforms;
  private redraw: () => void;

  constructor(time: { value: number }, redraw: () => void) {
    this.redraw = redraw;
    this.uniforms = { time, ratio: { value: 1 }, dusk: { value: 0 }, cover: { value: 0 }, clear: { value: 1 }, moon: { value: new THREE.Vector3() } };
    this.group.visible = this.figures.visible = false;
    this.turning.matrixAutoUpdate = false;
    this.turning.add(this.figures);
    this.group.add(this.turning);
  }

  setMoment(date: string, hour: number, height: number, cloud: number, smog: number, moon: [number, number, number]) {
    const dusk = starlight(height, cloud);
    this.moment = { date, hour };
    this.uniforms.dusk.value = dusk;
    this.uniforms.cover.value = cloud / 100;
    this.uniforms.clear.value = 1 - smog * 0.6;
    this.uniforms.moon.value.set(...moon);
    this.group.visible = dusk > 0;
    if (!this.group.visible) return;
    this.turning.matrix.copy(skyMatrix(date, hour)).scale(new THREE.Vector3(FAR, FAR, FAR));
    this.turning.matrixWorldNeedsUpdate = true;
    if (this.points) this.movePlanets();
    else void this.load();
  }

  dispose() {
    this.abort.abort();
  }

  /** The catalogue comes with the first night. */
  private async load() {
    if (this.loading) return;
    this.loading = true;
    try {
      const res = await counted(fetch(`${import.meta.env.BASE_URL}sky/stars.json`, { signal: this.abort.signal }));
      if (!res.ok) throw new Error(`stars.json: HTTP ${res.status}`);
      this.build(await res.json());
      this.redraw();
    } catch (error) {
      this.loading = false; // the next change of the clock tries again
      if (!this.abort.signal.aborted) console.error(error);
    }
  }

  private build({ stars, figures }: Catalogue) {
    const count = stars.length / 4 + PLANETS.length;
    const position = new Float32Array(count * 3);
    const look = new Float32Array(count * 2);
    for (let i = 0; i < stars.length / 4; i++) {
      const [ra, dec, mag, bv] = stars.slice(i * 4, i * 4 + 4);
      position.set(equatorial(ra / 100, dec / 100), i * 3);
      look.set([mag / 10, bv / 10], i * 2);
    }
    const geometry = new THREE.BufferGeometry()
      // The planets among them move, see movePlanets().
      .setAttribute('position', new THREE.BufferAttribute(position, 3).setUsage(THREE.DynamicDrawUsage))
      .setAttribute('look', new THREE.BufferAttribute(look, 2).setUsage(THREE.DynamicDrawUsage));
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false, // still tested against houses and everything else solid
      blending: THREE.AdditiveBlending,
      uniforms: this.uniforms,
      vertexShader: `#include <common>
        #include <logdepthbuf_pars_vertex>
        attribute vec2 look; uniform float time, ratio, dusk, cover, clear; uniform vec3 moon; varying vec3 tint; varying float alpha;
        ${CLOUDS}
        void main() {
          vec3 d = normalize(mat3(modelMatrix) * position);
          // In the dusk the bright ones come first.
          float shows = clamp(mix(-4.5, 5.5, dusk) - look.x, 0.0, 1.0);
          alpha = shows * clear * clamp(1.0 - look.x * 0.18, 0.18, 1.0) * smoothstep(0.02, 0.22, d.y);
          alpha *= 1.0 - cloudThickness(cloudPlane(d, time), cover) * smoothstep(0.02, 0.2, d.y);
          alpha *= 1.0 + 0.2 * sin(time * 4.0 + position.x * 400.0) * (1.0 - smoothstep(0.1, 0.5, d.y));
          alpha *= step(dot(d, moon), 0.999925); // behind the disc of the moon
          // Blue-white, white, yellow, orange.
          tint = look.y < 0.4 ? mix(vec3(0.65, 0.76, 1.0), vec3(1.0), clamp((look.y + 0.2) / 0.6, 0.0, 1.0)) : mix(vec3(1.0), vec3(1.0, 0.68, 0.45), clamp((look.y - 0.4) / 1.2, 0.0, 1.0));
          gl_PointSize = clamp(5.2 - look.x * 0.8, 1.8, 7.0) * ratio;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          #include <logdepthbuf_vertex>
        }`,
      fragmentShader: `#include <logdepthbuf_pars_fragment>
        varying vec3 tint; varying float alpha;
        void main() {
          #include <logdepthbuf_fragment>
          float a = alpha * smoothstep(0.5, 0.2, length(gl_PointCoord - 0.5));
          if (a < 0.01) discard;
          gl_FragColor = vec4(tint, a);
        }`,
    });
    this.points = new THREE.Points(geometry, material);
    this.points.frustumCulled = false;
    this.points.onBeforeRender = renderer => (this.uniforms.ratio.value = renderer.getPixelRatio());
    this.turning.add(this.points);
    this.movePlanets();
    this.draw(position, figures);
  }

  private movePlanets() {
    const { position, look } = this.points!.geometry.attributes;
    const first = position.count - PLANETS.length;
    planets(this.moment.date, this.moment.hour).forEach(({ to, mag, bv }, i) => {
      position.setXYZ(first + i, to.x, to.y, to.z);
      look.setXY(first + i, mag, bv);
    });
    position.needsUpdate = look.needsUpdate = true;
  }

  private draw(position: Float32Array, figures: Catalogue['figures']) {
    const ends: number[] = [];
    for (const { name, lines } of figures) {
      const middle = new THREE.Vector3();
      for (const i of lines) {
        ends.push(...position.subarray(i * 3, i * 3 + 3));
        middle.add(new THREE.Vector3().fromArray(position, i * 3));
      }
      const canvas = document.createElement('canvas');
      Object.assign(canvas, { width: 512, height: 64 });
      const pen = canvas.getContext('2d')!;
      Object.assign(pen, { font: '600 40px system-ui, sans-serif', textAlign: 'center', textBaseline: 'middle', fillStyle: '#cfe0ff', shadowColor: '#000', shadowBlur: 6 });
      pen.fillText(name, 256, 32);
      const map = new THREE.CanvasTexture(canvas);
      map.colorSpace = THREE.SRGBColorSpace;
      handOverPictures(map);
      // A label keeps its size on the screen; being drawn inside the canvas, it can never cover a button.
      const label = new THREE.Sprite(new THREE.SpriteMaterial({ map, sizeAttenuation: false, depthWrite: false, fog: false, toneMapped: false }));
      // The sky is scaled by FAR, and a sprite takes its size from that too.
      label.scale.set(0.4 / FAR, 0.05 / FAR, 1);
      label.position.copy(middle.normalize());
      // Below the horizon a name would lie over the far city.
      label.onBeforeRender = () => (label.material.opacity = label.getWorldPosition(new THREE.Vector3()).y > this.group.position.y + FAR * 0.05 ? 1 : 0);
      this.figures.add(label);
    }
    const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(ends, 3));
    const lines = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: '#7f9fe0', transparent: true, opacity: 0.4, depthWrite: false, fog: false, toneMapped: false }));
    lines.frustumCulled = false;
    this.figures.add(lines);
  }
}
