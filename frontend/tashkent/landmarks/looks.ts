import * as THREE from 'three';
import { handOverPictures } from '../../../engine/ground/handOver.ts';
import { sleepers } from '../../../engine/models/textures.ts';

// Shared materials of the hand-made landmarks. Textures repeat every `size` metres; uv are metres everywhere.

const canvas = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, size: [number, number]) => {
  const e = document.createElement('canvas');
  [e.width, e.height] = [w, h];
  draw(e.getContext('2d')!);
  const t = new THREE.CanvasTexture(e);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / size[0], 1 / size[1]);
  t.anisotropy = 8;
  return handOverPictures(t);
};
/** The same numbers every time, so that the city looks the same on every visit. */
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const star = (c: CanvasRenderingContext2D, x: number, y: number, r: number, points: number, inner: number, css: string, turn = 0) => {
  c.fillStyle = css;
  c.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = turn + (i * Math.PI) / points;
    const d = i % 2 ? r * inner : r;
    c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  c.fill();
};

const brickwork = (base: [number, number, number], glazed = false) => canvas(256, 256, c => {
  const random = dice(glazed ? 77 : 41);
  c.fillStyle = `rgb(${base.map(v => v * 0.8).join()})`;
  c.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 16; y++) for (let x = -1; x < 8; x++) {
    const k = 0.93 + random() * 0.13;
    // Glazed bricks climb the wall in diamonds.
    const blue = glazed && (x * 2 + y) % 8 === 0 || glazed && ((x * 2 - y) % 8 + 8) % 8 === 0;
    c.fillStyle = blue ? (y % 4 < 2 ? '#2c6f96' : '#3f9fa8') : `rgb(${base.map(v => v * k).join()})`;
    c.fillRect(x * 32 + (y % 2) * 16 + 1, y * 16 + 1, 30, 14);
  }
}, [2, 2]);

/** Rough blocks of split stone, each lit from above, in courses of a quarter of a metre. */
const rubble = () => canvas(512, 512, c => {
  const random = dice(53);
  c.fillStyle = '#5d5a58';
  c.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 8; y++) for (let x = -(y % 2) * 50; x < 512;) {
    const w = 74 + random() * 62, v = 186 + random() * 62;
    c.fillStyle = `rgb(${v},${v - 4},${v - 7})`;
    c.fillRect(x + 2, y * 64 + 2, w - 4, 60);
    for (let i = 0; i < 9; i++) {
      c.fillStyle = `rgba(${random() > 0.5 ? '255,255,255' : '50,42,38'},${0.06 + random() * 0.14})`;
      c.beginPath();
      c.ellipse(x + 8 + random() * (w - 16), y * 64 + 8 + random() * 48, 5 + random() * 16, 3 + random() * 8, random() * 3, 0, 7);
      c.fill();
    }
    c.fillStyle = 'rgba(255,255,255,.3)';
    c.fillRect(x + 2, y * 64 + 2, w - 4, 5);
    c.fillStyle = 'rgba(24,18,16,.45)';
    c.fillRect(x + 2, y * 64 + 55, w - 4, 7);
    x += w;
  }
}, [2, 2]);

/** Majolica: eight-pointed stars on deep blue. */
const majolica = (ground = '#1d3f7c', main = '#2f9fae', dot = '#d8b25a') => canvas(256, 256, c => {
  c.fillStyle = ground;
  c.fillRect(0, 0, 256, 256);
  c.lineWidth = 5;
  c.strokeStyle = '#d9e4e6';
  for (const [x, y] of [[0, 0], [128, 0], [0, 128], [128, 128]]) {
    for (const [dx, dy] of [[0, 0], [128, 0], [0, 128], [128, 128]]) {
      c.beginPath();
      c.moveTo(x + 64, y);
      c.lineTo(x + dx, y + dy);
      c.stroke();
    }
    star(c, x + 64, y + 64, 46, 8, 0.66, main);
    star(c, x + 64, y + 64, 30, 8, 0.6, '#e8eee9');
    star(c, x + 64, y + 64, 15, 8, 0.6, '#1b3570');
    star(c, x, y, 26, 8, 0.6, dot);
    star(c, x + 128, y, 26, 8, 0.6, dot);
    star(c, x, y + 128, 26, 8, 0.6, dot);
    star(c, x + 128, y + 128, 26, 8, 0.6, dot);
  }
}, [1.6, 1.6]);

/** Slabs of grey granite with darker joints and a lighter strip every few metres. */
const slabs = () => canvas(512, 512, c => {
  const random = dice(7);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const v = (x === 0 || y === 0 ? 205 : 172) + random() * 16;
    c.fillStyle = `rgb(${v},${v - 4},${v - 13})`;
    c.fillRect(x * 64, y * 64, 64, 64);
    c.strokeStyle = 'rgba(70,64,56,.45)';
    c.lineWidth = 2;
    c.strokeRect(x * 64, y * 64, 64, 64);
  }
}, [8, 8]);

/** A frieze that reads as an inscription from the ground; it is ornament, not text. */
const frieze = () => canvas(512, 128, c => {
  const random = dice(19);
  c.fillStyle = '#1a3a78';
  c.fillRect(0, 0, 512, 128);
  c.fillStyle = '#46a9b4';
  c.fillRect(0, 0, 512, 9);
  c.fillRect(0, 119, 512, 9);
  c.strokeStyle = '#3f8fb0';
  c.lineWidth = 3;
  for (let x = 0; x < 512; x += 64) { c.beginPath(); c.arc(x + 32, 64, 26, 0, 7); c.stroke(); }
  c.strokeStyle = '#f2f1e6';
  c.lineWidth = 8;
  c.lineCap = 'round';
  for (let x = 12; x < 500; x += 22) {
    c.beginPath();
    c.moveTo(x, 98);
    c.lineTo(x + 3, 30 + random() * 26);
    if (random() > 0.35) c.quadraticCurveTo(x + 20, 105, x + 24, 72 + random() * 24);
    c.stroke();
  }
}, [5, 1.25]);

const lattice = () => canvas(128, 128, c => {
  c.clearRect(0, 0, 128, 128);
  c.strokeStyle = '#e6dfcf';
  c.lineWidth = 9;
  for (const [x, y] of [[0, 0], [64, 0], [0, 64], [64, 64]]) {
    c.beginPath();
    for (let i = 0; i <= 6; i++) c.lineTo(x + 32 + Math.cos((i * Math.PI) / 3) * 30, y + 32 + Math.sin((i * Math.PI) / 3) * 34);
    c.stroke();
  }
}, [0.9, 0.9]);

/** Concrete sun screens of the seventies: rows of rounded openings. */
const screen = (css: string, back: string, size: number) => canvas(256, 256, c => {
  c.fillStyle = css;
  c.fillRect(0, 0, 256, 256);
  c.fillStyle = back;
  for (const [x, y] of [[0, 0], [128, 0], [64, 128], [192, 128], [-64, 128]]) {
    c.beginPath();
    c.moveTo(x + 64, y + 6);
    c.quadraticCurveTo(x + 118, y + 50, x + 104, y + 118);
    c.lineTo(x + 24, y + 118);
    c.quadraticCurveTo(x + 10, y + 50, x + 64, y + 6);
    c.fill();
    c.fillStyle = css;
    c.fillRect(x + 60, y, 8, 120);
    c.fillStyle = back;
  }
}, [size, size]);

/** Bays of the hotel: a deep loggia behind a pale concrete frame. */
const loggias = (night: boolean) => {
  const random = dice(63);
  return canvas(512, 512, c => {
    c.fillStyle = night ? '#000' : '#cfc8b6';
    c.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const on = random() > 0.6;
      c.fillStyle = night ? (on ? '#d79a4e' : '#040506') : '#3d3a36';
      c.beginPath();
      c.moveTo(x * 64 + 8, y * 64 + 58);
      c.lineTo(x * 64 + 8, y * 64 + 24);
      c.quadraticCurveTo(x * 64 + 12, y * 64 + 8, x * 64 + 32, y * 64 + 8);
      c.quadraticCurveTo(x * 64 + 52, y * 64 + 8, x * 64 + 56, y * 64 + 24);
      c.lineTo(x * 64 + 56, y * 64 + 58);
      c.fill();
      if (night) continue;
      c.fillStyle = '#b9876b';
      c.fillRect(x * 64 + 8, y * 64 + 42, 48, 16);
    }
  }, [22, 27]);
};

/** Carved doors. */
const carving = () => canvas(256, 256, c => {
  c.fillStyle = '#5b3219';
  c.fillRect(0, 0, 256, 256);
  for (const x of [0, 128]) {
    c.fillStyle = '#75421f';
    c.fillRect(x + 8, 6, 112, 244);
    c.fillStyle = '#4a2712';
    c.fillRect(x + 20, 18, 88, 220);
    for (let y = 44; y < 240; y += 42) star(c, x + 64, y, 21, 8, 0.6, '#8d5529', 0.2);
  }
}, [1.8, 3.2]);

/** Rows of windows behind piers, with some of them lit at night. */
const windows = (wall: string, glass: string, w: number, h: number, seed: number) => {
  const random = dice(seed);
  const lit = Array.from({ length: 32 }, () => random() > 0.55);
  const draw = (night: boolean) => canvas(512, 256, c => {
    c.fillStyle = night ? '#000' : wall;
    c.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 32; i++) {
      const [x, y] = [(i % 8) * 64, Math.floor(i / 8) * 64];
      c.fillStyle = night ? (lit[i] ? '#e8b870' : '#07090c') : glass;
      c.fillRect(x + 12, y + 10, 40, 44);
      if (night) continue;
      c.fillStyle = 'rgba(255,255,255,.16)';
      c.fillRect(x + 12, y + 10, 40, 14);
      c.fillStyle = wall;
      c.fillRect(x + 30, y + 10, 4, 44);
    }
  }, [w * 8, h * 4]);
  return { map: draw(false), emissiveMap: draw(true) };
};

export interface Sign { text: string; w: number; h: number; color: string; /** Modern places write without serifs, some as if by hand. */ plain?: boolean | 'hand' }
/** All names of a landmark on one page, a line for each; the material shows them on nothing. Where the longest is no more than four metres half a page is as sharp. */
export function letters(signs: Sign[]) {
  const page = Math.max(...signs.map(s => s.w)) > 4 ? 1024 : 512;
  const map = canvas(page, 128 * signs.length, c => signs.forEach(({ text, w, h, color, plain }, i) => {
    const ratio = w / h;
    c.setTransform(page / (128 * ratio), 0, 0, 1, 0, 128 * i);
    c.fillStyle = color;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = plain === 'hand' ? 'italic 700 104px Georgia, serif' : plain ? '700 100px Arial, sans-serif' : '700 104px Georgia, serif';
    c.fillText(text, 64 * ratio, 68, 124 * ratio);
  }), [1, 1]);
  const material = new THREE.MeshStandardMaterial({ map, emissive: '#fff', emissiveMap: map, emissiveIntensity: 0, transparent: true, roughness: 0.6 });
  material.name = 'lit';
  return material;
}

/** Fine grain of plaster, so that a painted wall is not one flat colour. */
const grain = () => canvas(256, 256, c => {
  const random = dice(23);
  c.fillStyle = '#f4f4f4';
  c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) {
    c.fillStyle = `rgba(${random() > 0.5 ? '255,255,255' : '120,112,100'},${0.03 + random() * 0.05})`;
    c.fillRect(random() * 256, random() * 256, 1 + random() * 4, 1 + random() * 6);
  }
}, [5, 5]);

/** Panels of stone or composite, 1.2 by 0.6 m, each a little different, with dark joints. */
const panels = () => canvas(512, 512, c => {
  const random = dice(31);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) {
    const v = 232 + random() * 22;
    c.fillStyle = `rgb(${v},${v},${v})`;
    c.fillRect(x * 128, y * 64, 128, 64);
    c.strokeStyle = 'rgba(60,56,50,.5)';
    c.lineWidth = 2;
    c.strokeRect(x * 128, y * 64, 128, 64);
  }
}, [4.8, 4.8]);

/**
 * Panes: one picture to a whole number of uv. By night `share` of them are lit, each in its own way, always the same.
 * `draw` gets the part it paints: the pane as seen by day, its light, or how smooth and metallic it is (green and blue).
 */
const panes = (draw: (c: CanvasRenderingContext2D, part: 'day' | 'light' | 'gloss') => void, share: number) => {
  const [map, emissiveMap, gloss] = (['day', 'light', 'gloss'] as const).map(part => canvas(128, 128, c => draw(c, part), [1, 1]));
  gloss.colorSpace = THREE.NoColorSpace;
  const m = new THREE.MeshStandardMaterial({ map, emissiveMap, roughnessMap: gloss, metalnessMap: gloss, roughness: 1, metalness: 1, emissive: '#fff', emissiveIntensity: 0 });
  m.name = 'lit';
  m.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      vec3 luck = fract(sin(dot(floor(vEmissiveMapUv), vec2(12.9898, 78.233))) * vec3(43758.5453, 22578.1459, 19642.3490));
      totalEmissiveRadiance *= step(luck.x, ${share.toFixed(2)}) * mix(vec3(1.0, 0.74, 0.44), vec3(0.86, 0.93, 1.0), step(0.78, luck.y)) * (0.55 + 0.75 * luck.z);`);
  };
  m.customProgramCacheKey = () => `panes ${share}`;
  return m;
};
/** Glass with a frame round it and `bars` across: [x or y, from 0 to 1, thickness]. */
const pane = (frame: string, glass: [string, string], bars: ['x' | 'y', number, number][], edge = 7, curtain = false) => (c: CanvasRenderingContext2D, part: 'day' | 'light' | 'gloss') => {
  const light = part === 'light';
  const fill = c.createLinearGradient(0, 0, 0, 128);
  const [top, foot] = light ? ['#fff1d6', '#8d6b45'] : part === 'gloss' ? ['#0014d8', '#0014d8'] : glass;
  fill.addColorStop(0, top);
  fill.addColorStop(1, foot);
  c.fillStyle = fill;
  c.fillRect(0, 0, 128, 128);
  if (curtain && part !== 'gloss') {
    c.fillStyle = light ? 'rgba(90,60,30,.55)' : 'rgba(214,206,190,.34)';
    c.fillRect(0, 0, 30, 128);
    c.fillRect(98, 0, 30, 128);
  }
  c.fillStyle = light ? '#000' : part === 'gloss' ? '#008000' : frame;
  for (const [x, y, w, h] of [[0, 0, 128, edge], [0, 128 - edge, 128, edge], [0, 0, edge, 128], [128 - edge, 0, edge, 128]]) c.fillRect(x, y, w, h);
  for (const [axis, at, thick] of bars) axis === 'x' ? c.fillRect(at * 128 - thick / 2, 0, thick, 128) : c.fillRect(0, at * 128 - thick / 2, 128, thick);
};

/** Glass with pale drapes behind it in soft folds. */
const drapes = (c: CanvasRenderingContext2D, part: 'day' | 'light' | 'gloss') => {
  const fill = c.createLinearGradient(0, 0, 0, 128);
  const [top, foot] = part === 'light' ? ['#ffe9c4', '#c9a06a'] : part === 'gloss' ? ['#003c40', '#003c40'] : ['#b9bab4', '#94968f'];
  fill.addColorStop(0, top);
  fill.addColorStop(1, foot);
  c.fillStyle = fill;
  c.fillRect(0, 0, 128, 128);
  if (part !== 'gloss') for (let x = 0; x < 128; x++) {
    c.fillStyle = `rgba(52,44,36,${(0.16 + 0.16 * Math.sin(x * 0.42 + Math.sin(x * 0.11) * 2)).toFixed(3)})`;
    c.fillRect(x, 0, 1, 128);
  }
  c.fillStyle = part === 'light' ? '#000' : part === 'gloss' ? '#008000' : '#2b2f33';
  for (const [x, y, w, h] of [[0, 0, 128, 4], [0, 124, 128, 4], [0, 0, 4, 128], [124, 0, 4, 128]]) c.fillRect(x, y, w, h);
};

/** White concrete rings linked over turquoise, in the shape of open cotton bolls. */
const cotton = () => canvas(256, 256, c => {
  c.fillStyle = '#4d8682';
  c.fillRect(0, 0, 256, 256);
  const at = [[0, 0], [128, 128], [256, 0], [0, 256], [256, 256], [128, 0], [0, 128], [256, 128], [128, 256]];
  for (const [colour, wide, shift] of [['#6f7d78', 21, 3], ['#dcd8cc', 17, 0]] as const) {
    c.strokeStyle = colour;
    c.lineWidth = wide;
    for (const [x, y] of at) { c.beginPath(); c.arc(x + shift, y + shift, 58, 0, 7); c.stroke(); }
    c.fillStyle = colour;
    for (const [x, y] of at.slice(0, 5)) for (const [a, b] of [[17, 0], [-17, 0], [0, 17], [0, -17]]) { c.beginPath(); c.arc(x + a + shift, y + b + shift, 17, 0, 7); c.fill(); }
  }
}, [2.6, 2.6]);

/** Cast-iron railing 1.6 m high with gilded rings and tips. */
const railings = () => canvas(256, 128, c => {
  c.clearRect(0, 0, 256, 128);
  c.fillStyle = '#17191a';
  for (const y of [18, 74, 112]) c.fillRect(0, y, 256, 6);
  for (let x = 0; x < 256; x += 32) {
    c.fillRect(x + 13, 8, 6, 120);
    c.fillStyle = '#c9a545';
    c.beginPath();
    c.moveTo(x + 10, 14);
    c.lineTo(x + 16, 0);
    c.lineTo(x + 22, 14);
    c.fill();
    c.fillStyle = '#17191a';
  }
  c.strokeStyle = '#c9a545';
  c.lineWidth = 4;
  for (let x = 32; x < 288; x += 32) { c.beginPath(); c.arc(x, 93, 10, 0, 7); c.stroke(); }
}, [3.2, 1.6]);

/** A handful of leaves on nothing; grey, for every plant gives them its own green. */
const sprays = () => canvas(128, 128, c => {
  const random = dice(67);
  c.lineWidth = 1.5;
  for (let i = 0; i < 64; i++) {
    const v = 120 + i * 1.8 + random() * 20, long = 11 + random() * 6;
    c.setTransform(1, 0, 0, 1, 16 + random() * 96, 16 + random() * 96);
    c.rotate(random() * 7);
    c.fillStyle = `rgb(${v},${v},${v * 0.88})`;
    c.beginPath();
    c.ellipse(0, 0, long, long * 0.42, 0, 0, 7);
    c.fill();
    c.strokeStyle = 'rgba(30,40,20,.3)';
    c.beginPath();
    c.moveTo(-long, 0);
    c.lineTo(long, 0);
    c.stroke();
  }
}, [1, 1]);

type Params = THREE.MeshStandardMaterialParameters;
/** `flood`: washed with warm light from below at night; `lit`: shines by itself; `crown`: faintly by day too; `vine`: bare in winter. */
const look = (name: '' | 'flood' | 'lit' | 'crown' | 'vine', p: Params) => {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.85, ...p });
  m.name = name;
  m.userData.places = false; // what is added below asks for none, see readsPlaces()
  // Coloured vertices: their light has their colour too.
  if (p.vertexColors && name !== 'flood') m.onBeforeCompile = shader => { shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor.rgb;'); };
  if (name !== 'flood') return m;
  Object.assign(m, { emissive: new THREE.Color(p.color ?? '#fff').multiply(new THREE.Color('#ffdcb4')), emissiveMap: p.map ?? null, emissiveIntensity: 0 });
  // Lamps stand at the foot of the wall: cones of light that fade with height. Glazed domes have lamps of their own.
  const fade = (p.roughness ?? 1) < 0.3 ? 'float wash = 0.4;' : `
    float cone = 0.5 + 0.5 * cos((place.x + place.z) * 1.3);
    float wash = (0.55 + 0.6 * cone) * exp(-place.y / (4.0 + 5.0 * cone)) + 0.1 * exp(-place.y / 40.0);
    // Only walls: roofs and floors stay dark.
    vec3 facing = normalize(cross(dFdx(place), dFdy(place)));
    wash *= 1.0 - abs(facing.y);`;
  m.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 place;').replace('#include <begin_vertex>', '#include <begin_vertex>\nplace = (modelMatrix * vec4(position, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 place;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n{ ${fade} totalEmissiveRadiance *= wash; }${p.vertexColors ? '\ntotalEmissiveRadiance *= vColor.rgb;' : ''}`);
  };
  m.customProgramCacheKey = () => fade;
  return m;
};

/** Made once, on first use: the browser needs a canvas for them. */
const make = () => {
  const leaves: Params = { map: sprays(), alphaTest: 0.4, side: THREE.DoubleSide, vertexColors: true, roughness: 1 };
  const glaze = (color: string): Params => ({ color, roughness: 0.28, metalness: 0.05 });
  return {
    brick: look('flood', { map: brickwork([224, 198, 156]) }),
    oldBrick: look('flood', { map: brickwork([190, 158, 118]) }),
    redBrick: look('flood', { map: brickwork([168, 92, 66]) }),
    glazed: look('flood', { map: brickwork([214, 186, 144], true), roughness: 0.6 }),
    tile: look('flood', { map: majolica(), roughness: 0.4 }),
    whiteTile: look('flood', { map: majolica('#d5d9d6', '#5b86b8', '#7fa9c9'), roughness: 0.4 }),
    skyTile: look('flood', { map: majolica('#4f9fb8', '#d3e6e8', '#e6f0ee'), roughness: 0.4 }),
    frieze: look('flood', { map: frieze(), roughness: 0.4 }),
    turquoise: look('flood', glaze('#5a9f9c')),
    azure: look('flood', glaze('#3b7c9e')),
    green: look('flood', glaze('#40806f')),
    white: look('flood', { color: '#d8d5cc', roughness: 0.7 }),
    marble: look('flood', { color: '#cfcabf', roughness: 0.45 }),
    cream: look('flood', { color: '#d9c8a2' }),
    sand: look('flood', { color: '#c4a677' }),
    concrete: look('flood', { color: '#b9b5ac' }),
    paving: look('', { color: '#c9c2b4', roughness: 0.95 }),
    turf: look('', { color: '#5d7a3c', roughness: 1 }),
    slabs: look('', { map: slabs(), roughness: 0.85 }),
    granite: look('', { color: '#4b3f3c', roughness: 0.35 }),
    redGranite: look('', { color: '#7a4438', roughness: 0.35 }),
    dark: look('', { color: '#1b1d1f', roughness: 0.6 }),
    wood: look('', { map: carving(), roughness: 0.65 }),
    timber: look('', { color: '#7a4a28' }),
    lattice: look('', { map: lattice(), alphaTest: 0.4, side: THREE.DoubleSide }),
    gold: look('flood', { color: '#e0ae3c', metalness: 0.85, roughness: 0.25 }),
    bronze: look('', { color: '#5f5236', metalness: 0.65, roughness: 0.45 }),
    steel: look('', { color: '#aeb5b9', metalness: 0.75, roughness: 0.32 }),
    mast: look('flood', { color: '#a5adb2', metalness: 0.5, roughness: 0.29 }),
    roof: look('', { color: '#8f9794', metalness: 0.3, roughness: 0.6 }),
    redRoof: look('', { color: '#a34f3b', roughness: 0.7 }),
    greenRoof: look('', { color: '#3f7a63', roughness: 0.55 }),
    blueRoof: look('', { color: '#2d6fa8', roughness: 0.5 }),
    glass: look('lit', { color: '#2d4652', metalness: 0.75, roughness: 0.12, emissive: '#ffca85', emissiveIntensity: 0 }),
    windows: look('lit', { ...windows('#efe9dc', '#34454f', 3.2, 4.2, 5), emissive: '#fff', emissiveIntensity: 0 }),
    screen: look('flood', { map: screen('#d9d6cc', '#6c7780', 5) }),
    bigScreen: look('flood', { map: screen('#d3c7a8', '#4c4a45', 7) }),
    loggias: look('lit', { map: loggias(false), emissiveMap: loggias(true), emissive: '#fff', emissiveIntensity: 0 }),
    sky: look('flood', { color: '#5fa3bf', roughness: 0.45 }),
    blueWall: look('flood', { color: '#5f9fc4' }),
    ochre: look('flood', { color: '#cfb27c' }),
    basalt: look('', { color: '#26282b', roughness: 0.3 }),
    lamp: look('crown', { color: '#fff3d6', emissive: '#ffdf9e', emissiveIntensity: 0.15 }),
    blueLamp: look('crown', { color: '#8fb8d8', emissive: '#4f8dff', emissiveIntensity: 0.15 }),
    cotton: look('flood', { map: cotton(), roughness: 0.8 }),
    railings: look('', { map: railings(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.5 }),
    ballast: look('', { map: Object.assign(sleepers(), { repeat: new THREE.Vector2(1, 1 / 2.4) }), roughness: 1 }),
    // Windows with frames of their own in the picture: old houses, modern walls of glass, halls that are always lit.
    sash: panes(pane('#e9e6dc', ['#2b3a44', '#55656c'], [['x', 0.5, 7], ['y', 0.3, 5]], 8, true), 0.5),
    glazing: panes(pane('#2b2f33', ['#3f5e72', '#2a3f4c'], [], 4), 0.42),
    // The same where guests sit: in the evening nearly all of it is lit.
    salon: panes(pane('#2b2f33', ['#3f5e72', '#2a3f4c'], [], 4), 0.9),
    blueGlazing: panes(pane('#20303f', ['#6f9dbb', '#46708d'], [], 4), 0.42),
    tealGlazing: panes(pane('#14282f', ['#5e9aa6', '#2f6470'], [], 4), 0.2),
    drapes: panes(drapes, 1),
    bronzeGlazing: panes(pane('#33261d', ['#9a6a44', '#5c3a26'], [], 4), 0.5),
    bronzeHall: panes(pane('#33261d', ['#9a6a44', '#5c3a26'], [], 2), 1),
    mirror: panes(pane('#20303f', ['#6f9dbb', '#46708d'], [], 4), 0.05),
    lobby: panes(pane('#23262a', ['#3a4a50', '#1e2628'], [['y', 0.22, 4]], 4), 1),
    // Each takes a colour of its own: 'stone#c4a677'. All colours of one kind are drawn in one go.
    paint: look('flood', { map: grain(), vertexColors: true, roughness: 0.88 }),
    stone: look('flood', { map: panels(), vertexColors: true, roughness: 0.7 }),
    bricks: look('flood', { map: brickwork([246, 244, 240]), vertexColors: true }),
    rock: look('flood', { map: rubble(), vertexColors: true, roughness: 0.95 }),
    // Plants and cloth: no lamp washes them from below.
    leaf: look('', { vertexColors: true, roughness: 1 }),
    twig: look('', leaves),
    vine: look('vine', leaves),
    shine: look('', { vertexColors: true, roughness: 0.38, metalness: 0.35 }),
    glow: look('crown', { vertexColors: true, emissive: '#fff', emissiveIntensity: 0.15 }),
  };
};
type Made = ReturnType<typeof make>;
type Coloured = 'stone' | 'bricks' | 'rock' | 'leaf' | 'twig' | 'vine' | 'shine' | 'glow';
export type Look = Exclude<keyof Made, 'paint' | Coloured> | `${'' | Coloured}#${string}`;
let made: Made | undefined;
export const looks = () => (made ??= make());
