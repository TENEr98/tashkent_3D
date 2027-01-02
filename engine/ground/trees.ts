import * as THREE from 'three';
import { counted, firstView } from '../models/assets.ts';
import { mayBeSeen, unseenFrom } from '../models/many.ts';
import type { Patience } from '../patience.ts';
import { air } from '../sky/air.ts';
import { treeCards } from './treeCards.ts';
import type { Grove } from './planting.ts';
import { ACROSS, cardLooks, dryLeaves, fallen, filmLook, heapLook, modelLooks, season, SHARP, type Shared, SIDES, SLOPES } from './treeLooks.ts';
import { type Model, treeGeometry, unpack } from './treeModels.ts';
import { stationary } from './stationary.ts';

const spot = new THREE.Vector3();
const pause = () => new Promise(resolve => setTimeout(resolve));
/** Lets the page breathe, but only after some milliseconds of work: while a city opens every breath is as long as a frame, and dozens of them kept its trees away for seconds. */
function breaths(most = 8) {
  let until = performance.now() + most;
  return async () => {
    if (performance.now() < until) return;
    await pause();
    until = performance.now() + most;
  };
}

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
  // The card has them now.
  texture.onUpdate = () => { texture.onUpdate = null; (texture.image as { data: Uint8Array | null }).data = null; };
  return texture;
}

const TALLEST = 30;
/** How far one goes, metres, or turns, radians, before the trees are chosen anew. */
const [STEP, TURN] = [4, 0.05];
/** A bigger tree is a picture from further off. The same as in the shaders. */
const span = (tall: number) => tall * 0.6 + 7;

interface Plot extends Grove { x: number; z: number; count: number; cards?: THREE.Mesh }
interface Stand { x: number; z: number; tall: number; wide: number; high: number; turn: number; model: number; seed: number; away: number; share: number }

/** For pictures whose shaders say by themselves where everything lies. */
const FLAT = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1);

/**
 * Trees round the viewer in three steps: full models, simple ones, and up to the horizon pictures of the simple ones. Which step a tree
 * is at is the rule of models/many.ts: no finer than can be seen through this lens in this window. They are not drawn by Many itself,
 * because there are a hundred thousand of them, and because a crown has to fade from one step into the next instead of changing at once.
 */
export class Trees {
  readonly group = stationary(new THREE.Group());
  /** For bushes and vines, which wear the leaves of the trees: see treeGeometry. */
  readonly bushes: THREE.Material;
  private plots = new Map<string, Plot>();
  private shared: Shared;
  /** Most full and most simple models at a time. Where there are more trees they turn into pictures sooner. */
  private most: { full: number; simple: number };
  /** What a crown loses, as an error in metres: when neighbouring twigs become one, and, for every metre of its span, when it becomes a picture. Found by trial: with these the change is not noticed. */
  private loss: { simple: number; picture: number };
  /** Points of a picture from side to side and from top to bottom. */
  private size: number;
  private near: THREE.BatchedMesh | null = null;
  private middle: THREE.BatchedMesh | null = null;
  private far: (ReturnType<typeof cardLooks> & { card: THREE.InstancedBufferGeometry }) | null = null;
  private simple: THREE.BufferGeometry[] = [];
  private pictures = { value: null as THREE.Texture | null };
  private views: THREE.WebGLRenderTarget | null = null;
  /** Fallen leaves: a heap under every crown, drawn into the map that the ground looks at. */
  private heaps: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private yard = new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType, depthBuffer: false });
  private raked = '';
  /** Leaves lying elsewhere than under the crowns, drawn into the same map: see leaves.ts. */
  litter: THREE.Mesh | null = null;
  /** The map of the ground is drawn anew at the next look. */
  stir() {
    this.raked = '';
  }
  /** Where the map lies: its middle and its side, metres. */
  readonly map = { value: new THREE.Vector3(0, 0, 1) };
  private heapsDirty = false;
  private replant = false;
  private repaint = false;
  /** How the viewer stood when the trees were last chosen. */
  private picked = { at: new THREE.Vector3(Infinity, 0, 0), ahead: new THREE.Vector3(), scale: 0 };
  /** What `near` and `reach` of the shaders are on their way to. */
  private wanted = { near: 0, reach: 0 };
  private light: boolean;

  constructor(time: { value: number }, breeze: { value: THREE.Vector2 }, sunWay: THREE.Vector3, light: boolean) {
    this.light = light;
    this.most = light ? { full: 16, simple: 800 } : { full: 60, simple: 2000 };
    this.loss = light ? { simple: 0.0128, picture: 0.0036 } : { simple: 0.0186, picture: 0.00384 };
    this.size = light ? 96 : 128;
    this.shared = {
      time, breeze, near: { value: 0.01 }, reach: { value: 1 }, snow: { value: 0 }, eye: { value: new THREE.Vector3() }, sunWay: { value: sunWay },
      season: { value: season('2026-07-01') }, dry: { value: dryLeaves() }, shapes: { value: Array.from({ length: 18 }, () => new THREE.Vector3(1, 1, 0)) }, views: { value: null },
    };
    const { material, depth } = modelLooks(this.shared, this.pictures, 'bush');
    this.bushes = Object.assign(material, { userData: { depth } });
    this.heaps = new THREE.Mesh(new THREE.InstancedBufferGeometry(), heapLook(this.shared));
    this.heaps.material.uniforms.map = this.map;
    this.heaps.geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)).setIndex([0, 2, 1, 0, 3, 2]);
    this.heaps.frustumCulled = false;
    air.leafMap.value[0] = this.yard.texture;
  }

  add(key: string, x: number, z: number, grove: Grove) {
    this.remove(key);
    this.plots.set(key, { ...grove, x, z, count: grove.looks.length / 4 });
    this.replant = true;
  }
  remove(key: string) {
    const cards = this.plots.get(key)?.cards;
    if (cards) {
      this.group.remove(cards);
      cards.geometry.dispose();
    }
    if (this.plots.delete(key)) this.replant = true;
  }

  /** `date` as 2026-12-31, `snow` that lies, 0 to 1. */
  setMoment(date: string, snow: number) {
    const thick = fallen(date).map(v => v * (1 - snow));
    this.heaps.material.uniforms.thick.value = thick;
    air.airLeaves.value.w = Math.max(...thick) > 0.02 ? 1 : 0;
    this.raked = '';
    const now = season(date);
    if (this.shared.snow.value === snow && now.every((v, i) => v.equals(this.shared.season.value[i]))) return;
    this.shared.season.value = now;
    this.shared.snow.value = snow;
    this.repaint = true;
  }

  /** The simple models first: from them all that is far away is drawn. The full ones wait for the first view. */
  async load(folder = `${import.meta.env.BASE_URL}models/trees/`) {
    await counted(this.loadSimple(folder));
    // Not counted while it waits, or whoever waits for everything to have come would never let the first view stand.
    await firstView;
    await counted(this.loadFull(folder));
  }
  private async fetch(folder: string, name: 'far' | 'near', size: number) {
    const file = async () => {
      const response = await fetch(`${folder}trees-${name}.bin`);
      if (!response.ok) throw new Error(`trees-${name}: HTTP ${response.status}`);
      return unpack(await response.arrayBuffer());
    };
    return Promise.all([file(), pictures(`${folder}trees-${name}.webp`, size)]);
  }
  private async loadSimple(folder: string) {
    const [models, map] = await this.fetch(folder, 'far', 128);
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
    this.pictures.value = map;
    this.middle = await this.batch(this.simple, this.most.simple, modelLooks(this.shared, this.pictures, 'simple').material);
    const card = new THREE.InstancedBufferGeometry();
    card.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0, -1, 2, 0, 1, 2, 0], 3));
    card.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    card.setIndex([0, 1, 3, 0, 3, 2, 2, 3, 5, 2, 5, 4]);
    card.instanceCount = 0;
    this.far = { card, ...cardLooks(this.shared) };
    this.replant = this.repaint = true;
  }
  private async loadFull(folder: string) {
    const [full, fine] = await this.fetch(folder, 'near', this.light ? 256 : 512);
    const { material, depth } = modelLooks(this.shared, { value: fine }, 'full');
    const near = await this.batch(await this.build(full, false), this.most.full, material);
    Object.assign(near, { castShadow: true, customDepthMaterial: depth, frustumCulled: true });
    // A light looks through a box, a viewer through a pyramid. A box as wide as a quarter has the shadows of the pictures.
    near.intersectsFrustum = ({ planes: [right, left] }: THREE.Frustum) => right.normal.dot(left.normal) > -0.99 || right.constant + left.constant < SHARP * 2;
    this.near = near;
    this.picked.scale = 0;
  }

  /** One after another with a breath between them: the city goes on moving. */
  private async build(models: Model[], far: boolean) {
    const geometries: THREE.BufferGeometry[] = [], breathe = breaths();
    for (const model of models) {
      geometries.push(treeGeometry(model, far));
      await breathe();
    }
    return geometries;
  }

  /** Every model of a distance in one mesh, drawn with one call. */
  private async batch(geometries: THREE.BufferGeometry[], most: number, material: THREE.Material) {
    const total = (n: (g: THREE.BufferGeometry) => number) => geometries.reduce((sum, g) => sum + n(g), 0);
    const mesh = new THREE.BatchedMesh(most, total(g => g.getAttribute('position').count), total(g => g.index!.count), material), breathe = breaths();
    for (const g of geometries) {
      g.computeBoundingSphere();
      mesh.addGeometry(g);
      await breathe();
    }
    for (let i = 0; i < most; i++) mesh.setVisibleAt(mesh.addInstance(0), false);
    mesh.setColorAt(0, new THREE.Vector4());
    mesh.frustumCulled = false; // it does that for every tree
    mesh.receiveShadow = true;
    this.group.add(mesh);
    return mesh;
  }

  /** Whether the picture has changed; 'new' when trees have come, gone or put on other leaves. `dt` in seconds. To be called after lookFrom(). */
  update(renderer: THREE.WebGLRenderer, camera: THREE.Camera, dt: number, patience?: Patience): boolean | 'new' {
    if (!this.far || !this.middle) return false;
    if (this.replant) this.lay();
    const waits = this.repaint && !this.photograph(renderer, patience), fresh = this.replant || (this.repaint && !waits);
    this.replant = false;
    this.repaint = waits;
    // Far trees are made of these pictures: before the first ones are taken there is nothing to show.
    this.group.visible = !!this.views;
    if (!this.views) return false;
    const raked = !!air.airLeaves.value.w && this.rake(renderer, camera, patience);
    const { shared, picked, wanted } = this;
    const [at, ahead, scale] = [shared.eye.value.copy(camera.position), camera.getWorldDirection(new THREE.Vector3()), unseenFrom(1)];
    let changed = fresh || raked;
    if (fresh || picked.scale !== scale || picked.at.distanceTo(at) > STEP || picked.ahead.distanceTo(ahead) > TURN) {
      picked.at.copy(at);
      picked.ahead.copy(ahead);
      picked.scale = scale;
      this.choose();
      changed = true;
    }
    for (const which of ['near', 'reach'] as const) {
      const now = shared[which];
      if (now.value === wanted[which]) continue;
      // The steps spread gently instead of jumping from tree to tree.
      const way = wanted[which] - now.value;
      now.value = Math.abs(way) < 0.02 ? wanted[which] : now.value + way * Math.min(1, dt * 4);
      changed = true;
    }
    return fresh ? 'new' : changed;
  }

  /** Every tree of the loaded squares as a card; the shader takes out those that stand as models. */
  private lay() {
    const template = this.far!;
    for (const plot of this.plots.values()) {
      if (!plot.count || plot.cards) continue;
      const mesh = new THREE.Mesh(template.card.clone(), template.material);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.customDepthMaterial = template.depth;
      mesh.intersectsFrustum = treeCards(mesh.geometry, plot, plot.x, plot.z, this.shared.shapes.value);
      this.group.add(mesh);
      plot.cards = mesh;
    }
    this.heapsDirty = true;
    this.raked = '';
  }

  /** The ground map needs all plots, including those behind the viewer. Pack it only in leaf season. */
  private packHeaps() {
    const card = this.heaps.geometry;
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
    for (const { cards, looks, count } of this.plots.values()) {
      if (!cards) continue;
      spot.array.set(cards.geometry.getAttribute('spot').array, at * 4);
      look.array.set(looks, at * 4);
      at += count;
    }
    for (const a of [spot, look]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, at * 4);
      a.needsUpdate = true;
    }
    card.instanceCount = at;
    this.heapsDirty = false;
  }

  /** Draws the map of fallen leaves round the place looked at, in steps, so that it is not drawn on every move. */
  private rake(renderer: THREE.WebGLRenderer, camera: THREE.Camera, patience?: Patience) {
    const size = 250 * 2 ** Math.max(0, Math.ceil(Math.log2((camera.position.y * 8) / 250)));
    const ahead = camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize().multiplyScalar(size * 0.3).add(camera.position);
    const [x, z] = [ahead.x, ahead.z].map(v => Math.round(v / (size / 8)) * (size / 8));
    const key = `${size}_${x}_${z}`;
    if (key === this.raked) return false;
    if (this.heapsDirty) this.packHeaps();
    this.raked = key;
    Object.assign(air.airLeaves.value, { x, y: z, z: size });
    this.map.value.set(x, z, size);
    const [colour, alpha] = [renderer.getClearColor(new THREE.Color()), renderer.getClearAlpha()];
    renderer.setClearColor('#000', 0);
    renderer.setRenderTarget(this.yard);
    // Without a shader yet they are raked again at the next look.
    const draw = (leaves: THREE.Object3D) => void (patience ? patience.render(leaves, FLAT) && this.stir() : renderer.render(leaves, FLAT));
    draw(this.heaps);
    if (this.litter) {
      const clears = renderer.autoClear;
      renderer.autoClear = false;
      draw(this.litter);
      renderer.autoClear = clears;
    }
    renderer.setRenderTarget(null);
    renderer.setClearColor(colour, alpha);
    return this.raked !== '';
  }

  /** Hands the models out to the trees round the viewer. */
  private choose() {
    const { wanted, most, loss, shared: { eye: { value: eye }, near, reach, shapes } } = this;
    wanted.reach = unseenFrom(loss.picture);
    const widest = Math.max(wanted.reach, reach.value);
    const farthest = widest * span(TALLEST) + STEP * 2;
    const stands: Stand[] = [];
    for (const { x: ox, z: oz, count, spots, looks } of this.plots.values()) {
      if (eye.y > farthest || eye.x < ox - farthest || eye.z < oz - farthest || eye.x > ox + 1000 + farthest || eye.z > oz + 1000 + farthest) continue;
      for (let i = 0; i < count; i++) {
        const [x, z, high] = [ox + spots[i * 4], oz + spots[i * 4 + 1], spots[i * 4 + 3]];
        const model = looks[i * 4 + 1];
        const tall = shapes.value[model].y * high;
        const until = widest * span(tall) + STEP * 2;
        const flat = (x - eye.x) ** 2 + (z - eye.z) ** 2;
        if (flat > until * until) continue;
        const away = Math.sqrt(flat + (eye.y - tall / 2) ** 2);
        if (away < until) stands.push({ x, z, tall, wide: spots[i * 4 + 2], high, turn: looks[i * 4], model, seed: looks[i * 4 + 2], away, share: (away - STEP * 2) / span(tall) });
      }
    }
    // Who gets no model must be out of its reach at once, or nobody would draw that tree.
    const limit = (which: 'near' | 'reach', edge = Infinity) => {
      wanted[which] = Math.max(0.01, Math.min(wanted[which], edge));
      this.shared[which].value = Math.min(this.shared[which].value, Math.max(0.01, edge));
    };
    stands.sort((a, b) => a.away - b.away);
    wanted.near = this.near ? unseenFrom(loss.simple) : 0.01;
    limit('near', (stands[most.full]?.away ?? Infinity) - STEP);
    const edge = Math.max(wanted.near, near.value) + STEP;
    // Those behind the viewer count as well: their shadows fall before him.
    this.hand(this.near, stands.filter(s => s.away < edge).slice(0, most.full));
    const inner = Math.min(wanted.near, near.value) * 0.82 - STEP;
    const rest = stands.filter(s => s.away > inner && mayBeSeen(spot.set(s.x, s.tall / 2, s.z), s.tall * 0.7)).sort((a, b) => a.share - b.share);
    limit('reach', rest[most.simple]?.share);
    this.hand(this.middle, rest.slice(0, most.simple));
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
      mesh.setColorAt(i, own.set(s.seed / 255, s.tall, this.shared.shapes.value[s.model].x * s.wide, 0));
    }
  }

  /** What the pictures are taken with, while its shaders are being made. */
  private studio: ReturnType<Trees['setUp']> | null = null;
  private setUp() {
    const wide = this.size * SIDES, high = this.size * SLOPES;
    // Twice as big at first: thin branches come out as half covered instead of broken lines.
    const draft = new THREE.WebGLRenderTarget(wide * 2, high * 2, { colorSpace: THREE.SRGBColorSpace, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, samples: 4 });
    const film = filmLook(this.shared, this.pictures.value!);
    const print = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { map: { value: draft.texture } }, vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform sampler2D map; varying vec2 at; void main() { gl_FragColor = texture2D(map, at); }' });
    const model = new THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>(this.simple[0], film), paper = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), print);
    model.frustumCulled = paper.frustumCulled = false;
    return { wide, high, draft, film, print, model, paper, scene: new THREE.Scene().add(model, paper) };
  }
  /** Takes the pictures the far trees are made of, all of them anew whenever the leaves or the snow have changed. False when it is not time yet. */
  private photograph(renderer: THREE.WebGLRenderer, patience?: Patience) {
    const { wide, high, draft, film, print, model, paper, scene } = (this.studio ??= this.setUp());
    if (patience && !patience.prepared(scene, FLAT, draft)) return false;
    const views = (this.views ??= new THREE.WebGLRenderTarget(wide * ACROSS, high * (this.simple.length / ACROSS), { depthBuffer: false, colorSpace: THREE.SRGBColorSpace, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }));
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
      model.geometry = many;
      [model.visible, paper.visible] = [true, false];
      renderer.setRenderTarget(draft);
      renderer.render(scene, FLAT);
      many.dispose();
      const place = [(n % ACROSS) * wide, Math.floor(n / ACROSS) * high, wide, high] as const;
      views.viewport.set(...place);
      views.scissor.set(...place);
      views.scissorTest = true;
      views.texture.generateMipmaps = n === this.simple.length - 1;
      [model.visible, paper.visible] = [false, true];
      renderer.setRenderTarget(views);
      renderer.render(scene, FLAT);
    });
    renderer.setRenderTarget(null);
    renderer.setClearColor(colour, alpha);
    renderer.shadowMap.enabled = shadows;
    this.shared.views.value = views.texture;
    for (const thing of [draft, film, print, paper.geometry]) thing.dispose();
    this.studio = null;
    return true;
  }

  dispose() {
    for (const mesh of [this.near, this.middle]) mesh?.dispose();
    for (const plot of this.plots.values()) plot.cards?.geometry.dispose();
    this.far?.card.dispose();
    this.heaps.geometry.dispose();
    this.views?.dispose();
    this.yard.dispose();
  }
}
