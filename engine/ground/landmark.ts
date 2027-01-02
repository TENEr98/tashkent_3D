import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { city } from '../city.ts';
import { entranceIndex } from '../metro/stationEntrances.ts';
import { firstView } from '../models/assets.ts';
import { type Building, CELL, type Cell, cellOrigin, Kind, type Stadium, type Transport } from '../types.ts';
import { projection } from './geo.ts';
import { toSegment } from './kit.ts';
import { stadium } from './stadium.ts';

type Ring = [x: number, z: number, radius: number];
export interface Landmark {
  name: string;
  /** Checked facts for the card. */
  about: string;
  /** Circles, x z radius, inside which the plain buildings of the map give way. */
  clear: Ring[];
  /** Circles in which only trees, benches, monuments and the cars of the yards give way: a terrace, a place for the cars of guests. */
  open?: Ring[];
  /**
   * One of the many small places of a city: it is drawn only from this near, metres.
   * From further off the house of the map stands for it, as high, decimetres, and in the same colours.
   */
  close?: { within: number; c: string; rc: string; h?: number };
  /** Where a front leans on the ground floor of a house which stays as it is, x z and half its width: behind it that house has no doors, shops and balconies of its own. */
  fronts?: Ring[];
  /** Where the front looks: one arrives from that side. */
  face: [x: number, z: number];
  /** Metres, for what is taller than forty: from so much further it is seen and has to be built. */
  high?: number;
  /** First year it can be seen in the history of the city; without it, always. */
  since?: number;
  /** No page for search engines: too small for one, or its picture is still to be taken. */
  page?: false;
  /** The list of the site it belongs to, museums for one. */
  kind?: string;
  /** Pages that say so, for the card, and the day they were last read. */
  sources?: string[];
  checked?: string;
  /** Said when nobody is let in now: closed for repairs since when. */
  closed?: string;
  /** Open and close, o'clock, for a place with guests; without them as most cafes are. */
  hours?: [open: number, close: number];
  /** Tables, bays and lamps of a place with guests go into userData.hosting of the group, see people/dining.ts. */
  build(): THREE.Group;
  /** Called once, when somebody comes near: adds what is too heavy to fetch for everybody. */
  near?(group: THREE.Group): Promise<unknown>;
}

/** From how far a famous place is drawn, metres: the taller, the further. */
export const seenFrom = (metres: number) => 2500 + metres * 80;

/** Stadiums come from the map, so their place is known only when it has loaded. */
export function arena(s: Stadium): Landmark {
  const [x, z] = middle(s.outer);
  return { name: `Стадион ${s.name}`, face: [0, 1], about: city.stadiums?.[s.name] ?? 'Городской стадион.', clear: [[x / 10, z / 10, 0]], build: () => stadium(s) };
}

const middle = (p: number[]): [x: number, z: number] => {
  let [x, z] = [0, 0];
  for (let i = 0; i < p.length; i += 2) {
    x += p[i];
    z += p[i + 1];
  }
  return [(x * 2) / p.length, (z * 2) / p.length];
};
const within = (x: number, z: number, rings: Ring[]) => rings.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r);
/** Everything a landmark keeps free of trees and small things. */
const rings = ({ clear, open = [] }: Landmark) => [...clear, ...open];
/** Only the landmarks that reach a cell, for it has thousands of trees; the middle of a large building may lie in the next cell. */
const reaching = (ox: number, oz: number, edge = 300) => (city.landmarks ?? []).filter(l => rings(l).some(([x, z, r]) => Math.abs(x - ox - CELL / 2) < CELL / 2 + edge + r && Math.abs(z - oz - CELL / 2) < CELL / 2 + edge + r));

/** Buildings of a cell without those a landmark stands in for. Where a small one does so only from close by, its house stays and takes over its name and looks. */
export function plain(key: string, cell: Cell): Building[] {
  const [ox, oz] = cellOrigin(key);
  const near = reaching(ox, oz);
  const fronts = near.flatMap(l => l.fronts ?? []).map(([x, z, half]): Ring => [(x - ox) * 10, (z - oz) * 10, half * 10]);
  return cell.buildings.flatMap(b => {
    const leaning = fronts.filter(([x, z]) => b.p.some((_, i) => i % 2 === 0 && toSegment(x, z, b.p[i], b.p[i + 1], b.p[(i + 2) % b.p.length], b.p[(i + 3) % b.p.length]) < 20));
    // Also for those who look for its doors in the cell itself.
    if (leaning.length) b.fronts = leaning;
    const [x, z] = middle(b.p);
    const l = near.find(({ clear }) => within(ox + x / 10, oz + z / 10, clear));
    if (!l?.close) return l ? [] : [b];
    const { name, about, sources, checked, closed, close: { c, rc, h = b.h } } = l;
    return [{ ...b, c, rc, h, n: name, by: name, about, sources, checked, closed }];
  });
}

/** Those places of a list, `step` numbers each, decimetres from the corner of the cell, that lie outside of all these circles. */
function outside(list: number[], step: number, key: string, circles: Ring[]) {
  const [ox, oz] = cellOrigin(key), near = circles.map(([x, z, r]) => [(x - ox) * 10, (z - oz) * 10, (r * 10) ** 2]), left: number[] = [];
  if (!near.length) return list;
  for (let i = 0; i < list.length; i += step) {
    const x = list[i], z = list[i + 1];
    if (!near.some(([cx, cz, rr]) => (x - cx) ** 2 + (z - cz) ** 2 < rr)) for (let k = 0; k < step; k++) left.push(list[i + k]);
  }
  return left;
}
/** Trees of a cell that do not grow through a landmark. */
export const openTrees = (key: string, { trees }: Cell) => outside(trees, 2, key, reaching(...cellOrigin(key)).flatMap(rings));
/** Half a car, metres. */
const CAR = 2.2;
/** Cars of the yards that neither stand on the terrace of a landmark nor in the places of its guests. */
export const openCars = (key: string, { parked }: Cell) => outside(parked, 3, key, reaching(...cellOrigin(key)).flatMap(({ open = [] }) => open.map(([x, z, r]): Ring => [x, z, r + CAR])));

/** Takes the generic monuments out of the places where a landmark has its own, and benches off the stairs of the metro. */
export function clearThings({ things, entrances = [] }: Transport) {
  if (things.bench?.length && entrances.length) {
    const onStairs = entranceIndex(entrances);
    const benches = things.bench;
    const kept: number[] = [];
    for (let i = 0; i < benches.length; i += 4) {
      if (!onStairs(benches[i], benches[i + 1])) kept.push(benches[i], benches[i + 1], benches[i + 2], benches[i + 3]);
    }
    things.bench = kept;
  }
  const [full, open] = [(l: Landmark) => l.clear, (l: Landmark) => l.open ?? []].map(of => among((city.landmarks ?? []).flatMap(of)));
  for (const [kind, list] of Object.entries(things) as [keyof Transport['things'], number[]][]) {
    const monument = /statue|sculpture|bust|obelisk|stele|flame|locomotive|plane|tank/.test(kind), kept: number[] = [];
    for (let i = 0; i < list.length; i += 4) {
      const [x, z] = [list[i], list[i + 1]];
      if (!open(x, z) && !(monument && full(x, z))) kept.push(x, z, list[i + 2], list[i + 3]);
    }
    things[kind] = kept;
  }
}
/** Is a place inside one of these circles? There are a thousand of them and nine thousand things ask, so each circle is kept by the squares it touches. */
function among(rings: Ring[]) {
  const squares = new Map<string, Ring[]>(), at = (v: number) => Math.floor(v / 100);
  for (const ring of rings) {
    const [x, z, r] = ring;
    for (let a = at(x - r); a <= at(x + r); a++) for (let b = at(z - r); b <= at(z + r); b++) squares.set(`${a} ${b}`, [...(squares.get(`${a} ${b}`) ?? []), ring]);
  }
  return (x: number, z: number) => within(x, z, squares.get(`${at(x)} ${at(z)}`) ?? []);
}

/** What the card needs to know, in the shape of an ordinary building whose outline is the box round the model. */
export function card({ name, about, since, sources, checked, closed }: Landmark, group: THREE.Group): Building {
  const { min, max } = new THREE.Box3().setFromObject(group);
  return { p: [min.x, min.z, max.x, min.z, max.x, max.z, min.x, max.z].map(v => Math.round(v * 10)), h: Math.round(max.y * 10), k: Kind.public, n: name, about, y: since, sources, checked, closed };
}

const unlit = new WeakMap<THREE.Material, THREE.Material>();
/** When the last guests have gone the windows and the name of a place go dark. True when that has changed. */
export function darken(group: THREE.Group, closed: boolean) {
  if (!!group.userData.dark === closed) return false;
  group.userData.dark = closed;
  for (const part of group.children) if (part instanceof THREE.Mesh) {
    const look = part.material as THREE.MeshStandardMaterial;
    if (!closed) part.material = part.userData.lit ?? look;
    else if (look.name === 'lit') {
      part.userData.lit = look;
      // Another look with the same pictures: many places share the lit one.
      if (!unlit.has(look)) unlit.set(look, Object.assign(look.clone(), { name: '', emissiveIntensity: 0 }));
      part.material = unlit.get(look)!;
    }
  }
  return true;
}

/** Where it is and how big, as Stage.find gives it: along its own front and not along the map. */
export function measured({ name, face }: Landmark, group: THREE.Object3D) {
  const heading = Math.atan2(face[1], face[0]);
  // The city is turned for a moment, until this front looks along x; also those parts turn that were put in place by hand.
  const [home, turned] = [group.parent, new THREE.Group()];
  turned.matrixWorld.makeRotationY(heading);
  group.parent = turned;
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group, true);
  group.parent = home;
  group.updateMatrixWorld(true);
  const [{ x, z }, size] = [box.getCenter(new THREE.Vector3()).applyMatrix4(turned.matrixWorld.invert()), box.getSize(new THREE.Vector3())];
  return { name, at: { x, y: 0, z }, heading, size: { x: size.x, y: box.max.y, z: size.z } };
}

const DOWN = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0));
/** How high one stands at a place of the city before a model: on the ground, a step or a landing. */
export function floorOf(group: THREE.Object3D, x: number, z: number) {
  DOWN.ray.origin.set(x, 2, z);
  return DOWN.intersectObjects(group.children.filter(c => c.name !== 'fine'))[0]?.point.y ?? 0;
}

/** Where a model stands in the way of somebody on foot, between the knee and the head: points every third of a metre, x and z by turns. */
export function footprint(group: THREE.Object3D) {
  const points: number[] = [];
  const seen = new Set<number>();
  const one = new THREE.Matrix4();
  group.updateMatrixWorld(true);
  group.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return;
    const { index, attributes: { position } } = o.geometry as THREE.BufferGeometry;
    // Light files count in whole steps and leave gaps between the corners: here they are metres, one after another.
    const packed = position.normalized || position instanceof THREE.InterleavedBufferAttribute;
    const p = packed ? Float32Array.from({ length: position.count * 3 }, (_, i) => position.getComponent(Math.floor(i / 3), i % 3)) : position.array;
    for (let copy = 0; copy < (o instanceof THREE.InstancedMesh ? o.count : 1); copy++) {
      const m = (o instanceof THREE.InstancedMesh ? (o.getMatrixAt(copy, one), one.premultiply(o.matrixWorld)) : o.matrixWorld).elements;
      /** A coordinate of the vertex that starts at i: 0 is x, 1 is y, 2 is z. */
      const at = (i: number, k: number) => m[k] * p[i] + m[k + 4] * p[i + 1] + m[k + 8] * p[i + 2] + m[k + 12];
      const corner = (i: number) => (index ? index.getX(i) : i) * 3;
      for (let i = 0; i < (index ?? position).count; i += 3) {
        const corners = [corner(i), corner(i + 1), corner(i + 2)];
        const [ya, yb, yc] = [at(corners[0], 1), at(corners[1], 1), at(corners[2], 1)];
        if (Math.max(ya, yb, yc) < 0.4 || Math.min(ya, yb, yc) > 1.6) continue;
        for (const height of [0.4, 0.95, 1.6]) {
          // The line in which a level plane cuts the triangle.
          const cut: number[] = [];
          for (const [s, t, from, to] of [[0, 1, ya, yb], [1, 2, yb, yc], [2, 0, yc, ya]]) if (from > height !== to > height) {
            const k = (height - from) / (to - from);
            for (const axis of [0, 2]) cut.push(at(corners[s], axis) * (1 - k) + at(corners[t], axis) * k);
          }
          if (cut.length < 4) continue;
          const parts = Math.ceil(Math.hypot(cut[2] - cut[0], cut[3] - cut[1]) / 0.35) || 1;
          for (let k = 0; k <= parts; k++) {
            const [x, z] = [cut[0] + ((cut[2] - cut[0]) * k) / parts, cut[1] + ((cut[3] - cut[1]) * k) / parts];
            const key = Math.floor(x * 3) * 200_003 + Math.floor(z * 3);
            if (seen.has(key)) continue;
            seen.add(key);
            points.push(x, z);
          }
        }
      }
    }
  });
  return points;
}

/** tashkent/community/<folder>/place.json, described in CONTRIBUTING.md. */
export interface Place {
  name: string;
  about: string;
  sources: string[];
  author: string;
  license: string;
  lat: number;
  lon: number;
  /** Where the front looks, degrees clockwise from north. */
  facing: number;
  /** Front, height and depth, metres. */
  size: [front: number, height: number, depth: number];
  /** Metres around in which the plain buildings of the map give way. */
  clear: number;
  since?: number;
}

/** The same kind of landmark, only its shape comes from a file. The front of the model looks along +z. */
export function fromFile(place: Place, model: string): Landmark {
  const [x, z] = projection(city.at).project(place.lon, place.lat);
  const turn = Math.PI - (place.facing * Math.PI) / 180;
  return {
    name: place.name,
    about: `${place.about} Модель: ${place.author}, ${place.license}.`,
    clear: [[x, z, place.clear]],
    face: [Math.sin(turn), Math.cos(turn)],
    since: place.since,
    build() {
      const group = new THREE.Group();
      group.position.set(x, 0, z);
      group.rotation.y = turn;
      const [front, height, depth] = place.size;
      // Unseen, but it can be clicked and measured before the model has come.
      const box = new THREE.Mesh(new THREE.BoxGeometry(front, height, depth).translate(0, height / 2, 0), new THREE.MeshStandardMaterial());
      box.visible = false;
      group.add(box);
      // shortcut: every model is loaded once the city stands, by distance when there are more than about fifty.
      firstView.then(() => new GLTFLoader().loadAsync(model)).then(
        ({ scene }) => {
          scene.traverse(o => { o.castShadow = o.receiveShadow = true; });
          group.add(scene);
        },
        error => console.error(`${place.name}: no model`, error),
      );
      return group;
    },
  };
}
