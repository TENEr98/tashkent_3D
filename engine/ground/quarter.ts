import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Building, Cell, Mark } from '../types.ts';
import { Kind } from '../types.ts';
import { areaGeometry, arrowGeometry, boardGeometry, bridgeGeometry, buildingGeometry, capGeometry, cornerGeometry, crossingGeometry, deckGeometry, detailGeometry, fenceGeometry, footGeometry, frontLights, goreGeometry, holeGeometry, kerbGeometry, markingGeometry, middleGeometry, panelGeometry, pavementGeometry, pitGeometry, railGeometry, ribbonGeometry, roadGeometry, signGeometry, spanGeometry, stainGeometry, stopGeometry, trackGeometry, worksGeometry } from './geometry.ts';
import { pitch } from './pitch.ts';

// What a square of the city is made of, worked out from its map. It knows neither the scene nor the page, so it can run beside them in a thread of
// its own, see masons.ts: while a quarter is being built the picture goes on moving.

/** The names of the materials the scene paints with. */
export type Look =
  | 'green' | 'pitch' | 'bank' | 'turf' | 'court' | 'chalk' | 'goal' | 'net' | 'water' | 'apron' | 'plaza' | 'runway' | 'ballast' | 'rail' | 'path' | 'street' | 'avenue' | 'paint' | 'dashes' | 'stains' | 'arrows'
  | 'chevrons' | 'kerb' | 'railing' | 'guard' | 'concrete' | 'deck' | 'gravel' | 'deckPath' | 'pits' | 'pothole' | 'manhole' | 'signFaces' | 'boards' | 'pavement' | 'walls' | 'glass' | 'trim' | 'foot';

/** One shape with one look. `order`: what is painted on the ground is painted in this order, from below zero; solid things have 0. */
export interface Part {
  look: Look;
  order: number;
  geometry: THREE.BufferGeometry;
  /** Throws a shadow. */
  solid?: boolean;
  /** Walls: which of the houses given stand in this shape, the first point of each, and the first corner of every wall wide enough to hide what is behind it. */
  houses?: { which: number[]; starts: number[]; facades: number[] };
  /** The feet of houses: where light falls on the ground out of their doors and shops, x, z and kind. */
  lights?: number[];
}

/** `houses` are the buildings of the square that no famous place stands in for. */
export function quarter(cell: Cell, houses: Building[]): Part[] {
  const parts: Part[] = [];
  const add = (look: Look, order: number, geometry: THREE.BufferGeometry, more?: Partial<Part>) => void parts.push({ look, order, geometry, ...more });
  const areas = (kind: string, look: Look, order: number) => {
    const list = cell.areas.filter(a => a.k === kind);
    if (list.length) add(look, order, areaGeometry(list));
  };
  const roads = (c: number, look: Look, order: number) => {
    const list = cell.roads.filter(r => r.c === c && !r.y);
    if (!list.length) return;
    const geometry = c < 2 ? roadGeometry(list) : mergeGeometries([ribbonGeometry(list), capGeometry(list)]);
    // Only the asphalt of avenues is worn along the lanes.
    if (c !== 1) geometry.deleteAttribute('lane');
    add(look, order, geometry);
  };
  areas('green', 'green', -19);
  // Fields of odd shape keep a plain patch of grass; the others are laid over it.
  const odd = cell.areas.filter(a => a.k === 'pitch' && !pitch(a.p, 'other'));
  if (odd.length) add('pitch', -18, areaGeometry(odd));
  // Every shore has a strip of concrete or trodden earth.
  const shores = cell.areas.filter(a => a.k === 'water').map(a => ({ p: [...a.p, a.p[0], a.p[1]], w: 34 }));
  const banks = [...cell.waterways.map(({ p, w }) => ({ p, w: w + 32 })), ...shores];
  if (banks.length) add('bank', -17.5, ribbonGeometry(banks));
  const fields = cell.areas.filter(a => a.k === 'pitch').map(a => pitch(a.p, a.s ?? 'other')).filter(f => !!f);
  if (fields.length) {
    const [grown, laid] = [true, false].map(natural => fields.filter(f => f.natural === natural).map(f => f.surface));
    if (grown.length) add('turf', -17.9, mergeGeometries(grown));
    if (laid.length) add('court', -17.9, mergeGeometries(laid));
    add('chalk', -17.8, mergeGeometries(fields.map(f => f.lines)));
    const [frames, nets] = [fields.map(f => f.frames).filter(g => !!g), fields.map(f => f.nets).filter(g => !!g)];
    if (frames.length) add('goal', 0, mergeGeometries(frames), { solid: true });
    if (nets.length) add('net', 0, mergeGeometries(nets));
  }
  areas('water', 'water', -17);
  if (cell.waterways.length) add('water', -17, ribbonGeometry(cell.waterways));
  areas('apron', 'apron', -16);
  areas('plaza', 'plaza', -16);
  roads(4, 'runway', -15);
  const tracks = cell.roads.filter(t => t.c === 2);
  if (tracks.length) {
    const { bed, rails } = railGeometry(tracks);
    add('ballast', 0, bed);
    for (const g of rails) add('rail', 0, g);
  }
  roads(3, 'path', -13);
  roads(0, 'street', -11);
  roads(1, 'avenue', -10);
  painted(cell, add);
  if (cell.fences.length) {
    const { kerb, panels } = fenceGeometry(cell.fences);
    add('kerb', 0, kerb);
    add('railing', 0, panels, { solid: true });
  }
  if (cell.kerbs) add('kerb', 0, kerbGeometry(cell.kerbs));
  if (cell.guards) add('guard', 0, panelGeometry(cell.guards, 0, 0.8, 4));
  raised(cell, add);
  if (cell.holes.length) {
    add('pothole', -8, holeGeometry(cell.holes, false));
    add('manhole', -8, holeGeometry(cell.holes, true));
  }
  const posts: THREE.BufferGeometry[] = [];
  if (cell.signs) {
    const signs = signGeometry(cell.signs);
    posts.push(signs.posts);
    add('signFaces', 0, signs.faces);
  }
  if (cell.boards) {
    const boards = boardGeometry(cell.boards);
    posts.push(boards.posts);
    add('boards', 0, boards.faces);
  }
  if (posts.length) add('concrete', 0, mergeGeometries(posts), { solid: true });
  if (cell.pavements.length) {
    const { top, stone } = pavementGeometry(cell.pavements);
    add('pavement', 0, top);
    add('kerb', 0, stone);
  }
  for (const tower of [false, true]) {
    const which = houses.flatMap((b, i) => ((b.k === Kind.tower) === tower ? [i] : []));
    if (!which.length) continue;
    const { geometry, starts, facades } = buildingGeometry(which.map(i => houses[i]));
    add(tower ? 'glass' : 'walls', 0, geometry, { solid: true, houses: { which, starts, facades } });
  }
  return parts;
}

type Add = (look: Look, order: number, geometry: THREE.BufferGeometry, more?: Partial<Part>) => void;

/** Everything painted on level roads, and the asphalt in their corners. */
function painted(cell: Cell, add: Add) {
  const tapers = cornerGeometry(cell.tapers ?? []);
  const lines = [tapers.line, stopGeometry(cell.stops ?? []), crossingGeometry(cell.crossings)].filter(g => g.index!.count);
  if (lines.length) add('paint', -9, mergeGeometries(lines));
  if (cell.tapers) add('avenue', -10, tapers.surface);
  if (cell.corners) add('avenue', -11, cornerGeometry(cell.corners).surface);
  if (cell.middles) add('avenue', -10.5, middleGeometry(cell.middles));
  const stains = stainGeometry(cell.stops ?? []);
  if (stains.index!.count) add('stains', -9.5, stains);
  if (cell.arrows) add('arrows', -8, arrowGeometry(cell.arrows));
  const gores = cell.gores?.filter(g => !g.y);
  if (!gores?.length) return;
  const { surface, hatching } = goreGeometry(gores);
  // Drawn in the order of the paint on the ground, not by height.
  add('avenue', -10, surface);
  add('chevrons', -9, hatching);
}

/** Bridges with their ramps, and underpasses. */
function raised(cell: Cell, add: Add) {
  const up = cell.roads.filter(r => r.y);
  const solids = [bridgeGeometry(up), spanGeometry(cell.spans ?? []), trackGeometry(cell.tracks ?? []), worksGeometry(cell.works ?? [])].filter(g => g.getAttribute('position').count);
  if (solids.length) add('concrete', 0, mergeGeometries(solids), { solid: true });
  if (!up.length) return;
  for (const [list, look] of [[up.filter(r => r.c < 2), 'deck'], [up.filter(r => r.c === 2), 'gravel'], [up.filter(r => r.c === 3), 'deckPath']] as const) {
    if (list.length) add(look, 0, look === 'deck' ? roadGeometry(list) : mergeGeometries([deckGeometry(list), capGeometry(list)]), { solid: true });
  }
  const pits = pitGeometry(up);
  if (pits.index!.count) add('pits', -2, pits);
  const gores = cell.gores?.filter(g => g.y);
  if (gores?.length) {
    const { surface, hatching } = goreGeometry(gores);
    add('deck', 0, surface);
    add('chevrons', 1, hatching);
  }
}

/** What sticks out of walls: balconies, doors, shops; and, when `feet` are given, the dark ground along those houses. Only for squares one is close to. */
export function trims(houses: Building[], feet: Building[] = []): Part[] {
  const parts: Part[] = [{ look: 'trim', order: 0, solid: true, geometry: detailGeometry(houses) }];
  if (feet.length) parts.push({ look: 'foot', order: 1, geometry: footGeometry(feet), lights: frontLights(feet) });
  return parts;
}

/** Lane lines of the main roads of a square: on the ground, and above it on bridges. */
export function lanes(marks: Mark[]): Part[] {
  return ([[marks.filter(m => !m.y), -9], [marks.filter(m => m.y), 1]] as const).flatMap(([list, order]) => {
    const { solid, dashed } = markingGeometry(list);
    return ([['paint', solid], ['dashes', dashed]] as const).filter(([, geometry]) => geometry.index!.count).map(([look, geometry]): Part => ({ look, order, geometry }));
  });
}
