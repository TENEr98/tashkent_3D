import type { Fountain } from '../../engine/ground/fountains.ts';
import { centroid, inside, joinRings, project, type Pt, signedArea } from './geo.ts';

type LatLon = { lat: number; lon: number };
interface Element extends Partial<LatLon> {
  type: string;
  id: number;
  tags?: Record<string, string>;
  geometry?: LatLon[];
  members?: { type: string; role: string; geometry?: LatLon[] }[];
}
interface Basin { ring: Pt[]; holes: Pt[][]; id: string }

/** Nodes closer than this are jets of one fountain, metres. */
const TOGETHER = 12;
/** Way or node of the fountains that get a design of their own; what they look like is in fountains-layout.ts. */
const DESIGNS: Record<string, Fountain['d']> = {
  way44865277: 'cotton',
  way191744107: 'arch',
  way191744108: 'arch',
  way1332911873: 'wall',
  way44865279: 'calm', // the pool that mirrors the wall of water
  node7395172886: 'show',
};
/** The map has one point for the 200 m long fountain of Tashkent City park: it is laid along the middle of the lake, by eye. */
const SHOW: Pt[] = [[-2690, -541], [-2672, -543], [-2640, -530], [-2606, -520], [-2572, -533], [-2540, -566], [-2534, -605]];

const points = (line: LatLon[]) => line.map(p => project(p.lon, p.lat));
const pack = (line: Pt[]) => line.flatMap(p => p.map(v => Math.round(v * 10)));

function basins(e: Element): Basin[] {
  const id = `${e.type}${e.id}`;
  if (e.type === 'way') return joinRings([points(e.geometry ?? [])]).map(ring => ({ ring, holes: [], id }));
  const rings = (inner: boolean) => joinRings((e.members ?? []).filter(m => m.geometry && (m.role === 'inner') === inner).map(m => points(m.geometry!)));
  const holes = rings(true);
  return rings(false).map(ring => ({ ring, holes: holes.filter(h => inside(h[0], ring)), id }));
}
const near = ([x, z]: Pt, ring: Pt[], reach: number) => inside([x, z], ring) || ring.some(p => Math.hypot(p[0] - x, p[1] - z) < reach);

/** `places` holds the fountains, `rest` the ponds they may stand in. */
export function fountains(places: Iterable<Element>, rest: Iterable<Element>): Fountain[] {
  const mapped = [...places].filter(e => e.tags?.amenity === 'fountain' && !e.tags.building);
  const own = new Set(mapped.map(e => `${e.type}${e.id}`));
  const ponds = [...rest].filter(e => e.tags?.natural === 'water' && !own.has(`${e.type}${e.id}`)).flatMap(basins);
  const outlines = mapped.filter(e => e.type !== 'node').flatMap(e => basins(e).map(b => ({ ...b, tags: e.tags! })));
  const result: Fountain[] = [];

  const add = (id: string, tags: Record<string, string>[], at: Pt, shape: Pick<Fountain, 'p' | 'j'>, area = 0) => {
    const holds = (b: Basin) => inside(at, b.ring) && !b.holes.some(h => inside(at, h));
    const name = tags.map(t => t['name:ru'] ?? t.name).find(Boolean);
    const design = DESIGNS[id];
    const level = outlines.some(b => b.id !== id && Math.abs(signedArea(b.ring)) > area && holds(b)) ? 3 : ponds.some(holds) ? 0 : undefined;
    const off = tags.some(t => /заброш|abandoned|не работает/i.test(`${t.name} ${t['name:ru']}`) || t.disused === 'yes' || t.abandoned === 'yes');
    result.push({ ...shape, ...(name && { n: name }), ...(level !== undefined && { w: level }), ...(design && { d: design }), ...(off && { off: 1 as const }) });
  };

  const nodes = mapped.filter(e => e.type === 'node').map(e => ({ id: `node${e.id}`, tags: e.tags!, at: project(e.lon!, e.lat!) }));
  // A point on a mapped basin is the same fountain drawn twice; its name may be the only one.
  const loose = nodes.filter(n => !outlines.some(b => near(n.at, b.ring, 2)));
  for (const b of outlines) {
    add(b.id, [b.tags, ...nodes.filter(n => near(n.at, b.ring, 2)).map(n => n.tags)], centroid(b.ring), { p: pack(b.ring) }, Math.abs(signedArea(b.ring)));
  }
  while (loose.length) {
    const group = [loose.pop()!];
    for (const n of group) {
      for (let i = loose.length - 1; i >= 0; i--) if (Math.hypot(loose[i].at[0] - n.at[0], loose[i].at[1] - n.at[1]) < TOGETHER) group.push(...loose.splice(i, 1));
    }
    const show = group.find(n => DESIGNS[n.id] === 'show');
    const first = show ?? group[0];
    add(first.id, group.map(n => n.tags), first.at, { j: pack(show ? SHOW : group.map(n => n.at)) });
  }
  return result;
}
