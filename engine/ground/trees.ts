import * as THREE from 'three';
import { firstView } from '../models/assets.ts';
import type { Grove } from './planting.ts';
import { ACROSS, cardLooks, dryLeaves, filmLook, modelLooks, season, type Shared, SIDES, SLOPES } from './treeLooks.ts';
import { type Model, treeGeometry, unpack } from './treeModels.ts';

const pause = () => new Promise(resolve => setTimeout(resolve));

/** One sheet of pictures, six in a row, colours above and masks below, as layers of one texture. */
async function pictures(url: string, size: number) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  const sheet = await createImageBitmap(await response.blob(), { colorSpaceConversion: 'none' });
  const from = sheet.width / 6;
  const layers = (sheet.height / from / 2) * 6;
  const canvas = Object.assign(document.createElement('canvas'), { width: size * 2, height: size });
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  const data = new Uint8Array(size * size * 4 * layers);
  for (let n = 0; n < layers; n++) {
    const [x, y] = [(n % 6) * from, Math.floor(n / 6) * from];
    context.drawImage(sheet, x, y, from, from, 0, 0, size, size);
    context.drawImage(sheet, x, y + sheet.height / 2, from, from, size, 0, size, size);
    const { data: pixels } = context.getImageData(0, 0, size * 2, size);
    // Upside down, as textures are.
    for (let v = 0, to = n * size * size * 4; v < size; v++) for (let u = 0, at = (size - 1 - v) * size * 8; u < size; u++, at += 4, to += 4) {
      data[to] = pixels[at];
      data[to + 1] = pixels[at + 1];
      data[to + 2] = pixels[at + 2];
      data[to + 3] = pixels[at + size * 4];
    }
    // A pause after every picture, or the city would stop moving.
    if (size > 128) await pause();
  }
  sheet.close();
  const texture = new THREE.DataArrayTexture(data, size, size, layers);
  Object.assign(texture, { colorSpace: THREE.SRGBColorSpace, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true });
  return texture;
}

const TALLEST = 30;
/** How far one goes before the trees near by are chosen anew, metres. */
const STEP = 4;

interface Plot extends Grove { x: number; z: number; count: number }
interface Stand { x: number; z: number; tall: number; wide: number; high: number; turn: number; model: number; seed: number; away: number }

/** Trees round the viewer in three steps: full models, simple ones, and pictures of the simple ones up to the horizon. */
export class Trees {
  readonly group = new THREE.Group();
  private plots = new Map<string, Plot>();
  private shared: Shared;
  /**
   * Most full and most simple models at a time, and how far the full ones go, metres.
   * shortcut: the thickest wood of the city needs 1600 simple models; plant it thicker and the farthest will be missing.
   */
  private most: { full: number; simple: number; near: number };
  private size: number;
  private near: THREE.BatchedMesh | null = null;
  private middle: THREE.BatchedMesh | null = null;
  private far: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.Material> | null = null;
  private simple: THREE.BufferGeometry[] = [];
  private pictures: THREE.DataArrayTexture | null = null;
  private views: THREE.WebGLRenderTarget | null = null;
  private replant = false;
  private repaint = false;
  private picked = new THREE.Vector3(Infinity, 0, 0);
  private wanted = 0;
  private light: boolean;

  constructor(time: { value: number }, breeze: { value: THREE.Vector2 }, sunWay: THREE.Vector3, light: boolean) {
    this.light = light;
    this.most = light ? { full: 16, simple: 800, near: 28 } : { full: 60, simple: 2000, near: 46 };
    this.size = light ? 64 : 128;
    this.shared = {
      time, breeze, near: { value: 0.01 }, reach: { value: light ? 6 : 9.5 }, snow: { value: 0 }, eye: { value: new THREE.Vector3() }, sunWay: { value: sunWay },
      season: { value: season('2026-07-01') }, dry: { value: dryLeaves() }, shapes: { value: [] }, views: { value: null },
    };
  }

  add(key: string, x: number, z: number, grove: Grove) {
    this.plots.set(key, { ...grove, x, z, count: grove.looks.length / 4 });
    this.replant = true;
  }
  remove(key: string) {
    if (this.plots.delete(key)) this.replant = true;
  }

  /** `date` as 2026-12-31, `snow` that lies, 0 to 1. */
  setMoment(date: string, snow: number) {
    const now = season(date);
    if (this.shared.snow.value === snow && now.every((v, i) => v.equals(this.shared.season.value[i]))) return;
    this.shared.season.value = now;
    this.shared.snow.value = snow;
    this.repaint = true;
  }

  /** The simple models first: from them all that is far away is drawn. The full ones wait for the first view. */
  async load() {
    const file = async (name: string) => {
      const response = await fetch(`${import.meta.env.BASE_URL}models/trees-${name}.bin`);
      if (!response.ok) throw new Error(`trees-${name}: HTTP ${response.status}`);
      return unpack(await response.arrayBuffer());
    };
    const sheet = (name: string, size: number) => pictures(`${import.meta.env.BASE_URL}models/trees-${name}.webp`, size);
    const [models, map] = await Promise.all([file('far'), sheet('far', 128)]);
    this.simple = await this.build(models, true);
    this.shared.shapes.value = this.simple.map((g, i) => {
      const [p, leaf] = [g.getAttribute('position'), g.getAttribute('leaf')];
      const [size, foot] = [new THREE.Vector3(0, 0, models[i].height), new THREE.Vector3()];
      for (let k = 0; k < p.count; k++) {
        size.x = Math.max(size.x, Math.hypot(p.getX(k), p.getZ(k)));
        size.y = Math.max(size.y, p.getY(k));
        if (leaf.getX(k) > 5.5) size.z = Math.min(size.z, p.getY(k));
      }
      return foot.set(size.x * 1.01, size.y, Math.max(0, size.z));
    });
    this.pictures = map;
    this.middle = await this.batch(this.simple, this.most.simple, modelLooks(this.shared, map, false));
    const card = new THREE.InstancedBufferGeometry();
    card.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0, -1, 2, 0, 1, 2, 0], 3));
    card.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    card.setIndex([0, 1, 3, 0, 3, 2, 2, 3, 5, 2, 5, 4]);
    card.instanceCount = 0;
    const looks = cardLooks(this.shared);
    this.far = new THREE.Mesh(card, looks.material);
    this.far.customDepthMaterial = looks.depth;
    this.far.frustumCulled = false;
    this.far.castShadow = this.far.receiveShadow = true;
    this.group.add(this.far);
    this.replant = this.repaint = true;

    await firstView;
    const [full, fine] = await Promise.all([file('near'), sheet('near', this.light ? 256 : 512)]);
    this.near = await this.batch(await this.build(full, false), this.most.full, modelLooks(this.shared, fine, true));
    this.picked.x = Infinity;
  }

  /** One after another with a breath between them: the city goes on moving. */
  private async build(models: Model[], far: boolean) {
    const geometries: THREE.BufferGeometry[] = [];
    for (const model of models) {
      geometries.push(treeGeometry(model, far));
      await pause();
    }
    return geometries;
  }

  /** Every model of a distance in one mesh, drawn with one call. */
  private async batch(geometries: THREE.BufferGeometry[], most: number, { material, depth }: { material: THREE.Material; depth: THREE.Material }) {
    const total = (n: (g: THREE.BufferGeometry) => number) => geometries.reduce((sum, g) => sum + n(g), 0);
    const mesh = new THREE.BatchedMesh(most, total(g => g.getAttribute('position').count), total(g => g.index!.count), material);
    for (const g of geometries) {
      g.computeBoundingSphere();
      mesh.addGeometry(g);
      await pause();
    }
    for (let i = 0; i < most; i++) mesh.setVisibleAt(mesh.addInstance(0), false);
    mesh.setColorAt(0, new THREE.Vector4());
    mesh.customDepthMaterial = depth;
    mesh.frustumCulled = false; // it does that for every tree
    mesh.castShadow = mesh.receiveShadow = true;
    this.group.add(mesh);
    return mesh;
  }

  /** Whether the picture has changed; 'new' when trees have come, gone or put on other leaves. `dt` in seconds. */
  update(renderer: THREE.WebGLRenderer, camera: THREE.Camera, dt: number): boolean | 'new' {
    if (!this.far || !this.middle) return false;
    const fresh = this.replant || this.repaint;
    let changed = fresh;
    if (this.replant) this.lay();
    if (this.repaint) this.photograph(renderer);
    this.replant = this.repaint = false;
    const { eye, near } = this.shared;
    eye.value.copy(camera.position);
    if (changed || this.picked.distanceTo(eye.value) > STEP) {
      this.choose();
      changed = true;
    }
    if (near.value !== this.wanted) {
      // Full models spread gently instead of jumping from tree to tree.
      const step = (this.wanted - near.value) * Math.min(1, dt * 4);
      near.value = Math.abs(step) < 0.02 ? this.wanted : near.value + step;
      changed = true;
    }
    return fresh ? 'new' : changed;
  }

  /** Every tree of the loaded squares as a card; the shader takes out those that stand as models. */
  private lay() {
    const card = this.far!.geometry;
    const count = [...this.plots.values()].reduce((sum, p) => sum + p.count, 0);
    let [spot, look] = [card.getAttribute('spot'), card.getAttribute('look')] as THREE.InstancedBufferAttribute[];
    if (!spot || spot.count < count) {
      const room = Math.ceil(count * 1.4) + 1000;
      card.dispose();
      spot = new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
      look = new THREE.InstancedBufferAttribute(new Uint8Array(room * 4), 4, true).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
      card.setAttribute('spot', spot);
      card.setAttribute('look', look);
    }
    let at = 0;
    for (const { x, z, spots, looks, count: n } of this.plots.values()) {
      spot.array.set(spots, at * 4);
      look.array.set(looks, at * 4);
      for (let i = at * 4; i < (at + n) * 4; i += 4) {
        spot.array[i] += x;
        spot.array[i + 1] += z;
      }
      at += n;
    }
    for (const a of [spot, look]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, at * 4);
      a.needsUpdate = true;
    }
    card.instanceCount = at;
  }

  /** Hands the models out to the trees round the viewer. */
  private choose() {
    const { eye: { value: eye }, reach } = this.shared;
    this.picked.copy(eye);
    // The same as in the shaders.
    const range = (tall: number) => reach.value * (tall * 0.6 + 7) + STEP * 2;
    const farthest = range(TALLEST);
    const stands: Stand[] = [];
    for (const { x: ox, z: oz, count, spots, looks } of this.plots.values()) {
      if (eye.y > farthest || eye.x < ox - farthest || eye.z < oz - farthest || eye.x > ox + 1000 + farthest || eye.z > oz + 1000 + farthest) continue;
      for (let i = 0; i < count; i++) {
        const [x, z, high] = [ox + spots[i * 4], oz + spots[i * 4 + 1], spots[i * 4 + 3]];
        const model = looks[i * 4 + 1];
        const tall = this.shared.shapes.value[model].y * high;
        const until = range(tall);
        const flat = (x - eye.x) ** 2 + (z - eye.z) ** 2;
        if (flat > until * until) continue;
        const away = Math.sqrt(flat + (eye.y - tall / 2) ** 2);
        if (away < until) stands.push({ x, z, tall, wide: spots[i * 4 + 2], high, turn: looks[i * 4], model, seed: looks[i * 4 + 2], away });
      }
    }
    stands.sort((a, b) => a.away - b.away);
    // In a thick park the full models end sooner: never more than so many.
    const { full, simple, near } = this.most;
    this.wanted = this.near ? Math.min(near, (stands[full]?.away ?? Infinity) - STEP) : 0.01;
    const edge = Math.max(this.wanted, this.shared.near.value);
    this.hand(this.near, stands.filter(s => s.away < edge + STEP).slice(0, full));
    const rest = stands.filter(s => s.away > Math.min(this.wanted, this.shared.near.value) * 0.82 - STEP);
    this.hand(this.middle, rest.slice(0, simple));
  }

  private hand(mesh: THREE.BatchedMesh | null, stands: Stand[]) {
    if (!mesh) return;
    const [matrix, own, scale] = [new THREE.Matrix4(), new THREE.Vector4(), new THREE.Vector3()];
    for (let i = 0; i < mesh.maxInstanceCount; i++) {
      const s = stands[i];
      mesh.setVisibleAt(i, !!s);
      if (!s) continue;
      mesh.setGeometryIdAt(i, s.model);
      mesh.setMatrixAt(i, matrix.makeRotationY((s.turn / 255) * 2 * Math.PI).scale(scale.set(s.wide, s.high, s.wide)).setPosition(s.x, 0, s.z));
      mesh.setColorAt(i, own.set(s.seed / 255, s.tall, 0, 0));
    }
  }

  /** Takes the pictures the far trees are made of, all of them anew whenever the leaves or the snow have changed. */
  private photograph(renderer: THREE.WebGLRenderer) {
    const { size } = this;
    const [wide, high] = [size * SIDES, size * SLOPES];
    this.views ??= new THREE.WebGLRenderTarget(wide * ACROSS, high * (this.simple.length / ACROSS), { depthBuffer: false, colorSpace: THREE.SRGBColorSpace, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    // Twice as big at first: thin branches come out as half covered instead of broken lines.
    const draft = new THREE.WebGLRenderTarget(wide * 2, high * 2, { colorSpace: THREE.SRGBColorSpace, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, samples: 4 });
    const film = filmLook(this.shared, this.pictures!);
    const print = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { map: { value: draft.texture } }, vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform sampler2D map; varying vec2 at; void main() { gl_FragColor = texture2D(map, at); }' });
    const [scene, paper, camera] = [new THREE.Scene(), new THREE.Mesh(new THREE.PlaneGeometry(2, 2), print), new THREE.Camera()];
    paper.frustumCulled = false;
    const [colour, alpha, shadows] = [renderer.getClearColor(new THREE.Color()), renderer.getClearAlpha(), renderer.shadowMap.enabled];
    renderer.setClearColor('#000', 0);
    renderer.shadowMap.enabled = false;
    this.simple.forEach((geometry, n) => {
      const many = new THREE.InstancedBufferGeometry();
      many.index = geometry.index;
      Object.assign(many.attributes, geometry.attributes);
      many.instanceCount = SIDES * SLOPES;
      film.uniforms.shape.value.copy(this.shared.shapes.value[n]);
      film.uniformsNeedUpdate = true;
      const model = new THREE.Mesh(many, film);
      model.frustumCulled = false;
      scene.add(model);
      renderer.setRenderTarget(draft);
      renderer.render(scene, camera);
      scene.remove(model);
      many.dispose();
      const views = this.views!;
      const place = [(n % ACROSS) * wide, Math.floor(n / ACROSS) * high, wide, high] as const;
      views.viewport.set(...place);
      views.scissor.set(...place);
      views.scissorTest = true;
      views.texture.generateMipmaps = n === this.simple.length - 1;
      scene.add(paper);
      renderer.setRenderTarget(views);
      renderer.render(scene, camera);
      scene.remove(paper);
    });
    renderer.setRenderTarget(null);
    renderer.setClearColor(colour, alpha);
    renderer.shadowMap.enabled = shadows;
    this.shared.views.value = this.views.texture;
    for (const thing of [draft, film, print, paper.geometry]) thing.dispose();
  }

  dispose() {
    for (const mesh of [this.near, this.middle]) mesh?.dispose();
    this.far?.geometry.dispose();
    this.views?.dispose();
  }
}
