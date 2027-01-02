import * as THREE from 'three';

// A picture lies on the video card as four bytes for every point, however small its file is: a street full of cars came to half a gigabyte of them,
// and a phone closes such a page. Cards of phones and of Apple computers also read pictures pressed into blocks (ASTC), which take a quarter of the
// room and are read faster. Our files are ordinary ones, so the card presses them itself: one drawing turns a picture with all its smaller copies
// into blocks of four by four points.
//
// A block is two colours and for each of its sixteen points how far it lies between them: eight steps of the way, or four where a picture can be
// seen through. Every point of the drawing is the bits of one block, four words of them. They are laid out as in the Khronos Data Format
// Specification, chapter 23, "ASTC Compressed Texture Image Formats".

const VERTEX = 'in vec3 position; void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }';
const FRAGMENT = `
  precision highp float;
  precision highp int;
  uniform highp sampler2D map;
  /** The first row of every copy in the drawing, and how many there are. */
  uniform int rows[16], copies;
  /** The card gives colours as light: back to the numbers of the file. */
  uniform bool light;
  out highp uvec4 bits;

  vec4 texel(ivec2 at, int copy) {
    vec4 c = texelFetch(map, min(at, textureSize(map, copy) - 1), copy);
    if (light) c.rgb = mix(1.055 * pow(c.rgb, vec3(1.0 / 2.4)) - 0.055, c.rgb * 12.92, vec3(lessThanEqual(c.rgb, vec3(0.0031308))));
    return clamp(c, 0.0, 1.0) * 255.0;
  }
  void put(inout uvec4 block, int at, int bits, uint value) {
    int word = at >> 5, shift = at & 31;
    block[word] |= value << shift;
    if (shift + bits > 32) block[word + 1] |= value >> (32 - shift);
  }
  void main() {
    ivec2 here = ivec2(gl_FragCoord.xy);
    int copy = 0;
    for (int i = 1; i < copies; i++) if (here.y >= rows[i]) copy = i;
    ivec2 corner = ivec2(here.x, here.y - rows[copy]) * 4;
    vec4 p[16], middle = vec4(0.0), seen = vec4(0.0);
    float clear = 255.0;
    for (int i = 0; i < 16; i++) {
      p[i] = texel(corner + ivec2(i & 3, i >> 2), copy);
      seen += vec4(p[i].rgb * p[i].a, p[i].a);
      clear = min(clear, p[i].a);
    }
    for (int i = 0; i < 16; i++) {
      // Where nothing is seen the colour does not matter: that of its neighbours leaves no dark rim around letters.
      if (p[i].a < 0.5 && seen.a > 0.0) p[i].rgb = seen.rgb / seen.a;
      middle += p[i] / 16.0;
    }
    bool solid = clear > 254.5;
    // The line along which the colours of the block differ most.
    mat4 spread = mat4(0.0);
    for (int i = 0; i < 16; i++) { vec4 d = p[i] - middle; if (solid) d.a = 0.0; spread += outerProduct(d, d); }
    vec4 way = vec4(0.3, 0.59, 0.11, solid ? 0.0 : 0.5);
    for (int i = 0; i < 6; i++) { way = spread * way; way /= max(1e-6, max(max(abs(way.r), abs(way.g)), max(abs(way.b), abs(way.a)))); }
    way = dot(way, way) > 1e-6 ? normalize(way) : vec4(0.0);
    float low = 1e9, high = -1e9;
    for (int i = 0; i < 16; i++) { float t = dot(p[i] - middle, way); low = min(low, t); high = max(high, t); }
    vec4 a = middle + way * low, b = middle + way * high;
    float steps = solid ? 7.0 : 3.0;
    // The two ends are set once more by all the points that were laid between them.
    for (int n = 0; n < 2; n++) {
      a = floor(clamp(a, 0.0, 255.0) + 0.5); b = floor(clamp(b, 0.0, 255.0) + 0.5);
      if (n == 1) break;
      vec4 line = b - a; float length2 = dot(line, line), aa = 0.0, ab = 0.0, bb = 0.0; vec4 ap = vec4(0.0), bp = vec4(0.0);
      if (length2 < 1.0) break;
      for (int i = 0; i < 16; i++) { float t = floor(clamp(dot(p[i] - a, line) / length2, 0.0, 1.0) * steps + 0.5) / steps, s = 1.0 - t; aa += s * s; ab += s * t; bb += t * t; ap += s * p[i]; bp += t * p[i]; }
      float det = aa * bb - ab * ab;
      if (abs(det) < 1e-3) break;
      a = (ap * bb - bp * ab) / det; b = (bp * aa - ap * ab) / det;
    }
    if (solid) a.a = b.a = 255.0;
    // The darker end goes first, or the card would read the colours in another way.
    if (a.r + a.g + a.b > b.r + b.g + b.b) { vec4 c = a; a = b; b = c; }
    vec4 line = b - a;
    float length2 = max(dot(line, line), 1e-6);
    uvec4 block = uvec4(0u);
    // Sixteen weights of eight or of four steps; the ends are three or four pairs of whole bytes.
    put(block, 0, 17, solid ? 83u | 8u << 13 : 66u | 12u << 13);
    for (int i = 0; i < (solid ? 3 : 4); i++) { put(block, 17 + i * 16, 8, uint(a[i])); put(block, 25 + i * 16, 8, uint(b[i])); }
    for (int i = 0; i < 16; i++) {
      uint w = uint(clamp(dot(p[i] - a, line) / length2, 0.0, 1.0) * steps + 0.5);
      // They are written from the end of the block backwards, bit by bit.
      if (solid) put(block, 125 - i * 3, 3, (w & 1u) << 2 | (w & 2u) | w >> 2);
      else put(block, 126 - i * 2, 2, (w & 1u) << 1 | w >> 1);
    }
    bits = block;
  }`;

/** How the smaller copies of a picture lie in the drawing, one under the other: width and height of each, and its first row of blocks. */
export function layout(width: number, height: number, copies: boolean) {
  const list: { width: number; height: number; across: number; down: number; row: number }[] = [];
  let row = 0;
  for (let n = 0; ; n++) {
    const [w, h] = [Math.max(1, width >> n), Math.max(1, height >> n)], [across, down] = [Math.ceil(w / 4), Math.ceil(h / 4)];
    list.push({ width: w, height: h, across, down, row });
    row += down;
    if (!copies || (w === 1 && h === 1)) return { list, rows: row };
  }
}

/** Smaller copies are narrower than the drawing. Their rows of blocks are moved together, in place: every row goes down or stays. */
export function tighten(bytes: Uint8Array, list: ReturnType<typeof layout>['list']) {
  const wide = list[0].across;
  let end = 0;
  return list.map(({ width, height, across, down, row }) => {
    const from = end;
    for (let y = 0; y < down; y++, end += across * 16) bytes.copyWithin(end, (row + y) * wide * 16, ((row + y) * wide + across) * 16);
    return { data: bytes.subarray(from, end), width, height };
  });
}

/** Presses pictures on the card of one renderer: whatever it has taken no other one can draw any more. */
export class Press {
  /** Does this card read blocks at all? */
  readonly able: boolean;
  private renderer: THREE.WebGLRenderer;
  private sheet: THREE.Mesh<THREE.PlaneGeometry, THREE.RawShaderMaterial> | null = null;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1);
  /** What the card gives back, one picture after another. */
  private words = new Uint32Array(0);
  private last: Promise<unknown>;

  /** Nothing is pressed until `after`. */
  constructor(renderer: THREE.WebGLRenderer, after: Promise<unknown> = Promise.resolve()) {
    this.renderer = renderer;
    this.able = renderer.extensions.has('WEBGL_compressed_texture_astc');
    this.last = after;
  }

  /**
   * Gives a picture to the card, pressed if it can be. All `looks` lay it on things, each in its own way; they stay what they are, only the card
   * holds them otherwise.
   */
  press(looks: THREE.Texture[]): Promise<void> {
    // Asked now: when its turn comes the page may have let go of the picture itself.
    const { width = 0, height = 0 } = (looks[0].image ?? {}) as { width?: number; height?: number };
    // Whoever is thrown away before that is left out.
    const live = new Set<THREE.Texture>(looks), leave = ({ target }: { target: THREE.Texture }) => live.delete(target);
    for (const look of looks) look.addEventListener('dispose', leave);
    const work = this.last.then(() => this.make(live, width, height)).finally(() => { for (const look of looks) look.removeEventListener('dispose', leave); });
    this.last = work.catch(error => console.error('A picture stays as it was', error));
    return work;
  }

  private async make(live: Set<THREE.Texture>, width: number, height: number) {
    const [texture] = live, { renderer } = this;
    if (!texture) return;
    // Small ones gain nothing, and one that has been here already has another format.
    if (!this.able || width * height < 64 * 64 || texture.format !== THREE.RGBAFormat || texture.type !== THREE.UnsignedByteType) {
      for (const look of live) renderer.initTexture(look);
      return new Promise<void>(done => setTimeout(done));
    }
    const copies = texture.generateMipmaps && texture.minFilter !== THREE.LinearFilter && texture.minFilter !== THREE.NearestFilter, { list, rows } = layout(width, height, copies);
    if (!this.sheet) {
      const look = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { map: { value: null }, rows: { value: [] }, copies: { value: 0 }, light: { value: false } } });
      this.scene.add((this.sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), look)));
      this.sheet.frustumCulled = false;
      // Making the shader takes a fifth of a second: the city goes on meanwhile.
      await renderer.compileAsync(this.scene, this.camera);
    }
    const { uniforms } = this.sheet.material, wide = list[0].across, size = wide * rows * 4;
    Object.assign(uniforms.map, { value: texture });
    uniforms.rows.value = Array.from({ length: 16 }, (_, i) => list[i]?.row ?? rows);
    uniforms.copies.value = list.length;
    uniforms.light.value = texture.colorSpace === THREE.SRGBColorSpace;
    const drawing = new THREE.WebGLRenderTarget(wide, rows, { format: THREE.RGBAIntegerFormat, type: THREE.UnsignedIntType, internalFormat: 'RGBA32UI', depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const [before, shadows] = [renderer.getRenderTarget(), renderer.shadowMap.enabled];
    renderer.shadowMap.enabled = false;
    renderer.setRenderTarget(drawing);
    renderer.render(this.scene, this.camera);
    renderer.setRenderTarget(before);
    renderer.shadowMap.enabled = shadows;
    uniforms.map.value = null;
    try {
      if (this.words.length < size) this.words = new Uint32Array(size);
      const words = this.words.subarray(0, size);
      await renderer.readRenderTargetPixelsAsync(drawing, 0, 0, wide, rows, words);
      const mipmaps = tighten(new Uint8Array(words.buffer), list), source = new THREE.TextureSource({ width, height }), looks = [...live];
      for (const look of looks) {
        look.dispose();
        Object.assign(look, { isCompressedTexture: true, source, mipmaps, format: THREE.RGBA_ASTC_4x4_Format, generateMipmaps: false, flipY: false });
      }
      if (looks.length) renderer.initTexture(looks[0]);
      // The card has them, and the next picture is read into the same place.
      for (const m of mipmaps as { data: Uint8Array | null }[]) m.data = null;
    } finally {
      drawing.dispose();
    }
  }

  dispose() {
    this.sheet?.geometry.dispose();
    this.sheet?.material.dispose();
  }
}

let city: Press | null = null;
/** From now on the still pictures of the city are pressed by this one. */
export const pressWith = (next: Press | null) => { city = next; };
export const press = (...looks: THREE.Texture[]) => city?.press(looks) ?? Promise.resolve();
