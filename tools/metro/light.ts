// Works out the light of a station, ray by ray, and writes it where the station finds it:
//   node tools/queue.mjs -- node tools/metro/light.ts kosmonavtlar [--quick]
//   node tools/metro/light.ts kosmonavtlar --weigh     only says what it weighs and which looks weigh most
// From every corner of every shape: how much of each lamp is seen, and what is thrown back by all that can be seen, eight times over.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import * as THREE from 'three';
import { type Bays, StationKit } from '../../engine/metro/kit.ts';
import { lit, pack } from '../../engine/metro/light.ts';
import { LIMITS, readStation } from '../../engine/metro/model.ts';
import type { SkinMaterial } from '../../engine/metro/skin.ts';
import { axes, gather } from './gather.ts';
import { Rays } from './rays.ts';

const TIMES = 8;
/** How far the eye gets used to the dark: 0 not at all, 1 until everything is equally bright. And how large a place it takes in at once, metres. */
const [USED, GLANCE] = [0.3, 1.6];
/** The directions of a half-sphere, more of them where light counts for more. The same for every place: errors do not jump from corner to corner. */
const fan = (n: number) => Array.from({ length: n }, (_, i) => { const r = Math.sqrt((i + 0.5) / n), a = i * 2.399963; return [Math.cos(a) * r, Math.sin(a) * r, Math.sqrt(1 - r * r)]; });

export async function work(scene: THREE.Object3D, { rays: many = 448, lamps: looks = 160, say = (_: string) => {} } = {}) {
  const meshes = lit(scene), bay = scene.getObjectByName('bay'), { step = 0, count = 1 } = (bay?.userData ?? {}) as { step?: number; count?: number }, mine = Math.floor((count - 1) / 2);
  const counts = meshes.map(m => m.geometry.getAttribute('position').count), all = counts.reduce((a, b) => a + b, 0);
  // Every corner once, those of a repeated piece in the middle of the hall.
  const [at, out, tint] = [new Float32Array(all * 3), new Float32Array(all * 3), new Float32Array(all * 3)];
  const [corners, whose, lamps]: number[][] = [[], [], []];
  let from = 0;
  for (const { geometry: g, material, parent } of meshes) {
    const [p, n, c, index] = [g.getAttribute('position'), g.getAttribute('normal'), g.getAttribute('color'), g.index!], { glow = 0, metal = 0, clear = 0, thin } = (material as SkinMaterial).skin;
    const copies = parent?.name === 'bay' ? Array.from({ length: count }, (_, i) => (i - (count - 1) / 2) * step) : [0], home = copies.length > 1 ? copies[mine] : copies[0];
    for (let i = 0; i < p.count; i++) {
      at.set([p.getX(i) + home, p.getY(i), p.getZ(i)], (from + i) * 3);
      out.set([n.getX(i), n.getY(i), n.getZ(i)], (from + i) * 3);
      // Metal throws light back too, only not to all sides alike.
      tint.set([c.getX(i), c.getY(i), c.getZ(i)].map(v => (glow ? 0 : Math.min(0.9, v) * (1 - metal * 0.3))), (from + i) * 3);
    }
    if (clear < 0.3 && !thin) for (const x of copies) for (let i = 0; i < index.count; i += 3) {
      const three = [0, 1, 2].map(k => index.getX(i + k));
      for (const k of three) corners.push(p.getX(k) + x, p.getY(k), p.getZ(k));
      whose.push(...three.map(k => from + k));
      if (!glow) continue;
      const [a, b, d] = three.map(k => new THREE.Vector3(p.getX(k) + x, p.getY(k), p.getZ(k))), side = b.clone().sub(a).cross(d.clone().sub(a)), area = side.length() / 2, power = [c.getX(three[0]), c.getY(three[0]), c.getZ(three[0])].map(v => v * glow);
      if (area < 1e-7) continue;
      side.normalize();
      // Long lamps in short pieces, or one piece would stand for its far end too.
      // A faint ceiling that shines all over may stay in large ones.
      const parts = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(d), d.distanceTo(a)) / (glow > 20 ? 0.3 : 1.3)));
      for (let u = 0; u < parts; u++) for (let v = 0; v < parts - u; v++) for (const half of v < parts - u - 1 ? [0, 1] : [0]) {
        const [s, t] = half ? [(u + 2 / 3) / parts, (v + 2 / 3) / parts] : [(u + 1 / 3) / parts, (v + 1 / 3) / parts];
        lamps.push(...[0, 1, 2].map(k => a.getComponent(k) + (b.getComponent(k) - a.getComponent(k)) * s + (d.getComponent(k) - a.getComponent(k)) * t), ...side.toArray(), area / parts ** 2, ...power);
      }
    }
    from += p.count;
  }
  const rays = new Rays(Float32Array.from(corners)), owner = Uint32Array.from(whose);
  say(`${all} точек, ${owner.length / 3} треугольников, ${lamps.length / 10} кусочков ламп`);

  const started = Date.now(), bounce = fan(many);
  let told = started;
  // What each ray met is kept, to ask it again for every next bounce of the light.
  const { first, lead, met, mu, mv, shut } = await gather({ at, out, lamps: Float64Array.from(lamps), fan: bounce, looks }, rays, part => { if (Date.now() - told > 10_000) { told = Date.now(); say(`${Math.round(part * 100)} %`); } });
  say(`лучи: ${((Date.now() - started) / 1000).toFixed(0)} с`);
  // They take the light of their neighbours.
  // A piece of which no corner sees anything, as a tile under a relief, takes it from whoever lies nearest and looks the same way.
  const close = new Map<string, number[]>(), box = (i: number, a = 0, b = 0, c = 0) => `${Math.floor(at[i * 3] * 2) + a} ${Math.floor(at[i * 3 + 1] * 2) + b} ${Math.floor(at[i * 3 + 2] * 2) + c}`;
  for (let i = 0; i < all; i++) if (!shut[i]) { const key = box(i), list = close.get(key); if (list) list.push(i); else close.set(key, [i]); }
  const nearest = new Map<number, number>();
  const heal = (v: Float32Array) => {
    const left = Uint8Array.from(shut);
    for (let round = 0; round < 12; round++) {
      const [sum, n] = [new Float32Array(all * 3), new Uint16Array(all)];
      for (let t = 0; t < owner.length; t += 3) for (let p = 0; p < 3; p++) for (let q = 0; q < 3; q++) if (left[owner[t + p]] && !left[owner[t + q]]) { n[owner[t + p]]++; for (let c = 0; c < 3; c++) sum[owner[t + p] * 3 + c] += v[owner[t + q] * 3 + c]; }
      let more = false;
      for (let i = 0; i < all; i++) if (left[i] && n[i]) { for (let c = 0; c < 3; c++) v[i * 3 + c] = sum[i * 3 + c] / n[i]; left[i] = 0; more = true; }
      if (!more) break;
    }
    for (let i = 0; i < all; i++) if (left[i]) {
      if (!nearest.has(i)) {
        let [best, found] = [0.36, -1];
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) for (const j of close.get(box(i, a, b, c)) ?? []) {
          const d = (at[i * 3] - at[j * 3]) ** 2 + (at[i * 3 + 1] - at[j * 3 + 1]) ** 2 + (at[i * 3 + 2] - at[j * 3 + 2]) ** 2;
          if (d < best && out[i * 3] * out[j * 3] + out[i * 3 + 1] * out[j * 3 + 1] + out[i * 3 + 2] * out[j * 3 + 2] > 0.7) [best, found] = [d, j];
        }
        nearest.set(i, found);
      }
      const j = nearest.get(i)!;
      if (j >= 0) for (let c = 0; c < 3; c++) v[i * 3 + c] = v[j * 3 + c];
    }
  };
  heal(first);
  let now = Float32Array.from(first);
  // What lies a finger away from a bulb shines so much that the few rays which happen to meet it would leave bright specks far off.
  const most = 30 * (Float32Array.from({ length: all }, (_, i) => first[i * 3] + first[i * 3 + 1] + first[i * 3 + 2]).sort()[Math.floor(all * 0.8)] / 3 || 1);
  for (let time = 0; time < TIMES; time++) {
    const next = Float32Array.from(first), last = time === TIMES - 1;
    for (let i = 0; i < all; i++) {
      if (shut[i]) continue;
      const [n, a, b] = last ? axes(out[i * 3], out[i * 3 + 1], out[i * 3 + 2]) : [];
      for (let q = 0; q < many; q++) {
        const t = met[i * many + q] - 1;
        if (t < 0) continue;
        const [p0, p1, p2] = [owner[t * 3], owner[t * 3 + 1], owner[t * 3 + 2]], [u, v] = [mu[i * many + q], mv[i * many + q]], w = 1 - u - v;
        let sum = 0;
        for (let c = 0; c < 3; c++) {
          const back = Math.min(most, now[p0 * 3 + c] * tint[p0 * 3 + c] * w + now[p1 * 3 + c] * tint[p1 * 3 + c] * u + now[p2 * 3 + c] * tint[p2 * 3 + c] * v) / many;
          next[i * 3 + c] += back;
          sum += back;
        }
        if (!last) continue;
        const [du, dv, dw] = bounce[q], part = sum / 3 / Math.max(0.1, dw);
        for (let c = 0; c < 3; c++) lead[i * 3 + c] += (a[c] * du + b[c] * dv + n[c] * dw) * part;
      }
    }
    heal(next);
    now = next;
  }
  heal(lead);
  // Corners of different pieces that meet in one place and look the same way have the same light: no seam between them.
  const meet = new Map<string, number[]>();
  for (let i = 0, piece = 0, until = counts[0]; i < all; i++) {
    while (i >= until) until += counts[++piece];
    const x = meshes[piece].parent?.name === 'bay' ? (((at[i * 3] % step) + step + 1e-4) % step).toFixed(2) : `hall ${at[i * 3].toFixed(2)}`, key = `${x} ${at[i * 3 + 1].toFixed(2)} ${at[i * 3 + 2].toFixed(2)} ${[0, 1, 2].map(c => Math.round(out[i * 3 + c] * 8)).join()}`;
    meet.set(key, [...(meet.get(key) ?? []), i]);
  }
  for (const list of meet.values()) if (list.length > 1) for (const v of [now, lead]) for (let c = 0; c < 3; c++) {
    const mean = list.reduce((sum, i) => sum + v[i * 3 + c], 0) / list.length;
    for (const i of list) v[i * 3 + c] = mean;
  }
  for (let i = 0; i < all; i++) {
    const long = Math.hypot(lead[i * 3], lead[i * 3 + 1], lead[i * 3 + 2]);
    for (let c = 0; c < 3; c++) lead[i * 3 + c] = long > 1e-9 ? lead[i * 3 + c] / long : out[i * 3 + c];
  }
  // An eye gets used to the dark, and so does whoever takes a photograph: what lies in shadow is shown lighter than it is.
  // It takes in a whole corner of the hall at once, so that edges and carving there keep all of their shadow.
  const bright = (i: number) => now[i * 3] * 0.3 + now[i * 3 + 1] * 0.6 + now[i * 3 + 2] * 0.1, usual = Float32Array.from({ length: all }, (_, i) => bright(i)).sort()[Math.floor(all * 0.7)] || 1;
  // A hall is the same again in every bay: all of it counts as one.
  const half = (step * count) / 2, along = (x: number) => (step && Math.abs(x) < half ? x - Math.floor(x / step) * step : x + 1000 * Math.sign(x)), cells = new Map<string, number[]>();
  const cell = (i: number) => [along(at[i * 3]), at[i * 3 + 1], at[i * 3 + 2]].map(v => v / GLANCE), name = (x: number, y: number, z: number) => `${x},${y},${z}`, round = step ? Math.round(step / GLANCE) : 0;
  for (let i = 0; i < all; i++) {
    const c = cell(i).map(Math.floor), key = name(c[0], c[1], c[2]), sum = cells.get(key) ?? [0, 0];
    sum[0] += Math.log(Math.max(1e-5, bright(i)));
    sum[1]++;
    cells.set(key, sum);
  }
  for (let i = 0; i < all; i++) {
    const p = cell(i), [x, y, z] = p.map(Math.floor);
    let [sum, weight] = [0, 0];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
      const u = x < 600 && round ? (((x + a) % round) + round) % round : x + a, found = cells.get(name(u, y + b, z + c));
      if (!found) continue;
      // However many corners lie there, a place counts by how near it is.
      const near = [p[0] - x - a - 0.5, p[1] - y - b - 0.5, p[2] - z - c - 0.5].reduce((w, d) => w * Math.max(0, 1 - Math.abs(d) / 1.5), 1) * Math.min(1, found[1] / 8);
      sum += (found[0] / found[1]) * near;
      weight += near;
    }
    const more = Math.min(6, (Math.exp(weight ? sum / weight : Math.log(Math.max(1e-5, bright(i)))) / usual) ** -USED);
    for (let c = 0; c < 3; c++) now[i * 3 + c] *= more;
  }
  if (step) handOver();
  return { counts, light: now, lead };

  /**
   * Past the last bay a hall goes on by itself for a few metres. The bays are all lit as the middle one is, those metres as they are: where the
   * two meet, a seam would be seen. So they begin with the light of the bay and come to their own one on the way to the end.
   */
  function handOver(reach = 3) {
    const [spot, other, side] = [(i: number, x: number) => `${x.toFixed(2)} ${at[i * 3 + 1].toFixed(2)} ${at[i * 3 + 2].toFixed(2)} ${[0, 1, 2].map(c => Math.round(out[i * 3 + c] * 8)).join()}`, new Map<string, number>(), (i: number) => Math.sign(at[i * 3])];
    const hall: number[] = [], within = (x: number) => (((x + half) % step) + step + 1e-4) % step;
    for (let i = 0, piece = 0, until = counts[0]; i < all; i++) {
      while (i >= until) until += counts[++piece];
      const where = meshes[piece].parent?.name;
      if (where === 'bay') other.set(spot(i, within(at[i * 3])), i);
      else if (where === 'hall' && Math.abs(at[i * 3]) > half - 1.5 && Math.abs(at[i * 3]) < half + reach + 1.5) hall.push(i);
    }
    const seam = hall.flatMap(i => { const j = other.get(spot(i, within(at[i * 3]))); return j === undefined ? [] : [{ i, more: [0, 1, 2].map(c => Math.min(4, Math.max(0.25, now[j * 3 + c] / Math.max(1e-5, now[i * 3 + c])))) }]; });
    const change = hall.map(i => {
      let [best, found] = [0.8, null as (typeof seam)[number] | null];
      for (const s of seam) {
        const d = Math.hypot(at[i * 3 + 1] - at[s.i * 3 + 1], at[i * 3 + 2] - at[s.i * 3 + 2]) + 0.01 * Math.abs(at[i * 3] - at[s.i * 3]);
        if (d < best && side(i) === side(s.i) && out[i * 3] * out[s.i * 3] + out[i * 3 + 1] * out[s.i * 3 + 1] + out[i * 3 + 2] * out[s.i * 3 + 2] > 0.7) [best, found] = [d, s];
      }
      const t = found ? Math.min(1, Math.max(0, (Math.abs(at[i * 3]) - Math.abs(at[found.i * 3])) / reach)) : 1;
      return found ? found.more.map(m => 1 + (m - 1) * (1 - t * t * (3 - 2 * t))) : null;
    });
    hall.forEach((i, n) => change[n]?.forEach((m, c) => { now[i * 3 + c] *= m; }));
  }
}

/** The stations that are built in code, by the name of their file. */
export const built = async (name: string) => {
  const { default: build } = (await import(`../../frontend/tashkent/stations/${name}.ts`)) as { default: (kit: StationKit) => Bays };
  const kit = new StationKit(), bay = build(kit);
  return { kit, bay, scene: kit.done(bay) };
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const quick = process.argv.includes('--quick');
  for (const name of process.argv.slice(2).filter(a => !a.startsWith('--'))) {
    const { scene, bay } = await built(name);
    if (process.argv.includes('--weigh')) {
      const { triangles, faults } = readStation(scene), heavy = lit(scene).map(({ geometry, material, parent }) => ({ count: (geometry.index!.count / 3) * (parent!.name === 'bay' ? bay.count : 1), what: `${parent!.name} ${material.name} ${(material.skin.code ?? '').replace(/\s+/g, ' ').trim().slice(0, 60)}` })).sort((a, b) => b.count - a.count);
      console.log(`${name}: сразу видно ${Math.round(triangles / 1000)} тысяч треугольников из ${LIMITS.triangles / 1000}`, faults.join('; '));
      for (const { count, what } of heavy.slice(0, 12)) console.log(String(count).padStart(7), what);
      continue;
    }
    const { counts, light, lead } = await work(scene, { ...(quick && { rays: 64, lamps: 24 }), say: text => console.log(`${name}: ${text}`) });
    const file = join(dirname(fileURLToPath(import.meta.url)), '../../frontend/public/models/metro/stations', `${name}.light`), bytes = gzipSync(pack(counts, light, lead), { level: 9 });
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, bytes);
    console.log(`${file}: ${(bytes.length / 1024).toFixed(0)} КБ`);
  }
}
