import { cityNow } from '../sky/sun.ts';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { readGltf } from '../models/assets.ts';
import { dressed, People } from '../people/people.ts';
import { domeArt, floorArt, lettering, marble, PANELS, panelArt, ribArt, signArt, vaultArt, wallArt } from './stationArt.ts';
import type { Ceiling, Design, Rings } from './design.ts';
import { StationKit } from './kit.ts';
import { fetchLight, lit, shine } from './light.ts';
import { still } from './mirror.ts';
import { readStation, type StationModel } from './model.ts';
import type { Room } from './skin.ts';
import { type Finish, Kit, LAMPS } from './stationParts.ts';
import { AWAY, TRACKS } from './timetable.ts';
import type { Place, Signs } from './signs.ts';
import { PIECE, Tunnel } from './tunnel.ts';

// x runs along the platform, its floor is at y = 0; metres.
const HALF = 50;
const WALL = 9.3;
const COLUMN = 3.4;
const RAIL = -1.1;
const BED = -1.45;
const STAIRS = { length: 6, slope: 0.5, half: 1.9 };

const plan = (side?: boolean) => (side ? { track: 2, from: 3.6, to: WALL, stairs: [6.4, -6.4] } : { track: 7.5, from: 0, to: 5.9, stairs: [0] });

export type Post = [x: number, z: number, r: number];
/** Height of the floor under a visitor, or null where one cannot stand. */
export function groundAt(design: Pick<Design, 'side' | 'ceiling'>, posts: Post[], x: number, z: number): number | null {
  const { from, to, stairs } = plan(design.side);
  const beyond = Math.abs(x) - HALF;
  if (beyond > -0.35) {
    const above = design.ceiling.kind === 'canopy' || design.ceiling.kind === 'hall';
    if (above || beyond > STAIRS.length + 1.4 || !stairs.some(s => Math.abs(z - s) < STAIRS.half - 0.3)) return null;
    return Math.max(0, Math.min(beyond, STAIRS.length)) * STAIRS.slope;
  }
  const across = Math.abs(z);
  // An island has no inner edge.
  if (across > to - 0.3 || (from && across < from + 0.3)) return null;
  return posts.some(([px, pz, r]) => Math.hypot(x - px, z - pz) < r + 0.3) ? null : 0;
}

/** Points along a vault from one wall to the other. */
const arc = (half: number, spring: number, rise: number, n: number) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * Math.PI;
    return [-Math.cos(a) * half, spring + Math.sin(a) * rise] as const;
  });
const arcLength = (line: (readonly [number, number])[]) => line.reduce((sum, [z, y], i) => (i ? sum + Math.hypot(z - line[i - 1][0], y - line[i - 1][1]) : 0), 0);

/** A strip bent along `line`, from x0 to x1; the texture runs once over the arc and every `bay` metres along. */
function bent(line: (readonly [number, number])[], x0: number, x1: number, bay: number) {
  const g = new THREE.PlaneGeometry(1, 1, 1, line.length - 1);
  const [p, uv] = [g.getAttribute('position'), g.getAttribute('uv')];
  line.forEach(([z, y], i) => {
    for (const k of [0, 1]) {
      const x = k ? x1 : x0;
      p.setXYZ(i * 2 + k, x, y, z);
      uv.setXY(i * 2 + k, x / bay, 1 - i / (line.length - 1));
    }
  });
  g.computeVertexNormals();
  return g;
}

/** `inCity`: the real city is seen around it, and a hall on the viaduct needs neither a picture of one nor the track beyond its ends. */
export function buildStation(design: Design, colour: string, month = Number(cityNow().date.slice(5, 7)), inCity = false) {
  const group = new THREE.Group();
  const kit = new Kit();
  const { ceiling, wall, columns, floor } = design;
  const above = ceiling.kind === 'canopy' || ceiling.kind === 'hall';
  const { track, from, to, stairs } = plan(design.side);
  const bay = columns?.step ?? 6.25;
  const top = columns?.rings.at(-1)![0] ?? 4.6;
  const wallTop = ceiling.kind === 'vault' ? 2.9 : ceiling.kind === 'nave' ? 4.5 : ceiling.kind === 'beams' ? top + 0.7 : ceiling.kind === 'domes' ? ceiling.spring + ceiling.rise + 0.3 : above ? 1.1 : top;
  const posts: Post[] = [];
  /** Two round tunnels begin at each end; between platforms at the sides there is no room for them, the tracks lie too near. */
  const bored = !above && !design.side;
  /** As far from the middle its rails and the walls beside them go. */
  const reach = bored ? HALF : above && inCity ? HALF + 9 : AWAY;

  const both = { side: THREE.DoubleSide, vertexColors: true };
  const materials: Record<Finish, THREE.Material> = {
    stone: new THREE.MeshStandardMaterial({ ...both, map: marble(), roughness: 0.32 }),
    plaster: new THREE.MeshStandardMaterial({ ...both, roughness: 0.9 }),
    metal: new THREE.MeshStandardMaterial({ ...both, roughness: 0.38, metalness: 0.65 }),
    glow: new THREE.MeshBasicMaterial({ ...both, toneMapped: false }),
    glass: new THREE.MeshStandardMaterial({ ...both, roughness: 0.08, transparent: true, opacity: 0.22, depthWrite: false }),
  };
  /** A surface with a picture of its own. */
  const show = (geometry: THREE.BufferGeometry, map: THREE.Texture, parameters: THREE.MeshStandardMaterialParameters = {}) => {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map, roughness: 0.8, side: THREE.DoubleSide, ...parameters }));
    group.add(mesh);
    return mesh;
  };
  const everyBay = (step: number, each: (x: number) => void) => {
    const n = Math.floor((HALF * 2) / step);
    for (let i = 0; i < n; i++) each((i - (n - 1) / 2) * step);
  };

  // Platforms: patterned floor, pale edge, yellow line.
  for (const s of design.side ? [1, -1] : [1]) {
    const [width, z] = design.side ? [to - from, (s * (to + from)) / 2] : [to * 2, 0];
    const map = floorArt(bay * 2, width, floor);
    map.repeat.set((HALF * 2) / (bay * 2), 1);
    show(new THREE.PlaneGeometry(HALF * 2, width).rotateX(-Math.PI / 2).translate(0, 0, z), map, { roughness: 0.2, color: '#b4b4b4' });
  }
  for (const s of [1, -1]) {
    const edge = s * (design.side ? from : to);
    const inward = design.side ? s : -s;
    kit.box('stone', '#c9c8c2', HALF * 2, 0.02, 0.5, 0, 0.004, edge + inward * 0.25);
    kit.box('plaster', '#e8bd1c', HALF * 2, 0.022, 0.1, 0, 0.007, edge + inward * 0.6);
    kit.box('plaster', '#3a3836', HALF * 2, -BED, 0.2, 0, BED / 2 - 0.01, edge + inward * 0.1);
    // Track bed.
    const z = s * track;
    const long = reach * 2, end = Math.min(reach, 64);
    kit.box('plaster', '#35322f', long, 0.1, 3.7, 0, BED, z);
    for (const r of [-0.795, 0.795]) kit.box('metal', '#8d8a86', long, 0.16, 0.07, 0, RAIL - 0.08, z + r);
    kit.box('plaster', '#8a5a34', long, 0.1, 0.16, 0, RAIL + 0.2, z + (design.side ? -s : s) * 1.46);
    for (let x = -end; x <= end; x += 0.8) kit.box('plaster', '#4a4038', 0.24, 0.12, 2.5, x, RAIL - 0.2, z);
  }

  // Walls with the name of the station; names and panels stand in the middle of a bay.
  if (!above) {
    const base = design.side ? 0 : 0.35;
    const length = 12.5;
    const map = wallArt(length, wallTop - base, wall);
    map.repeat.set((HALF * 2) / length, 1);
    const name = lettering(design.latin, wall.letters, 0.62);
    // Between arches there is less room for a long name.
    const fit = ceiling.kind === 'domes' && ceiling.arches ? Math.min(1, 4.9 / name.w) : 1;
    const h = wallTop - base;
    const y = wall.motif === 'cosmos' ? base + h * 0.47 : wall.motif === 'band' ? wallTop - h * 0.215 : wall.motif === 'relief' || wall.motif === 'mosaic' ? wallTop - 0.3 : wall.motif === 'waves' ? 2.2 : wall.motif === 'cotton' ? wallTop - 0.42 : Math.min(wallTop - 0.75, 2.75);
    for (const s of [1, -1]) {
      const turn = s > 0 ? Math.PI : 0;
      show(new THREE.PlaneGeometry(HALF * 2, h).rotateY(turn).translate(0, base + h / 2, s * WALL), map, { roughness: wall.motif === 'cosmos' ? 0.28 : 0.45 });
      kit.box('stone', wall.plinth, HALF * 2, base - BED, 0.16, 0, (base + BED) / 2, s * (WALL - 0.04));
      for (const x of [-34.375, 3.125, 34.375]) show(new THREE.PlaneGeometry(name.w * fit, 0.62 * fit).rotateY(turn).translate(x, y, s * (WALL - 0.03)), name.texture, { transparent: true, roughness: 0.4 });
      if (wall.panels) for (const [i, x] of [-40.625, -21.875, -9.375, 9.375, 21.875, 40.625].entries()) panel(wall.panels, x, base + h * (wall.panels === 'cosmos' ? 0.49 : 0.5), s, i + (s > 0 ? 6 : 0));
    }
  }
  function panel(kind: keyof typeof PANELS, x: number, y: number, s: number, n: number) {
    const { w, h, round, frame } = PANELS[kind];
    const z = s * (WALL - 0.12);
    const turn = s > 0 ? Math.PI : 0;
    show((round ? new THREE.CircleGeometry(w / 2, 40) : new THREE.PlaneGeometry(w, h)).rotateY(turn).translate(x, y, z), panelArt(kind, n), { roughness: 0.5 });
    if (!round) {
      for (const u of [-1, 1]) {
        kit.box('stone', frame, 0.2, h + 0.4, 0.2, x + u * (w / 2 + 0.1), y, z);
        kit.box('stone', frame, w, 0.2, 0.2, x, y + u * (h / 2 + 0.1), z);
      }
      return;
    }
    kit.add('stone', new THREE.TorusGeometry(w / 2 + 0.04, 0.09, 8, 48).translate(x, y, z), frame);
    if (kind === 'friendship') kit.add('stone', new THREE.RingGeometry(w / 2 + 0.1, w / 2 + 0.45, 40).rotateY(turn).translate(x, y, z), '#eeeeea');
    // Two fans of glazed ribs, blue over the medallion and white under it.
    if (kind === 'cosmos') {
      const tones = ['#2447a8', '#3f74c4', '#6ea6d8', '#8fc0e2'];
      tones.forEach((css, i) => {
        for (const up of [true, false]) kit.add('stone', new THREE.TorusGeometry(w / 2 + 0.17 + i * 0.1, 0.05, 6, 30, 2.3).rotateZ(up ? 0.42 : Math.PI + 0.42).translate(x, y, z), up ? css : ['#e9e6e2', '#d3dfe6', '#9cc4dc', '#5d92c8'][i]);
      });
    }
  }

  if (columns) {
    const at = design.side ? [0] : [COLUMN, -COLUMN];
    const foot = Math.max(...columns.rings.filter(([y]) => y < 1.8).map(([, r]) => r));
    // Between the tracks a column goes down to the bed.
    const rings: Rings = design.side ? [[BED, columns.rings[0][1], columns.rings[0][2]], ...columns.rings] : columns.rings;
    const x0 = columns.step / 2;
    for (let x = x0 - HALF; x < HALF; x += columns.step) {
      for (const z of at) {
        kit.turned('stone', columns.sides, rings, x, z, columns.fluted);
        if (!design.side) posts.push([x, z, foot * (columns.sides === 4 ? 1.15 : 1)]);
        if (columns.strip) for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
          const r = columns.rings[1][1] + 0.01;
          kit.box('stone', columns.strip, dx ? 0.04 : 0.2, 3.3, dz ? 0.04 : 0.2, x + dx * r, 2.05, z + dz * r);
          for (let y = 0.55; y < 3.6; y += 0.3) kit.add('metal', new THREE.OctahedronGeometry(0.06).scale(dx ? 0.5 : 1, 1.6, dz ? 0.5 : 1).translate(x + dx * (r + 0.02), y, z + dz * (r + 0.02)), '#d9c48a');
        }
      }
    }
  }
  if (above) shelter(ceiling.kind === 'hall', ceiling.kind === 'canopy' && ceiling.closed);
  else {
    cover(ceiling);
    ends();
  }

  function cover(c: Ceiling) {
    if (c.kind === 'beams') {
      kit.box('plaster', c.css, HALF * 2, 0.1, WALL * 2, 0, wallTop + 0.05, 0);
      for (let x = -HALF; x <= HALF; x += bay / 4) kit.box('plaster', c.css, 0.26, 0.62, WALL * 2, x, wallTop - 0.3, 0);
      // Light lies between the beams.
      for (let x = bay / 8 - HALF; x < HALF; x += bay / 4) for (const [z, w] of design.side ? [[6.3, 3], [-6.3, 3]] : [[0, 5.2]]) kit.box('glow', '#fffaf0', 0.5, 0.02, w, x, wallTop - 0.02, z);
      for (const z of design.side ? [0] : [COLUMN, -COLUMN]) {
        kit.box('plaster', c.css, HALF * 2, 0.75, 0.9, 0, top + 0.36, z);
        const inner = z - Math.sign(z) * 0.5;
        if (c.cornice === 'gold') for (let x = 1 - HALF; x < HALF; x += 1.25) kit.add('metal', new THREE.SphereGeometry(0.24, 10, 6).scale(1.2, 0.8, 0.7).translate(x, top + 0.15, inner), '#c79a3c');
        if (c.cornice === 'lattice') for (let x = 0.4 - HALF; x < HALF; x += 0.8) for (const y of [0.18, 0.52]) kit.add('plaster', new THREE.TorusGeometry(0.15, 0.03, 4, 8).translate(x, top + y, inner), '#b9b9b2');
        if (c.cornice === 'tubes') for (let x = 0.12 - HALF; x < HALF; x += 0.24) kit.box('plaster', '#c5c6be', 0.1, 0.5, 0.12, x, top + 0.2, inner);
        if (c.cornice) for (let x = 1.6 - HALF; x < HALF; x += 3.125) kit.box('glow', '#ffffff', 1.4, 0.07, 0.09, x, top - 0.08, inner - Math.sign(z) * 0.1);
      }
    }
    if (c.kind === 'vault') {
      const line = arc(WALL, wallTop, 3.3, 36);
      const length = arcLength(line);
      const lit = { emissive: '#ffffff', emissiveIntensity: 0.14 };
      if (c.skin === 'pyramids') {
        const cell = (HALF * 2) / 90;
        for (let i = 0; i < 90; i++) {
          for (let j = 0; j < 36; j += 2) {
            const [a, b] = [line[j], line[j + 2]];
            const [x0, x1] = [i * cell - HALF, (i + 1) * cell - HALF];
            const mid = line[j + 1];
            // The crown is smooth, and the points stand out below it.
            const out = Math.abs(j + 1 - 18) < 3 ? 0.02 : 0.24;
            const r = Math.hypot(mid[0] / WALL, (mid[1] - wallTop) / 3.3);
            const tip = [(x0 + x1) / 2, mid[1] - ((mid[1] - wallTop) / 3.3 / r) * out, mid[0] - (mid[0] / WALL / r) * out];
            const corner = [[x0, a[1], a[0]], [x1, a[1], a[0]], [x1, b[1], b[0]], [x0, b[1], b[0]]];
            const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(corner.flatMap((p, k) => [...p, ...corner[(k + 1) % 4], ...tip])), 3));
            kit.add('plaster', g, c.css, true);
          }
        }
      } else {
        const step = c.skin === 'straps' ? 12.5 : 6.25;
        const map = vaultArt(step, length, c.css, c.skin);
        show(bent(line, -HALF, HALF, step), map, { ...lit, emissiveMap: map });
      }
      if (c.ribs) {
        const { step, width, art, css } = c.ribs;
        const map = ribArt(width, length, art, css);
        const inner = line.map(([z, y]) => [z * 0.985, y - 0.13 * ((y - wallTop) / 3.3) - 0.01] as const);
        const strips: THREE.BufferGeometry[] = [];
        for (let x = step / 2 - HALF; x < HALF; x += step) {
          strips.push(bent(inner, x - width / 2, x + width / 2, width));
          for (const e of [-width / 2, width / 2]) {
            const side = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(line.slice(1).flatMap(([z, y], i) => {
              const [p, q, r] = [line[i], inner[i], inner[i + 1]];
              return [x + e, p[1], p[0], x + e, q[1], q[0], x + e, r[1], r[0], x + e, p[1], p[0], x + e, r[1], r[0], x + e, y, z];
            })), 3));
            kit.add('plaster', side, css, true);
          }
          // Down to the plinth, as the photographs show.
          if (art === 'ceramic') for (const s of [1, -1]) kit.box('stone', css, width, wallTop - 0.35, 0.14, x, (wallTop + 0.35) / 2, s * (WALL - 0.08));
        }
        const strip = mergeGeometries(strips);
        // Every rib shows its own ornament across, whatever its place.
        const uv = strip.getAttribute('uv');
        for (let i = 0; i < uv.count; i++) uv.setX(i, i % 2);
        show(strip, map, { ...lit, emissiveMap: map });
      }
      // Light hidden in the cornice washes the vault.
      for (const s of [1, -1]) {
        kit.box('plaster', '#5a5650', HALF * 2, 0.16, 0.34, 0, wallTop, s * (WALL - 0.17));
        kit.box('glow', '#fff4de', HALF * 2, 0.03, 0.12, 0, wallTop + 0.1, s * (WALL - 0.14));
      }
    }
    if (c.kind === 'nave') {
      const map = vaultArt(6.25, 9, c.css);
      show(bent(arc(COLUMN - 0.45, 4.75, 1.7, 24), -HALF, HALF, 6.25), map, { emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.3 });
      for (const s of [1, -1]) {
        kit.box('plaster', c.css, HALF * 2, 0.55, 1, 0, 4.58, s * COLUMN);
        kit.box('glow', '#fffaf0', HALF * 2, 0.03, 0.1, 0, 4.87, s * (COLUMN - 0.55));
        // A quarter vault over the track.
        const side = Array.from({ length: 9 }, (_, i) => [s * (COLUMN + 0.5 + (WALL - COLUMN - 0.5) * (i / 8)), 4.4 + Math.sin((i / 8) * Math.PI) * 0.7] as const);
        show(bent(side, -HALF, HALF, 6.25), map);
        for (let x = 1.6 - HALF; x < HALF; x += 3.125) kit.box('glow', '#ffffff', 1.3, 0.06, 0.1, x, 4.42, s * (COLUMN + 0.62));
      }
    }
    if (c.kind === 'grid') {
      kit.box('plaster', c.css, HALF * 2, 0.1, WALL * 2, 0, top + 0.4, 0);
      for (let x = -HALF; x <= HALF; x += 0.5) kit.box('plaster', '#3a3d42', 0.05, 0.12, WALL * 2, x, top + 0.06, 0);
      for (let z = -WALL; z <= WALL; z += 0.5) kit.box('plaster', '#3a3d42', HALF * 2, 0.12, 0.05, 0, top + 0.06, z);
      for (const z of [4.7, -4.7]) kit.box('glow', '#f4f7ff', HALF * 2, 0.05, 0.16, 0, top - 0.03, z);
      for (let x = 1.2 - HALF; x < HALF; x += 2.5) for (const [k, z] of [-7.8, -6.2, -1.8, 0, 1.8, 6.2, 7.8].entries()) kit.add('glow', new THREE.CircleGeometry(0.08, 10).rotateX(Math.PI / 2).translate(x + (k % 2) * 1.25, top - 0.02, z), '#ffffff');
    }
    if (c.kind === 'coffers') coffers(c);
    if (c.kind === 'domes') domes(c);
  }

  function coffers(c: Extract<Ceiling, { kind: 'coffers' }>) {
    const [across, along] = c.count;
    const plate = new THREE.Shape([[-bay / 2, -WALL], [bay / 2, -WALL], [bay / 2, WALL], [-bay / 2, WALL]].map(([x, z]) => new THREE.Vector2(x, z)));
    const milky = c.middle === 'milkyway';
    const rows = (a: number, b: number, n: number) => Array.from({ length: n }, (_, i) => a + ((b - a) * (i + 0.5)) / n);
    const zs = milky ? [COLUMN + 0.2, -COLUMN - 0.2] : [...rows(-COLUMN + 0.5, COLUMN - 0.5, across), ...[1, -1].flatMap(s => rows(s * (COLUMN + 0.6), s * WALL, Math.max(1, across - 1)))];
    const spots = zs.flatMap(z => rows(-bay / 2, bay / 2, along).map(x => [x, z] as const));
    const turn = c.sides === 4 ? Math.PI / 4 : 0;
    const corners = (r: number, x: number, z: number) => Array.from({ length: c.sides }, (_, i) => new THREE.Vector2(x + Math.cos(turn + (i * Math.PI * 2) / c.sides) * r, z + Math.sin(turn + (i * Math.PI * 2) / c.sides) * r));
    for (const [x, z] of spots) plate.holes.push(new THREE.Path(corners(c.r, x, z).reverse()));
    if (milky) plate.holes.push(new THREE.Path([[-bay / 2 + 0.001, -1.1], [-bay / 2 + 0.001, 1.1], [bay / 2 - 0.001, 1.1], [bay / 2 - 0.001, -1.1]].map(([x, z]) => new THREE.Vector2(x, z))));
    const flat = new THREE.ShapeGeometry(plate).rotateX(Math.PI / 2);
    everyBay(bay, x0 => {
      kit.add('plaster', flat.clone().translate(x0, top, 0), c.css);
      for (const [x, z] of spots) {
        const depth = 0.42;
        kit.add('plaster', new THREE.CylinderGeometry(c.r * 0.86, c.r, depth, c.sides, 1, true, Math.PI / 2 - turn).translate(x0 + x, top + depth / 2, z), c.css, c.sides < 12);
        kit.add(c.glow ? 'glow' : 'plaster', new THREE.CircleGeometry(c.r * 0.88, c.sides, turn).rotateX(Math.PI / 2).translate(x0 + x, top + depth, z), c.back);
        if (!c.glow) kit.add('plaster', new THREE.TorusGeometry(c.r * 0.45, 0.05, 4, c.sides).rotateZ(turn).rotateX(Math.PI / 2).translate(x0 + x, top + depth - 0.03, z), c.css);
      }
      if (c.middle === 'crystal') {
        for (let i = 0; i < 49; i++) kit.add('glow', new THREE.CylinderGeometry(0.035, 0.035, 0.32 + (i % 3) * 0.1, 5).translate(x0 + ((i % 7) - 3) * 0.18, top + 0.16, (Math.floor(i / 7) - 3) * 0.18), i % 2 ? '#fff6e4' : '#e9dccb');
        for (const s of [1, -1]) kit.box('glow', '#ffffff', 0.4, 0.02, 4.2, x0 + (s * bay) / 2 - s * 0.35, top - 0.01, 0);
      }
    });
    if (!c.glow && c.middle !== 'crystal') everyBay(bay, x => kit.box('glow', '#fff8ea', 0.5, 0.03, 4.6, x + bay / 2, top - 0.02, 0));
    for (const z of [COLUMN, -COLUMN]) if (!milky) kit.box('plaster', c.css, HALF * 2, 0.4, 0.8, 0, top - 0.1, z);
    if (milky) {
      // The Milky Way: a slot full of glass bowls lit from above.
      kit.box('glow', '#c9cbb4', HALF * 2, 0.04, 2.2, 0, top + 0.75, 0);
      for (const s of [1, -1]) {
        kit.add('plaster', new THREE.PlaneGeometry(HALF * 2, 0.95).rotateX(s * 1.1).translate(0, top + 0.35, s * 1.05), '#d6d4ca');
        kit.box('plaster', '#c9c7bd', HALF * 2, 0.22, 0.3, 0, top - 0.06, s * 1.5);
        kit.box('plaster', '#24262a', HALF * 2, 0.03, 0.2, 0, top - 0.01, s * 1.85);
      }
      for (let i = 0; i < 1900; i++) {
        const [x, z] = [(i / 1900) * HALF * 2 - HALF, Math.sin(i * i) * 0.8];
        kit.add('metal', new THREE.SphereGeometry(0.17 + (i % 4) * 0.02, 6, 2, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).translate(x, top + 0.4 + Math.sin(i * 7.3) * 0.12, z), ['#e9ebd2', '#cfd6b8', '#f6f4e4', '#b9c2a4'][i % 4]);
      }
      for (const x of Array.from({ length: 32 }, (_, i) => (i - 15.5) * 3.1)) for (const s of [1, -1]) kit.box('glow', '#ffffff', 1.3, 0.05, 0.08, x, top - 0.12, s * 5.2);
    }
  }

  function domes(c: Extract<Ceiling, { kind: 'domes' }>) {
    const crown = c.spring + c.rise + 0.25;
    const art = c.dome === 'plain' ? null : domeArt(c.dome, c.domeCss);
    const caps: THREE.BufferGeometry[] = [];
    const cells = [[-WALL, -COLUMN], [-COLUMN, COLUMN], [COLUMN, WALL]];
    everyBay(bay, x0 => {
      for (const [z0, z1] of cells) {
        const [hx, hz, cz] = [bay / 2, (z1 - z0) / 2, (z0 + z1) / 2];
        const r = Math.min(hx, hz) * 0.84;
        const lift = (s: number) => c.spring + c.rise * Math.sqrt(Math.max(0, 1 - s * s));
        // Round the cell: a point on its arched edge and the point of the ring above it.
        const rim = Array.from({ length: 48 }, (_, i) => {
          const [edge, s] = [Math.floor(i / 12), ((i % 12) / 12) * 2 - 1];
          const [ux, uz] = [[s, -1], [1, s], [-s, 1], [-1, -s]][edge];
          const a = Math.atan2(uz * hz, ux * hx);
          return { low: [ux * hx, lift(s), uz * hz], high: [Math.cos(a) * r, crown, Math.sin(a) * r] };
        });
        const position: number[] = [];
        rim.forEach((p, i) => {
          const q = rim[(i + 1) % 48];
          position.push(...p.low, ...q.low, ...q.high, ...p.low, ...q.high, ...p.high);
        });
        kit.add('plaster', new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(position), 3)).translate(x0, 0, cz), c.css, true);
        const cap = new THREE.SphereGeometry(1, 36, 8, 0, Math.PI * 2, 0, Math.PI / 2);
        const [p, uv] = [cap.getAttribute('position'), cap.getAttribute('uv')];
        for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 2 + 0.5, p.getZ(i) / 2 + 0.5);
        cap.scale(r, r * (c.dome === 'flowers' ? 0.42 : 0.2), r).translate(x0, crown, cz);
        if (art) caps.push(cap);
        else kit.add('plaster', cap, c.domeCss);
        kit.add('plaster', new THREE.TorusGeometry(r, 0.07, 5, 40).rotateX(Math.PI / 2).translate(x0, crown, cz), c.domeCss);
        if (c.dome !== 'flowers') for (const turn of [0, Math.PI / 8]) kit.add('plaster', new THREE.TorusGeometry(r * 1.12, 0.045, 4, 8).rotateZ(turn).rotateX(Math.PI / 2).translate(x0, crown - 0.1, cz), '#b5b5ae');
        // Tubes behind the rim of the dome.
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2 + Math.PI / 4;
          kit.add('glow', new THREE.CylinderGeometry(0.035, 0.035, 1.1, 6).rotateZ(Math.PI / 2).rotateY(-a - Math.PI / 2).translate(x0 + Math.cos(a) * r * 0.93, crown + 0.02, cz + Math.sin(a) * r * 0.93), '#ffffff');
        }
      }
    });
    if (art) show(mergeGeometries(caps), art, { emissive: '#ffffff', emissiveMap: art, emissiveIntensity: 0.25 });
    if (!c.arches) return;
    const band = (half: number) => {
      const at = (s: number, up: number): [number, number] => [s * half, c.spring + c.rise * Math.sqrt(Math.max(0, 1 - s * s)) + up];
      const s = Array.from({ length: 25 }, (_, i) => -Math.cos((i / 24) * Math.PI));
      const shape = new THREE.Shape([...s.map(v => at(v, -0.28)), ...s.reverse().map(v => at(v, 0.12))].map(([x, y]) => new THREE.Vector2(x, y)));
      return new THREE.ExtrudeGeometry(shape, { depth: 0.8, bevelEnabled: false, curveSegments: 1 }).translate(0, 0, -0.4);
    };
    const [longways, middle, aside] = [band(bay / 2), band(COLUMN).rotateY(Math.PI / 2), band((WALL - COLUMN) / 2).rotateY(Math.PI / 2)];
    everyBay(bay, x => { for (const z of [COLUMN, -COLUMN, WALL, -WALL]) kit.add('stone', longways.clone().translate(x, 0, z), c.arches!); });
    for (let x = bay / 2 - HALF; x < HALF; x += bay) {
      kit.add('stone', middle.clone().translate(x, 0, 0), c.arches);
      for (const s of [1, -1]) {
        kit.add('stone', aside.clone().translate(x, 0, (s * (WALL + COLUMN)) / 2), c.arches);
        kit.box('stone', c.arches, 0.8, c.spring + 1.4, 0.3, x, (c.spring - 1.4) / 2, s * (WALL - 0.1));
      }
    }
  }

  /** End walls with the mouths of the tunnels and the stairs up. */
  function ends() {
    const hole = (z: number, w: number, y0: number, y1: number) => new THREE.Path([[z - w, y0], [z - w, y1 - 0.5], [z - w + 0.5, y1], [z + w - 0.5, y1], [z + w, y1 - 0.5], [z + w, y0]].map(([a, b]) => new THREE.Vector2(a, b)));
    const shape = new THREE.Shape([[-WALL, BED - 0.1], [WALL, BED - 0.1], [WALL, 8], [-WALL, 8]].map(([a, b]) => new THREE.Vector2(a, b)));
    for (const s of [1, -1]) shape.holes.push(hole(s * track, 1.72, BED, 2.75));
    for (const z of stairs) shape.holes.push(hole(z, STAIRS.half, 0.001, 2.8));
    const face = new THREE.ShapeGeometry(shape);
    const stone = wall.motif === 'cosmos' ? '#8d8f94' : wall.stone[0];
    const rows = 12;
    for (const e of [1, -1]) {
      kit.add('stone', face.clone().rotateY(Math.PI / 2).scale(1, 1, -1).translate(e * HALF, 0, 0), stone);
      if (!bored) for (const s of [1, -1]) {
        const x = (e * (HALF + AWAY)) / 2;
        for (const z of [-1.76, 1.76]) kit.box('plaster', '#24221f', AWAY - HALF, 4.4, 0.1, x, 0.7, s * track + z);
        kit.box('plaster', '#24221f', AWAY - HALF, 0.1, 3.6, x, 2.8, s * track);
        for (let d = 6; d < 90; d += 12) kit.box('glow', '#ffd9a0', 0.3, 0.08, 0.05, e * (HALF + d), 2, s * track + (design.side ? -s : s) * 1.7);
      }
      for (const z of stairs) {
        for (let i = 0; i < rows; i++) kit.box('stone', i % 2 ? '#b3b0a8' : '#bfbcb4', STAIRS.length / rows + 0.02, 0.26, STAIRS.half * 2, e * (HALF + ((i + 0.5) * STAIRS.length) / rows), (i + 0.5) * 0.25, z);
        const end = HALF + STAIRS.length;
        for (const s of [1, -1]) {
          kit.box('stone', stone, 8, 6.4, 0.1, e * (HALF + 4.05), 3, z + s * (STAIRS.half + 0.05));
          kit.add('metal', new THREE.CylinderGeometry(0.03, 0.03, Math.hypot(6, 3), 6).rotateZ(Math.PI / 2 + e * Math.atan(STAIRS.slope)).translate(e * (HALF + 3), 2.4, z + s * (STAIRS.half - 0.12)), '#c3cacd');
        }
        kit.box('stone', '#b3b0a8', 2, 0.1, STAIRS.half * 2, e * (end + 1), 2.95, z);
        kit.add('plaster', new THREE.PlaneGeometry(9, STAIRS.half * 2).rotateX(Math.PI / 2).rotateZ(e * Math.atan(STAIRS.slope)).translate(e * (HALF + 4), 4.75, z), '#dcdad4');
        kit.box('glow', '#fff4dd', 0.05, 2.2, 1.5, e * (end + 1.95), 4.1, z + 0.85);
        kit.box('glow', '#fff4dd', 0.05, 2.2, 1.5, e * (end + 1.95), 4.1, z - 0.85);
        kit.box('metal', '#2b3034', 0.1, 3.5, STAIRS.half * 2, e * (end + 2.05), 4.6, z);
        for (let i = 1; i < 4; i++) kit.box('glow', '#ffffff', 0.8, 0.05, 0.12, e * (HALF + i * 1.9), 2.75 + i * 0.95, z);
      }
    }
  }

  /** Open-air stations of the viaduct: a steel arch with glass, or the long glass hall of Texnopark. */
  function shelter(hall: boolean, closed: boolean) {
    const steel = '#e4e8ea';
    const line = hall ? ([[-WALL, 0], [-WALL, 6.3], [-4, 6.9], [4, 6.4], [WALL, 6], [WALL, 0]] as const).map(p => [...p] as const) : arc(WALL + 0.25, 0.4, 7, 28);
    if (!hall) for (let x = -HALF; x <= HALF; x += 5) {
      for (const [k, scale] of [1, 0.955].entries()) {
        const curve = new THREE.CatmullRomCurve3(line.map(([z, y]) => new THREE.Vector3(x, 0.4 + (y - 0.4) * scale, z * scale)), false, 'centripetal');
        kit.add('metal', new THREE.TubeGeometry(curve, 40, k ? 0.05 : 0.09, 6), steel);
      }
      line.forEach(([z, y], i) => {
        if (!i) return;
        const [a, b] = [line[i - 1], [z * 0.955, 0.4 + (y - 0.4) * 0.955]];
        const [dz, dy] = [b[0] - a[0], b[1] - a[1]];
        kit.add('metal', new THREE.BoxGeometry(0.04, 0.04, Math.hypot(dz, dy)).rotateX(-Math.atan2(dy, dz)).translate(x, (a[1] + b[1]) / 2, (a[0] + b[0]) / 2), steel);
      });
    }
    line.forEach(([z, y], i) => { if (i % 2 === 0 || hall) kit.box('metal', steel, HALF * 2, 0.07, 0.07, 0, y, z); });
    const roof = (part: (readonly [number, number])[], finish: Finish, css: string) => kit.add(finish, bent(part, -HALF, HALF, 5), css);
    if (hall) {
      roof(line.slice(1, 5), 'metal', '#8d9296');
      for (let z = -8.4; z < 8.6; z += 0.55) kit.box('metal', '#c9cdd0', HALF * 2, 0.05, 0.3, 0, 5.95, z);
      for (const s of [1, -1]) {
        kit.box('glass', '#a9c8d6', HALF * 2, 5.6, 0.05, 0, 3.1, s * (WALL + 0.05));
        for (let x = -HALF; x <= HALF; x += 2.5) kit.box('metal', steel, 0.1, 6, 0.14, x, 3, s * WALL);
      }
      for (let x = 2.5 - HALF; x < HALF; x += 5) for (const z of [6.4, -6.4]) kit.box('glow', '#ffffff', 1.2, 0.04, 0.3, x, 5.9, z);
    } else {
      const cut = closed ? 7 : 11;
      roof(line.slice(0, cut + 1), 'glass', '#a9cfe0');
      roof(line.slice(28 - cut), 'glass', '#a9cfe0');
      roof(line.slice(cut, 29 - cut), 'plaster', closed ? '#7b8388' : '#c3c9cc');
      kit.box('plaster', '#b9bfc2', HALF * 2, 0.06, 5, 0, 6.45, 0);
      for (let x = 2.5 - HALF; x < HALF; x += 5) for (const z of [1.5, -1.5]) kit.box('glow', '#ffffff', 0.6, 0.03, 0.6, x, 6.4, z);
    }
    for (const s of [1, -1]) {
      kit.box('stone', '#a8adb0', reach * 2, 2.4, 0.25, 0, -0.35, s * (WALL + 0.25));
      for (const y of [1.05, 1.3, 1.55]) kit.box('metal', steel, HALF * 2, 0.09, 0.05, 0, y, s * (WALL + 0.05));
    }
    kit.box('plaster', '#9a9d9e', reach * 2, 0.8, WALL * 2 + 0.7, 0, BED - 0.45, 0);
    // Glass porches with doors at both ends; the lift and the stairs down are behind them.
    const board = lettering(design.latin, '#23408f', 0.6);
    for (const e of [1, -1]) for (const z of stairs) {
      const x = e * (HALF + 1.2);
      const w = design.side ? 4 : 6.4;
      kit.box('glass', '#8fb6c6', 3, 2.9, w, x, 1.45, z);
      kit.box('plaster', '#e6e9ea', 3.4, 0.9, w + 0.4, x, 3.3, z);
      for (let i = 0; i <= 6; i++) kit.box('metal', '#5a6166', 0.09, 2.9, 0.09, x - e * 1.5, 1.45, z - w / 2 + (i * w) / 6);
      kit.box('metal', '#5a6166', 0.09, 0.09, w, x - e * 1.5, 2.2, z);
      kit.box('stone', '#a5a8aa', 5, 0.2, w + 2, x, -0.1, z);
      show(new THREE.PlaneGeometry(Math.min(board.w, w), 0.6 * Math.min(1, w / board.w)).rotateY((-e * Math.PI) / 2).translate(x - e * 1.72, 3.3, z), board.texture, { transparent: true });
    }
    // White-blue posts with signs, and planters with seats round them.
    if (!design.side) for (const x of [-30, -10, 10, 30]) {
      kit.box('stone', '#eef0f1', 0.7, 2.6, 0.7, x, 1.3, 0);
      for (const y of [0.12, 2.6, 2.75, 2.9]) kit.box('metal', '#23408f', 0.78, 0.1, 0.78, x, y, 0);
      posts.push([x, 0, 0.45]);
      kit.turned('plaster', 24, [[0, 1, '#8d9296'], [0.4, 1.05, '#a5683a'], [0.48, 1.05, '#a5683a'], [0.481, 0.5, '#8d9296'], [0.8, 0.4, '#8d9296']], x + 6, 0);
      kit.add('plaster', new THREE.CircleGeometry(1.05, 24).rotateX(-Math.PI / 2).translate(x + 6, 0.48, 0), '#a5683a');
      for (let i = 0; i < 9; i++) kit.add('plaster', new THREE.IcosahedronGeometry(0.24).translate(x + 6 + Math.sin(i * 2.4) * 0.25, 1 + (i % 3) * 0.17, Math.cos(i * 2.4) * 0.25), ['#2f5a34', '#3d6d3e', '#28502f'][i % 3]);
      posts.push([x + 6, 0, 1.05]);
    }
    if (inCity) return;
    // The city below, only as pale blocks.
    kit.box('plaster', '#8f9a80', 900, 0.1, 900, 0, -9, 0);
    for (let i = 0; i < 90; i++) {
      const [x, z, h] = [Math.sin(i * 57.3) * 380, (i % 2 ? 1 : -1) * (45 + ((i * 37) % 260)), 9 + ((i * 13) % 5) * 3];
      kit.box('plaster', ['#cfc8b8', '#d9d4c8', '#bfb9ad'][i % 3], 30 + (i % 4) * 10, h, 13, x, h / 2 - 9, z);
    }
  }

  if (design.lamps) {
    const lamp = LAMPS[design.lamps];
    const hang = ceiling.kind === 'vault' ? wallTop + 3.25 : ceiling.kind === 'nave' ? 6.4 : ceiling.kind === 'domes' ? ceiling.spring + ceiling.rise + 0.4 : top;
    // Brackets belong to the columns, everything else hangs or stands between them.
    const onColumns = ['candles', 'ice', 'fans'].includes(design.lamps);
    const side = design.lamps === 'cotton' ? 5.6 : COLUMN;
    if (onColumns) for (let x = bay / 2 - HALF; x < HALF; x += bay) lamp.build(kit, x, hang, side);
    else everyBay(lamp.step, x => {
      lamp.build(kit, x, hang, side);
      if (design.lamps === 'torch') posts.push([x, 0, 0.45]);
      if (design.lamps === 'tree') posts.push([x, 0, 1.3]);
    });
  }

  // Benches between the columns, and hanging signs.
  const seats = design.side ? [[-24, 8.6], [0, 8.6], [24, 8.6], [-24, -8.6], [0, -8.6], [24, -8.6]] : columns ? [-37.5, -12.5, 12.5, 37.5].flatMap(x => [[x, COLUMN], [x, -COLUMN]]) : above ? [] : [-25, -5, 5, 25].map(x => [x + 1.2, 0]);
  for (const [x, z] of seats) {
    for (let i = 0; i < 4; i++) kit.box('plaster', '#8a5a34', 1.9, 0.05, 0.1, x, 0.46, z - 0.18 + i * 0.12);
    for (const dx of [-0.75, 0.75]) kit.box('metal', '#26282b', 0.07, 0.44, 0.45, x + dx, 0.22, z);
    posts.push([x - 0.6, z, 0.35], [x, z, 0.35], [x + 0.6, z, 0.35]);
  }
  const sign = signArt(design.latin, colour);
  const signs: THREE.BufferGeometry[] = [];
  for (const x of [-20, 20]) for (const z of design.side ? [6.4, -6.4] : [0]) {
    for (const turn of [1, -1]) signs.push(new THREE.PlaneGeometry(3, 0.6).rotateY((turn * Math.PI) / 2).translate(x + 0.04 * turn, 3.05, z));
    kit.box('metal', '#2b2e32', 0.06, 0.66, 3.06, x, 3.05, z);
    for (const dz of [-1.2, 1.2]) kit.add('metal', new THREE.CylinderGeometry(0.012, 0.012, 2.6, 4).translate(x, 4.6, z + dz), '#6a6d70');
  }
  const boards = new THREE.Mesh(mergeGeometries(signs), new THREE.MeshBasicMaterial({ map: sign, toneMapped: false }));
  group.add(boards);

  const passengers = waiting(design, posts);
  for (const { x, z } of passengers) posts.push([x, z, 0.2]);
  const crowd = new People(dressed(month), 8, readGltf);
  group.add(...kit.meshes(materials), crowd.group);
  const { hemisphere, spots, sky } = lights(above, design.light ?? 1, design.side ? 6.4 : 0);
  group.add(hemisphere, ...spots);

  const moves = lively(group, TRACKS.map(({ sign }) => ({ at: new THREE.Vector3(0, RAIL, sign * track), way: sign })), crowd, passengers.map(p => ({ ...p, y: 0 })), Object.values(materials), bored ? HALF : 0);
  return {
    group,
    above,
    sky(night: number, sun: THREE.Vector3) {
      sky(night, sun);
      // At night panes are only seen where a lamp is mirrored in them.
      (materials.glass as THREE.MeshStandardMaterial).color.setScalar(1 - 0.82 * night);
    },
    /** Height of the floor under somebody, or null where one cannot stand. */
    ground: (x: number, z: number, _y = 0) => groundAt(design, posts, x, z),
    start: { x: -44, z: design.side ? 6.6 : 1.7 },
    /** Where one comes in from the street: at the top of the stairs. Stations of the viaduct have none. */
    top: above ? null : { x: -(HALF + STAIRS.length + 0.3), z: stairs[0] },
    /** Has the visitor gone up the stairs and out? */
    leaves: (x: number, _y = 0, _z = 0) => !above && Math.abs(x) > HALF + STAIRS.length + 0.9,
    ...moves,
    update: (now: number, eye: number, around?: Around) => moves.update(now, eye, peopled(around)),
  };
}

/** A station that comes as a file of its own, see model.ts, or is built in code: then it has `rooms` that are mirrored in its stone. */
export function furnished(model: StationModel, design: Design, colour: string, month = Number(cityNow().date.slice(5, 7)), rooms: Room[] = [], signs: Signs | null = null): Station {
  const group = new THREE.Group();
  const { hall, ups, bay, floor, exits, trains, boards, lamps } = model;
  // Parts that lie far apart are left out one by one when they are not in sight.
  if (hall) group.add(hall);
  for (const up of ups) if (up) group.add(up);
  bay?.object.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return;
    // All the pieces with one command.
    const many = new THREE.InstancedMesh(o.geometry, o.material, bay.count);
    for (let i = 0; i < bay.count; i++) many.setMatrixAt(i, new THREE.Matrix4().makeTranslation((i - (bay.count - 1) / 2) * bay.step, 0, 0).multiply(o.matrixWorld));
    many.frustumCulled = false;
    group.add(many);
  });
  if (boards.length) {
    const sign = new THREE.MeshBasicMaterial({ map: signArt(design.latin, colour), toneMapped: false });
    for (const board of boards) for (const turn of [0, Math.PI]) group.add(new THREE.Mesh(new THREE.PlaneGeometry(3, 0.6).rotateY(turn).translate(0, 0, turn ? -0.04 : 0.04).applyMatrix4(board.matrixWorld), sign));
  }
  const { hemisphere, spots, sky } = lights(false, design.light ?? 1, 0);
  // Few lamps give light, or every stone would have to ask each of them.
  const chosen = lamps.filter((_, i) => i % Math.ceil(lamps.length / 6) === 0);
  for (const spot of spots) spot.visible = !chosen.length;
  group.add(hemisphere, ...spots, ...chosen.map(({ x, y, z }) => new THREE.PointLight('#fff0d6', 26 * (design.light ?? 1), 34, 1.6).translateX(x).translateY(y).translateZ(z)));

  const people = trains.flatMap(({ at, way }, track) => Array.from({ length: 9 }, (_, n) => ({ id: n * 2 + track, x: at.x - 36 + n * 9 + Math.sin(n * 9 + track) * 1.6, at, way })).flatMap(({ id, x }) => {
    // By the edge, on whichever side of the train the platform is.
    for (const side of [-1, 1]) for (const off of [2.9, 3.4, 4]) {
      const z = at.z + side * (off + (id % 3) * 0.4), y = floor.stand(x, z, 0.1);
      if (y !== null && Math.abs(y - at.y) < 2) return [{ id, x, y, z, heading: -side * (Math.PI / 2) + Math.sin(id * 5) * 0.7 }];
    }
    return [];
  }));
  // All that stands still, without people and trains.
  const shell = [...group.children], crowd = new People(dressed(month), 8, readGltf);
  group.add(crowd.group);
  const half = bay ? bay.half : Math.max(...trains.map(({ at }) => Math.max(floor.box.max.x - at.x, at.x - floor.box.min.x)));
  const [{ at: door }] = exits, moves = lively(group, trains, crowd, people, [], half);
  return {
    group,
    above: false,
    sky,
    ground: (x: number, z: number, y = 0) => (people.some(p => Math.abs(p.y - y) < 1 && Math.hypot(x - p.x, z - p.z) < 0.5) ? null : floor.stand(x, z, y)),
    start: { x: trains[0].at.x - 40, z: [1.7, 0.9, 0, trains[0].at.z - 2.4, trains[0].at.z - 3.4].find(z => clear(floor, trains[0].at.x - 40, z)) ?? 0 },
    top: { x: door.x, y: door.y, z: door.z },
    leaves: (x: number, y = 0, z = 0) => exits.some(({ at }) => Math.abs(at.y - y) < 1 && Math.hypot(at.x - x, at.z - z) < 0.6),
    reflect(renderer: THREE.WebGLRenderer, among: THREE.Scene, strong: boolean) {
      if (!rooms.length) return;
      for (const up of ups) if (up) up.visible = true;
      const hall = new THREE.Group().add(...shell);
      for (const room of rooms) room.reflect(renderer, hall, among, strong ? 512 : 256);
      group.add(...hall.children);
      if (strong) still(...shell);
    },
    ...moves,
    update(now: number, eye: number, { y, hour, waits }: Around = { y: 0, hour: 0, waits: [] }) {
      moves.update(now, eye, peopled({ y, hour, waits }));
      signs?.tick(hour, waits);
      // From the platform one sees up the stairs only when they are not far; from upstairs never across to the other end.
      ups.forEach((up, i) => { if (up) up.visible = (i ? -eye : eye) > (y > 2 ? 0 : half - NEAR); });
    },
  };
}

/** Can one walk twenty metres along the platform from here without bumping into anything? */
const clear = (floor: StationModel['floor'], x: number, z: number) => Array.from({ length: 40 }, (_, i) => floor.stand(x + i / 2, z, 0)).every(y => y !== null && Math.abs(y) < 0.1);

/** What moves on a station, and how all of it leaves the memory. `tunnel`: where its tunnels begin, metres from the middle; 0 when it has none of its own. */
function lively(group: THREE.Group, tracks: { at: THREE.Vector3; way: number }[], crowd: People, passengers: { id: number; x: number; y: number; z: number; heading: number }[], materials: THREE.Material[], tunnel: number) {
  const pieces = Math.round((AWAY - tunnel) / PIECE), walls = tunnel ? new Tunnel(pieces * tracks.length * 2) : null;
  if (walls) group.add(walls.group);
  let seen = Infinity;
  return {
    tracks,
    /** `now` in milliseconds; `eye`: where along the platform somebody looks from. */
    update(now: number, eye: number, share = 1) {
      crowd.begin(now);
      // By the same order every time: nobody changes places when it gets empty.
      for (const { id, x, y, z, heading } of passengers) if (((id * 7) % passengers.length) < share * passengers.length) crowd.put(id, x, y, z, heading);
      crowd.end();
      if (!walls || Math.abs(eye - seen) < 5) return;
      seen = eye;
      walls.begin();
      const long = (AWAY - tunnel) / pieces;
      for (const { at } of tracks) for (const end of [1, -1]) for (let i = 0; i < pieces; i++) {
        const x = at.x + end * (tunnel + (i + 0.5) * long);
        walls.put(x, at.y, at.z, Math.abs(x - eye), long / PIECE);
      }
      walls.end();
    },
    dispose() {
      const waste = new Set<{ dispose(): void }>();
      group.traverse(o => {
        if (o instanceof THREE.InstancedMesh) waste.add(o);
        if (!(o instanceof THREE.Mesh)) return;
        waste.add(o.geometry);
        for (const material of [o.material].flat()) thrown(material, waste);
      });
      for (const material of materials) thrown(material, waste);
      walls?.dispose();
      for (const thing of waste) thing.dispose();
    },
  };
}

/** How high the visitor stands, the hour of the city and the seconds until a train stands at either platform. */
export interface Around { y: number; hour: number; waits: (number | null)[] }
/** How full a platform is at an hour, 0 to 1; our guess. After the last train nobody is left there. */
function peopled(around?: Around) {
  if (!around?.waits.length) return 1;
  const h = around.hour % 24;
  return around.waits.every(w => w === null) ? 0 : h < 6 || h >= 23 ? 0.2 : (h >= 7 && h < 10) || (h >= 17 && h < 20) ? 1 : h < 7 || h >= 21 ? 0.4 : 0.65;
}
/** So far along the platform the hall at the top of the stairs is drawn, metres. */
const NEAR = 42;

export interface Station extends Omit<ReturnType<typeof buildStation>, 'top' | 'update'> {
  top: { x: number; y?: number; z: number } | null;
  /** `now` in milliseconds; `eye` where along the platform somebody looks from. */
  update(now: number, eye: number, around?: Around): void;
  /** Once, before it is seen: lets its polished stone see the hall. `among`: the scene it will be in; `strong`: this computer can draw floors like still water. */
  reflect?(renderer: THREE.WebGLRenderer, among: THREE.Scene, strong: boolean): void;
}

/** The station from its own file, or null when that is missing or has faults: then it is built of the usual hall. */
export async function loadStation(design: Design, colour: string, month?: number, place: Place | null = null): Promise<Station | null> {
  if (!design.model) return null;
  if (design.build) {
    const [{ default: build }, light] = await Promise.all([design.build(), fetchLight(`${import.meta.env.BASE_URL}models/metro/stations/${design.model}.light`).catch((error: unknown) => void console.error(`${design.model}: no light`, error))]);
    const kit = Object.assign(new StationKit(), { place }), scene = kit.done(build(kit)), fault = light && shine(scene, light);
    if (fault) console.error(`${design.model}: ${fault}`);
    kit.bright.value *= design.light ?? 1;
    for (const mesh of lit(scene)) mesh.material.ready();
    return furnished(readStation(scene, 0, false), { ...design, light: 1 }, colour, month, kit.rooms, kit.signs);
  }
  const response = await fetch(`${import.meta.env.BASE_URL}models/metro/stations/${design.model}.glb`);
  if (!response.ok) throw new Error(`${design.model}: HTTP ${response.status}`);
  const file = await response.arrayBuffer();
  const model = readStation((await new GLTFLoader().parseAsync(file, '')).scene, file.byteLength);
  if (model.faults.length) throw new Error(`${design.model}: ${model.faults.join('; ')}`);
  return furnished(model, design, colour, month);
}

function thrown(material: THREE.Material, waste: Set<{ dispose(): void }>) {
  waste.add(material);
  for (const value of Object.values(material)) if (value instanceof THREE.Texture) waste.add(value);
}

function lights(above: boolean, strength: number, z: number) {
  // Light from below stands for what the polished floor throws back at the ceiling.
  const hemisphere = above ? new THREE.HemisphereLight('#dcebf5', '#a8a49a', 1.5) : new THREE.HemisphereLight('#fff6e8', '#cfc4b4', 0.85 * strength);
  const spots: THREE.Light[] = [-36, -12, 12, 36].map(x => new THREE.PointLight('#fff0d6', (above ? 10 : 26) * strength, 34, 1.6).translateX(x).translateY(3.9).translateZ(z));
  const sun = new THREE.DirectionalLight('#fff3dc', 1.8).translateX(60).translateY(90).translateZ(50), lamps = [...spots] as THREE.PointLight[], full = lamps[0].intensity;
  if (above) spots.push(sun);
  return {
    hemisphere, spots,
    /** In the open: how far the night has come, 0 to 1, and where the sun stands as seen from this hall. */
    sky(night: number, to: THREE.Vector3) {
      if (!above) return;
      hemisphere.intensity = 1.5 - 1.38 * night;
      sun.intensity = 2.4 * (1 - night) * THREE.MathUtils.smoothstep(to.y, 0, 0.25);
      sun.position.copy(to).multiplyScalar(110);
      for (const lamp of lamps) lamp.intensity = full * (0.4 + 1.9 * night);
    },
  };
}

/** A few passengers by the yellow line and on the way to it. They face their track, some look along it. */
function waiting(design: Design, posts: Post[]) {
  const { from, to } = plan(design.side);
  return Array.from({ length: 18 }, (_, id) => {
    const s = id % 2 ? 1 : -1;
    const x = -40 + id * 4.8 + Math.sin(id * 9) * 1.6;
    const z = s * (design.side ? from + 1.1 + (id % 3) * 0.6 : to - 1.1 - (id % 3) * 0.45);
    return { id, x, z, heading: (design.side ? -s : s) * (Math.PI / 2) + Math.sin(id * 5) * 0.7 };
  }).filter(({ x, z }) => !posts.some(([px, pz, r]) => Math.hypot(x - px, z - pz) < r + 0.5));
}
