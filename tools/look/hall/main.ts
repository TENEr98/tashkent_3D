import * as THREE from 'three';
import { StationKit } from '../../../engine/metro/kit.ts';
import { fetchLight, lit, shine } from '../../../engine/metro/light.ts';
import { still } from '../../../engine/metro/mirror.ts';
import { linesOf } from '../../../engine/metro/line.ts';
import type { Room } from '../../../engine/metro/skin.ts';
import { CHANGES } from '../../../tashkent/metro.ts';
import { placeOf } from '../../../tashkent/station-names.ts';
import { DESIGNS } from '../../../tashkent/stations.ts';

// One hall without trains and people, seen from any place: what hall.mjs asks for.
const stations = import.meta.glob<{ default: (kit: StationKit) => { step: number; count: number } }>('../../../tashkent/stations/*.ts');
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.append(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, 0.05, 400);
scene.background = new THREE.Color('#0a0a0b');
scene.fog = new THREE.Fog('#0a0a0b', 70, 190);

/** What a picture is taken with: the eye, which way it looks (0 along x, turning to the left; up; rolled to the left), f and the middle of the lens in points of the picture. */
interface Shot { eye: [number, number, number]; yaw: number; pitch?: number; roll?: number; f: number; at: [number, number]; size: [number, number]; tall?: number; bright?: number }
let hall: THREE.Group | null = null;
/** Materials that could not be built: they would only be black or missing in the picture. */
const broken: string[] = [];
renderer.debug.onShaderError = (gl, program, _, pixel) => { const log = gl.getShaderInfoLog(pixel) || gl.getProgramInfoLog(program) || '?', line = Number(log.match(/0:(\d+)/)?.[1] ?? 0); broken.push(`${log.split('\n')[0]} | ${gl.getShaderSource(pixel)?.split('\n')[line - 1]?.trim().slice(0, 200) ?? ''}`); };
Object.assign(window, {
  async open(name: string, { mirrors = true, bright = 1 } = {}) {
    const key = Object.keys(stations).find(k => k.endsWith(`/${name}.ts`));
    if (!key) throw new Error(`нет станции ${name}: ${Object.keys(stations)}`);
    const stop = linesOf((await (await fetch('/city/transport.json')).json()).metro, CHANGES).flatMap(l => l.stops).find(s => DESIGNS[s.name]?.model === name);
    const started = performance.now(), kit = Object.assign(new StationKit(), { place: stop ? placeOf(stop) : null }), bay = (await stations[key]()).default(kit), model = kit.done(bay);
    const file = await fetchLight(`/models/metro/stations/${name}.light`).catch(() => null), fault = file ? shine(model, file) : 'света ещё нет';
    kit.bright.value *= bright;
    for (const mesh of lit(model)) mesh.material.ready();
    kit.signs?.tick(23.7, [47, 128]);
    const painted = Promise.all(lit(model).flatMap(mesh => mesh.material.coming)).then(() => performance.now() - started);
    hall = new THREE.Group();
    model.updateMatrixWorld(true);
    for (const node of ['hall', 'up_1', 'up_2']) { const part = model.getObjectByName(node); if (part) hall.add(part); }
    const piece = model.getObjectByName('bay')!;
    for (const o of [...piece.children] as THREE.Mesh[]) {
      const many = new THREE.InstancedMesh(o.geometry, o.material, bay.count);
      for (let i = 0; i < bay.count; i++) many.setMatrixAt(i, new THREE.Matrix4().makeTranslation((i - (bay.count - 1) / 2) * bay.step, 0, 0));
      many.frustumCulled = false;
      hall.add(many);
    }
    scene.add(hall);
    const built = performance.now() - started;
    for (const room of (model.userData as { rooms: Room[] }).rooms) room.reflect(renderer, hall);
    if (mirrors) hall.traverse(o => still(o as THREE.Mesh));
    const all = performance.now() - started;
    return { ...(broken.length && { broken }), fault, built: Math.round(built), all: Math.round(all), painted: Math.round(await painted) };
  },
  shot({ eye, yaw, pitch = 0, roll = 0, f, at, size: [w, h], tall = 1 }: Shot, quality = 0.9) {
    renderer.setPixelRatio(1);
    renderer.setSize(w, h);
    camera.position.set(...eye);
    camera.rotation.set(pitch, yaw - Math.PI / 2, roll, 'YXZ');
    camera.fov = (Math.atan(h / 2 / f) * 360) / Math.PI;
    camera.aspect = w / h;
    camera.setViewOffset(w, h, w / 2 - at[0], h / 2 - at[1], w, h);
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[5] *= tall;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    renderer.render(scene, camera);
    if (broken.length) throw new Error(`материал не собрался: ${[...new Set(broken)].join('; ')}`);
    return renderer.domElement.toDataURL('image/jpeg', quality);
  },
  /** Pictures that the station has painted for itself. */
  pictures() {
    const found = new Set<ImageBitmap>();
    hall?.traverse(o => { if (o instanceof THREE.Mesh) for (const u of Object.values((o.material as THREE.ShaderMaterial).uniforms ?? {})) { const image = ((u as THREE.IUniform).value as THREE.Texture | null)?.image as unknown; if (image instanceof ImageBitmap) found.add(image); } });
    return [...found].map(image => {
      const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }), c = canvas.getContext('2d')!;
      c.scale(1, -1);
      c.drawImage(image, 0, -image.height);
      return canvas.toDataURL('image/jpeg', 0.9);
    });
  },
  /** Milliseconds a picture takes, waited for. */
  cost(times = 30) {
    const gl = renderer.getContext(), pixel = new Uint8Array(4), list: number[] = [];
    for (let i = 0; i < times; i++) {
      const from = performance.now();
      renderer.render(scene, camera);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      list.push(performance.now() - from);
    }
    return { ms: list.sort((a, b) => a - b)[times >> 1], calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
  },
  ready: true,
});
