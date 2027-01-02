import * as THREE from 'three';
import type { Cells } from '../models/models.ts';
import type { Part } from '../models/many.ts';
import { BROKEN, wounds } from './wounds.ts';

/**
 * A lamp as it is seen from straight ahead or from behind: the one on the right, the left one is its mirror image. Metres to the side and up:
 * of a round one the middle and the radius, of any other its corners: inner low, inner high, outer high, outer low.
 */
export type Glass = [number, number, number] | [number, number, number, number, number, number, number, number];
/** Lamps of a downloaded model: how far ahead or behind they are is found on its skin. Cars made for this city know theirs by heart, see OWN in models.ts. */
export interface Lamps {
  front: Glass;
  tail: Glass;
  /** The indicator in front, when its glass is apart from the headlight. Otherwise it is the outer end of the headlight, as it always is of the tail lamp. */
  blink?: Glass;
  /** As cars were made once: that end is for the indicator alone, and there is no brake light behind the rear window. */
  old?: boolean;
  /** Two beacons on the roof, the red one on the right: metres ahead of the middle and to the side, and their halves along and across. */
  beacons?: [number, number, number, number];
}
/** What may be on. The numbers of all that is on are added up. */
export const SHINE = { lit: 1, brake: 2, left: 4, right: 8, back: 16, red: 32, blue: 64 };

/** Points along the edge of a lamp that lies on a bent skin. */
const EDGE = 14;
/** How far off the skin lamps are, and each next layer off the one below: an indicator is seen over a brake light. Metres. */
const [OFF, LAYER] = [0.012, 0.004];
/** What share of a lamp is tried, from its middle to the edge, until that lies on the car. */
const CUTS = [1, 0.94, 0.88, 0.8, 0.7, 0.6, 0.5, 0.35];
/** Which part of the width of a lamp blinks, from its outer end, and which is white when the car backs, from the inner one. */
const [BLINKS, BACKS] = [0.32, 0.25];

/** A point of a lamp: to the side, up, and, where it is known, ahead. */
type Point = number[];
const between = (a: Point, b: Point, f: number) => a.map((v, i) => v + (b[i] - v) * f);

/** Adds points to an outline until there are enough of them, always in the middle of its longest side. */
function denser(outline: Point[], count: number) {
  const points = [...outline];
  while (points.length < count) {
    const long = points.map((p, i) => Math.hypot(...points[(i + 1) % points.length].map((v, k) => v - p[k])));
    const i = long.indexOf(Math.max(...long));
    points.splice(i + 1, 0, between(points[i], points[(i + 1) % points.length], 0.5));
  }
  return points;
}
/** What of an outline is further to the side than `cut`, or nearer than that when `way` is -1. */
function beyond(outline: Point[], cut: number, way: 1 | -1) {
  return outline.flatMap((p, i) => {
    const next = outline[(i + 1) % outline.length], [a, b] = [(p[0] - cut) * way, (next[0] - cut) * way];
    return [...(a >= 0 ? [p] : []), ...(a * b < 0 ? [between(p, next, a / (a - b))] : [])];
  });
}
const outlineOf = (glass: Glass): Point[] =>
  glass.length === 3
    ? Array.from({ length: EDGE }, (_, i) => [glass[0] + glass[2] * Math.cos((i / EDGE) * Math.PI * 2), glass[1] + glass[2] * Math.sin((i / EDGE) * Math.PI * 2)])
    : [0, 2, 4, 6].map(i => [glass[i], glass[i + 1]]);

/** Lamps go round the corner of a car no steeper than this: metres back for a metre to the side. Past that one looks along its whole side. */
const STEEP = 1.6;
/** What is deeper than this behind the foremost there is seen through a hole in the model, metres. */
const HOLE = 0.75;
/** From where a model is looked at: which of x, y, z are to the side, up and towards the eye. */
const FROM = { ahead: [2, 1, 0, 1], behind: [2, 1, 0, -1], above: [0, 2, 1, 1] };
/** What of a model is seen around the places from there: nine numbers a triangle, each corner to the side, up and towards the eye. From above it is ahead, to the side and up. */
function facing(parts: Pick<Part, 'geometry'>[], from: keyof typeof FROM, places: Point[]) {
  const [u, v, d, sign] = FROM[from], seen: number[] = [];
  const [u0, u1, v0, v1] = [0, 1].flatMap(k => [Math.min(...places.map(p => p[k])), Math.max(...places.map(p => p[k]))]);
  for (const { geometry: { index, attributes: { position } } } of parts) {
    const p = position.array, count = (index ?? position).count;
    for (let i = 0; i < count; i += 3) {
      const a = (index ? index.getX(i) : i) * 3, b = (index ? index.getX(i + 1) : i + 1) * 3, c = (index ? index.getX(i + 2) : i + 2) * 3;
      if ((p[a + u] < u0 && p[b + u] < u0 && p[c + u] < u0) || (p[a + u] > u1 && p[b + u] > u1 && p[c + u] > u1) || (p[a + v] < v0 && p[b + v] < v0 && p[c + v] < v0) || (p[a + v] > v1 && p[b + v] > v1 && p[c + v] > v1)) continue;
      seen.push(p[a + u], p[a + v], sign * p[a + d], p[b + u], p[b + v], sign * p[b + d], p[c + u], p[c + v], sign * p[c + d]);
    }
  }
  return seen;
}
/** The foremost of what is seen. */
const foremost = (seen: number[]) => seen.reduce((most, v, i) => (i % 3 === 2 ? Math.max(most, v) : most), -Infinity);
/** How far towards the eye the skin is at each place; null where there is none, where something sticks out, and past the corner of the car. */
function skin(seen: number[], places: Point[]) {
  const found = places.map(() => -Infinity), deepest = foremost(seen) - HOLE;
  for (let i = 0; i < seen.length; i += 9) {
    const au = seen[i], av = seen[i + 1], ad = seen[i + 2], bu = seen[i + 3] - au, bv = seen[i + 4] - av, cu = seen[i + 6] - au, cv = seen[i + 7] - av;
    const area = bu * cv - cu * bv;
    if (area < 1e-9 && area > -1e-9) continue;
    for (let k = 0; k < places.length; k++) {
      const pu = places[k][0] - au, pv = places[k][1] - av, s = (pu * cv - cu * pv) / area, t = (bu * pv - pu * bv) / area;
      if (s < 0 || t < 0 || s + t > 1) continue;
      const at = ad + s * (seen[i + 5] - ad) + t * (seen[i + 8] - ad);
      if (at > found[k] && at > deepest) found[k] = at;
    }
  }
  const known = found.filter(Number.isFinite).sort((a, b) => a - b), middle = known[known.length >> 1] ?? 0;
  const [mu, mv] = [0, 1].map(k => places.reduce((sum, p) => sum + p[k] / places.length, 0));
  return found.map((at, k) => (Math.abs(at - middle) <= STEEP * Math.hypot(places[k][0] - mu, places[k][1] - mv) + 0.1 ? at : null));
}

/** All the lamps of a model as one more part of it: what is off is not there, see LAMPLIGHT. `userData.front` and `tail`: the hearts of the headlights and of the tail lamps, metres from the middle of the car, up, and to each side. */
export function lampsOf(parts: Pick<Part, 'geometry'>[], lamps: Lamps | Cells) {
  const [at, colours, shine, index]: number[][] = [[], [], [], []];
  /** A lamp of points: one in the middle, a ring half way to the edge where it has one, and the edge. */
  const add = (points: Point[], ring: number, css: string, what: number) => {
    const [first, { r, g, b }] = [at.length / 3, new THREE.Color(css)];
    for (const p of points) {
      at.push(...p);
      colours.push(r, g, b);
      shine.push(what);
    }
    for (let i = 0; i < ring; i++) {
      const j = (i + 1) % ring, [a, b] = [first + 1 + i, first + 1 + j];
      index.push(first, a, b);
      if (points.length > 1 + ring) index.push(a, a + ring, b + ring, a, b + ring, b);
    }
  };
  /** A lamp on one side of an end of the car. Where its points do not say how far ahead they are, it lies on the skin that is `seen` there, and what of it would stand out past the car is cut off. */
  const lay = (outline: Point[], end: 1 | -1, side: 1 | -1, css: string, what: number, layer = 0, seen?: number[]) => {
    if (outline.length < 3) return;
    const mean = (points: Point[]) => points.reduce((sum, p) => sum.map((v, i) => v + p[i] / points.length), points[0].map(() => 0));
    let edge = outline, ring: Point[] = [], middle = mean(edge);
    if (outline[0].length < 3) {
      edge = denser(outline, EDGE);
      middle = mean(edge);
      const look = (places: Point[]) => skin(seen!, places.map(([z, y]) => [side * z, y]));
      const tries: (number | null)[][] = [];
      for (const f of CUTS) {
        tries.push(look([middle, ...edge.map(p => between(middle, p, f))]));
        if (tries[0].every((_, i) => tries.some(t => t[i] !== null))) break;
      }
      // There may be a hole in the model right in the middle of a lamp: then it is as around that.
      const around = tries.map(t => t.filter(at => at !== null)).reverse().find(t => t.length) ?? [foremost(seen!)];
      middle.push(tries.map(t => t[0]).find(at => at !== null) ?? around.reduce((sum, at) => sum + at / around.length, 0));
      edge = edge.map((p, i) => {
        const cut = tries.findIndex(t => t[i + 1] !== null);
        return cut < 0 ? middle : [...between(middle, p, CUTS[cut]).slice(0, 2), tries[cut][i + 1]!];
      });
      ring = edge.map(p => between(middle, p, 0.5));
      look(ring).forEach((at, i) => { ring[i][2] = at ?? ring[i][2]; });
    }
    const off = (seen ? OFF : 0) + layer * LAYER;
    add([middle, ...ring, ...edge].map(([z, y, at]) => [(seen ? end : 1) * at + end * off, y, side * (z + off / 2)]), edge.length, css, what);
  };
  /** Height of the roof there. */
  const top = (places: Point[]) => Math.max(...skin(facing(parts, 'above', places), places).map(y => y ?? 0));

  const [known, places] = 'cones' in lamps ? [lamps, null] : [null, lamps];
  const cells = (end: 'front' | 'tail'): Point[][] => known ? known[end].map(cell => cell.map(([x, y, z]) => [z, y, x])) : [outlineOf(places![end])];
  for (const [end, glass, blink] of [[1, cells('front'), known ? known.blinks[0] : places!.blink], [-1, cells('tail'), known?.blinks[1]]] as const) {
    const blinker = blink && outlineOf(blink), all = [...glass.flat(), ...(blinker ?? [])];
    const sides = glass.flat().map(p => p[0]), inner = Math.min(...sides), wide = Math.max(...sides) - inner, cut = inner + wide * (1 - BLINKS);
    const seen = facing(parts, end > 0 ? 'ahead' : 'behind', [...all, ...all.map(([z, y]) => [-z, y])]);
    for (const side of [1, -1] as const) {
      const on = (outline: Point[], css: string, what: number, layer = 0) => lay(outline, end, side, css, what, layer, outline[0]?.length > 2 ? undefined : seen);
      const blinks = side > 0 ? SHINE.right : SHINE.left;
      if (blinker) on(blinker, '#ff9a1a', blinks, 2);
      for (const cell of glass) {
        const main = places?.old && !blinker ? beyond(cell, cut, -1) : cell;
        on(main, end > 0 ? '#fff3cf' : '#a81710', SHINE.lit);
        if (!blinker) on(beyond(cell, cut, 1), '#ff9a1a', blinks, 2);
        if (end > 0) continue;
        on(main, '#ff2a18', SHINE.brake, 1);
        on(beyond(cell, inner + wide * BACKS, -1), '#f2f5ff', SHINE.back, 2);
      }
    }
  }
  const strip = (y: number, ...x: number[]) => [[-0.15, y - 0.018, ...x], [-0.15, y + 0.018, ...x], [0.15, y + 0.018, ...x], [0.15, y - 0.018, ...x]];
  if (known) lay(strip(known.third[1], known.third[0] - 0.025), -1, 1, '#ff2a18', SHINE.brake);
  else if (!places!.old) {
    // At the top of the rear window, or in the spoiler above it, or lower: wherever there is something at the back to hold it.
    const roof = top([[0, 0]]), rear = foremost(facing(parts, 'behind', cells('tail')[0]));
    const third = [0.92, 0.96, 0.88, 0.8].map(k => strip(roof * k)).find(at => foremost(facing(parts, 'behind', at)) > rear * 0.3);
    if (third) lay(third, -1, 1, '#ff2a18', SHINE.brake, 0, facing(parts, 'behind', third));
  }

  if (places?.beacons) {
    const [x, z, along, across] = places.beacons;
    for (const [side, out, lit, what] of [[1, '#5c1014', '#ff1e1e', SHINE.red], [-1, '#14245c', '#2f6bff', SHINE.blue]] as const) {
      const ring = Array.from({ length: EDGE }, (_, i) => [Math.cos((i / EDGE) * Math.PI * 2) * along, Math.sin((i / EDGE) * Math.PI * 2) * across]);
      const roof = top(ring.map(([dx, dz]) => [x + dx, side * z + dz]));
      const dome = (grown: number) => [[x, roof + 0.13 * grown, side * z], ...ring.map(([dx, dz]) => [x + dx * 0.8 * grown, roof + 0.11 * grown, side * z + dz * 0.9 * grown]), ...ring.map(([dx, dz]) => [x + dx * grown, roof - 0.03, side * z + dz * grown])];
      add(dome(1), EDGE, out, 0);
      add(dome(1.05), EDGE, lit, what);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geometry.setAttribute('shine', new THREE.Float32BufferAttribute(shine, 1));
  geometry.setIndex(index);
  const heart = (end: 'front' | 'tail') => {
    const points = cells(end).flat(), [z, y, x] = points[0].map((_, k) => points.reduce((sum, p) => sum + p[k] / points.length, 0));
    return [Math.abs(x ?? foremost(facing(parts, end === 'front' ? 'ahead' : 'behind', [[z, y]]))), y, z];
  };
  Object.assign(geometry.userData, { front: known?.cones ?? heart('front'), tail: heart('tail') });
  return geometry;
}

/** Each vehicle says in `shines` what is on. */
export const LAMPLIGHT = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide });
LAMPLIGHT.onBeforeCompile = shader => {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>\nattribute float shine;\nattribute float shines;${BROKEN.common}`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>\nif (shine > 0.5 && mod(floor(shines / shine), 2.0) < 0.5) transformed *= 0.0;\n${BROKEN.vertex}`);
  shader.uniforms.wounds = { value: wounds.picture };
};
