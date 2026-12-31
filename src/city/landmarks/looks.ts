import * as THREE from 'three';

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
  return t;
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

/** White letters on nothing, `ratio` times as wide as high. */
export const letters = (text: string, ratio: number) => canvas(1024, 128, c => {
  c.scale(1024 / (128 * ratio), 1);
  c.fillStyle = '#fff';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = '700 104px Georgia, serif';
  c.fillText(text, 64 * ratio, 68, 124 * ratio);
}, [1, 1]);

type Params = THREE.MeshStandardMaterialParameters;
/** `flood`: washed with warm light from below at night; `lit`: shines by itself; `glow`: faintly by day too. */
const look = (name: '' | 'flood' | 'lit' | 'crown', p: Params) => {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.85, ...p });
  m.name = name;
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
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 place;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n{ ${fade} totalEmissiveRadiance *= wash; }`);
  };
  m.customProgramCacheKey = () => fade;
  return m;
};

/** Made once, on first use: the browser needs a canvas for them. */
const make = () => {
  const glaze = (color: string): Params => ({ color, roughness: 0.28, metalness: 0.05 });
  return {
    brick: look('flood', { map: brickwork([224, 198, 156]) }),
    oldBrick: look('flood', { map: brickwork([190, 158, 118]) }),
    redBrick: look('flood', { map: brickwork([168, 92, 66]) }),
    glazed: look('flood', { map: brickwork([214, 186, 144], true), roughness: 0.6 }),
    tile: look('flood', { map: majolica(), roughness: 0.4 }),
    whiteTile: look('flood', { map: majolica('#d5d9d6', '#5b86b8', '#7fa9c9'), roughness: 0.4 }),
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
  };
};
export type Look = keyof ReturnType<typeof make>;
let made: ReturnType<typeof make> | undefined;
export const looks = () => (made ??= make());
