// Works out the light of a station, ray by ray, and writes it where the station finds it:
//   node tools/queue.mjs -- node tools/metro/light.ts kosmonavtlar [--quick]
// From every corner of every shape: how much of each lamp is seen, and what is thrown back by all that can be seen, eight times over.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import * as THREE from 'three';
import { StationKit } from '../../engine/metro/kit.ts';
import { lit, pack } from '../../engine/metro/light.ts';
import type { SkinMaterial } from '../../engine/metro/skin.ts';
import { Rays } from './rays.ts';

const [TIMES, TINY] = [8, 0.004];
/** How far the eye gets used to the dark: 0 not at all, 1 until everything is equally bright. */
const USED = 0.3;
/** The directions of a half-sphere, more of them where light counts for more. The same for every place: errors do not jump from corner to corner. */
const fan = (n: number) => Array.from({ length: n }, (_, i) => { const r = Math.sqrt((i + 0.5) / n), a = i * 2.399963; return [Math.cos(a) * r, Math.sin(a) * r, Math.sqrt(1 - r * r)]; });

export function work(scene: THREE.Object3D, { rays: many = 224, lamps: looks = 64, say = (_: string) => {} } = {}) {
  const meshes = lit(scene), bay = scene.getObjectByName('bay'), { step = 0, count = 1 } = (bay?.userData ?? {}) as { step?: number; count?: number }, mine = Math.floor((count - 1) / 2);
  const counts = meshes.map(m => m.geometry.getAttribute('position').count), all = counts.reduce((a, b) => a + b, 0);
  // Every corner once, those of a repeated piece in the middle of the hall.
  const [at, out, tint] = [new Float32Array(all * 3), new Float32Array(all * 3), new Float32Array(all * 3)];
  const [corners, whose, lamps]: [number[], number[], { p: number[]; n: number[]; area: number; power: number[] }[]] = [[], [], []];
  let from = 0;
  for (const { geometry: g, material, parent } of meshes) {
    const [p, n, c, index] = [g.getAttribute('position'), g.getAttribute('normal'), g.getAttribute('color'), g.index!], { glow = 0, metal = 0, clear = 0 } = (material as SkinMaterial).skin;
    const copies = parent?.name === 'bay' ? Array.from({ length: count }, (_, i) => (i - (count - 1) / 2) * step) : [0], home = copies.length > 1 ? copies[mine] : copies[0];
    for (let i = 0; i < p.count; i++) {
      at.set([p.getX(i) + home, p.getY(i), p.getZ(i)], (from + i) * 3);
      out.set([n.getX(i), n.getY(i), n.getZ(i)], (from + i) * 3);
      // Metal throws light back too, only not to all sides alike.
      tint.set([c.getX(i), c.getY(i), c.getZ(i)].map(v => (glow ? 0 : Math.min(0.9, v) * (1 - metal * 0.3))), (from + i) * 3);
    }
    if (clear < 0.5) for (const x of copies) for (let i = 0; i < index.count; i += 3) {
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
        lamps.push({ p: [0, 1, 2].map(k => a.getComponent(k) + (b.getComponent(k) - a.getComponent(k)) * s + (d.getComponent(k) - a.getComponent(k)) * t), n: side.toArray(), area: area / parts ** 2, power });
      }
    }
    from += p.count;
  }
  const rays = new Rays(Float32Array.from(corners)), owner = Uint32Array.from(whose);
  say(`${all} точек, ${owner.length / 3} треугольников, ${lamps.length} кусочков ламп`);

  const [first, lead] = [new Float32Array(all * 3), new Float32Array(all * 3)], bounce = fan(many), shut = new Uint8Array(all);
  // What each ray met, to ask it again for every next bounce of the light.
  const [met, mu, mv] = [new Int32Array(all * many).fill(-1), new Float32Array(all * many), new Float32Array(all * many)];
  const [n, a, b] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], pick = new Float64Array(lamps.length);
  const axes = (i: number) => {
    n.fromArray(out, i * 3).normalize();
    a.set(Math.abs(n.x) > 0.9 ? 0 : 1, Math.abs(n.x) > 0.9 ? 1 : 0, 0).cross(n).normalize();
    b.copy(n).cross(a);
  };
  const started = Date.now();
  for (let i = 0, told = 0; i < all; i++) {
    axes(i);
    const [x, y, z] = [at[i * 3] + n.x * TINY, at[i * 3 + 1] + n.y * TINY, at[i * 3 + 2] + n.z * TINY];
    // Lamps are looked at by how much they could give here.
    let sum = 0;
    for (let k = 0; k < lamps.length; k++) {
      const { p, n: m, area, power } = lamps[k], dx = p[0] - x, dy = p[1] - y, dz = p[2] - z, d2 = dx * dx + dy * dy + dz * dz + 1e-4, here = dx * n.x + dy * n.y + dz * n.z, there = -(dx * m[0] + dy * m[1] + dz * m[2]);
      if (here > 0 && there > 0) sum += (here * there * area * (power[0] + power[1] + power[2])) / (d2 * d2);
      pick[k] = sum;
    }
    if (sum > 0) for (let q = 0, k = 0; q < looks; q++) {
      const want = ((q + 0.5) / looks) * sum;
      while (pick[k] < want) k++;
      const { p, power } = lamps[k], d = [p[0] - x, p[1] - y, p[2] - z], far = Math.hypot(...d);
      if (rays.cast(x, y, z, d[0] / far, d[1] / far, d[2] / far, far - 0.02, true)) continue;
      const share = sum / looks / (power[0] + power[1] + power[2]) / Math.PI, turned = (d[0] * n.x + d[1] * n.y + d[2] * n.z) / far;
      for (let c = 0; c < 3; c++) {
        first[i * 3 + c] += power[c] * share;
        lead[i * 3 + c] += (d[c] / far) * (sum / looks / Math.PI / 3 / turned);
      }
    }
    let inside = 0;
    for (let q = 0; q < many; q++) {
      const [u, v, w] = bounce[q];
      if (!rays.cast(x, y, z, a.x * u + b.x * v + n.x * w, a.y * u + b.y * v + n.y * w, a.z * u + b.z * v + n.z * w)) continue;
      if (rays.behind) { inside++; continue; }
      met[i * many + q] = rays.hit;
      mu[i * many + q] = rays.u;
      mv[i * many + q] = rays.v;
    }
    // A corner inside of something else, as the floor under a column, knows nothing of light.
    shut[i] = inside > many * 0.45 ? 1 : 0;
    if (Date.now() - told > 10_000) { told = Date.now(); say(`${Math.round((i / all) * 100)} %`); }
  }
  say(`лучи: ${((Date.now() - started) / 1000).toFixed(0)} с`);
  // They take the light of their neighbours.
  const heal = (v: Float32Array) => {
    const left = Uint8Array.from(shut);
    for (let round = 0; round < 12; round++) {
      const [sum, n] = [new Float32Array(all * 3), new Uint16Array(all)];
      for (let t = 0; t < owner.length; t += 3) for (let p = 0; p < 3; p++) for (let q = 0; q < 3; q++) if (left[owner[t + p]] && !left[owner[t + q]]) { n[owner[t + p]]++; for (let c = 0; c < 3; c++) sum[owner[t + p] * 3 + c] += v[owner[t + q] * 3 + c]; }
      let more = false;
      for (let i = 0; i < all; i++) if (left[i] && n[i]) { for (let c = 0; c < 3; c++) v[i * 3 + c] = sum[i * 3 + c] / n[i]; left[i] = 0; more = true; }
      if (!more) break;
    }
  };
  heal(first);
  let now = Float32Array.from(first);
  for (let time = 0; time < TIMES; time++) {
    const next = Float32Array.from(first), last = time === TIMES - 1;
    for (let i = 0; i < all; i++) {
      if (shut[i]) continue;
      if (last) axes(i);
      for (let q = 0; q < many; q++) {
        const t = met[i * many + q];
        if (t < 0) continue;
        const [p0, p1, p2] = [owner[t * 3], owner[t * 3 + 1], owner[t * 3 + 2]], [u, v] = [mu[i * many + q], mv[i * many + q]], w = 1 - u - v;
        let sum = 0;
        for (let c = 0; c < 3; c++) {
          const back = (now[p0 * 3 + c] * tint[p0 * 3 + c] * w + now[p1 * 3 + c] * tint[p1 * 3 + c] * u + now[p2 * 3 + c] * tint[p2 * 3 + c] * v) / many;
          next[i * 3 + c] += back;
          sum += back;
        }
        if (!last) continue;
        const [du, dv, dw] = bounce[q], part = sum / 3 / Math.max(0.1, dw);
        lead[i * 3] += (a.x * du + b.x * dv + n.x * dw) * part;
        lead[i * 3 + 1] += (a.y * du + b.y * dv + n.y * dw) * part;
        lead[i * 3 + 2] += (a.z * du + b.z * dv + n.z * dw) * part;
      }
    }
    heal(next);
    now = next;
  }
  heal(lead);
  for (let i = 0; i < all; i++) {
    const long = Math.hypot(lead[i * 3], lead[i * 3 + 1], lead[i * 3 + 2]);
    for (let c = 0; c < 3; c++) lead[i * 3 + c] = long > 1e-9 ? lead[i * 3 + c] / long : out[i * 3 + c];
  }
  // An eye gets used to the dark, and so does whoever takes a photograph: what lies in shadow is shown lighter than it is.
  const bright = (i: number) => now[i * 3] * 0.3 + now[i * 3 + 1] * 0.6 + now[i * 3 + 2] * 0.1, usual = Float32Array.from({ length: all }, (_, i) => bright(i)).sort()[Math.floor(all * 0.7)] || 1;
  for (let i = 0; i < all; i++) {
    const more = Math.min(6, (Math.max(1e-5, bright(i)) / usual) ** -USED);
    for (let c = 0; c < 3; c++) now[i * 3 + c] *= more;
  }
  return { counts, light: now, lead };
}

/** The stations that are built in code, by the name of their file. */
export const built = async (name: string) => {
  const { default: build } = (await import(`../../tashkent/stations/${name}.ts`)) as { default: (kit: StationKit) => { step: number; count: number } };
  const kit = new StationKit(), bay = build(kit);
  return { kit, bay, scene: kit.done(bay) };
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const quick = process.argv.includes('--quick');
  for (const name of process.argv.slice(2).filter(a => !a.startsWith('--'))) {
    const { scene } = await built(name), { counts, light, lead } = work(scene, { ...(quick && { rays: 64, lamps: 24 }), say: text => console.log(`${name}: ${text}`) });
    const file = join(dirname(fileURLToPath(import.meta.url)), '../../public/models/metro/stations', `${name}.light`), bytes = gzipSync(pack(counts, light, lead), { level: 9 });
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, bytes);
    console.log(`${file}: ${(bytes.length / 1024).toFixed(0)} КБ`);
  }
}
