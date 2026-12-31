import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Lamp, Rings } from './stationDesigns.ts';

export type Finish = 'stone' | 'plaster' | 'metal' | 'glow' | 'glass';

/** Collects painted shapes and gives one mesh per finish. */
export class Kit {
  private parts = new Map<Finish, THREE.BufferGeometry[]>();

  /** `flat` keeps the edges between faces sharp. */
  add(finish: Finish, geometry: THREE.BufferGeometry, css: string, flat = false) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    if (flat || !g.getAttribute('normal')) g.computeVertexNormals();
    const c = new THREE.Color(css);
    const [position, normal] = [g.getAttribute('position'), g.getAttribute('normal')];
    const colour = new Float32Array(position.count * 3);
    const uv = new Float32Array(position.count * 2);
    for (let i = 0; i < position.count; i++) {
      colour.set([c.r, c.g, c.b], i * 3);
      // Stone is cut across the thickest side, 2 m to a tile.
      const [nx, ny, nz] = [normal.getX(i), normal.getY(i), normal.getZ(i)].map(Math.abs);
      const [u, v] = ny > nx && ny > nz ? [position.getX(i), position.getZ(i)] : [nx > nz ? position.getZ(i) : position.getX(i), position.getY(i)];
      uv.set([u / 2, v / 2], i * 2);
    }
    g.setAttribute('color', new THREE.BufferAttribute(colour, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    this.parts.set(finish, [...(this.parts.get(finish) ?? []), g]);
  }
  box(finish: Finish, css: string, l: number, h: number, w: number, x: number, y: number, z: number) {
    this.add(finish, new THREE.BoxGeometry(l, h, w).translate(x, y, z), css);
  }
  /** A turned shape: every ring gives the colour of the stretch above it. */
  turned(finish: Finish, sides: number, rings: Rings, x: number, z: number, fluted = false) {
    // The radius of a square pillar is measured to its face, not to its corner.
    const out = sides < 6 ? 1 / Math.cos(Math.PI / sides) : 1;
    for (let i = 0; i < rings.length - 1; i++) {
      const [[y0, r0, css], [y1, r1]] = [rings[i], rings[i + 1]];
      if (y1 === y0) continue;
      const g = new THREE.CylinderGeometry(r1 * out, r0 * out, y1 - y0, sides, 1, true, Math.PI / sides);
      if (fluted) {
        const p = g.getAttribute('position');
        for (let k = 0; k < p.count; k++) if (k % (sides + 1) % 2) p.setXYZ(k, p.getX(k) * 0.86, p.getY(k), p.getZ(k) * 0.86);
      }
      const lit = css === '#fff2d0';
      this.add(lit ? 'glow' : finish, g.translate(x, (y0 + y1) / 2, z), css, sides < 12 || fluted);
    }
  }
  meshes(materials: Record<Finish, THREE.Material>) {
    return [...this.parts].map(([finish, parts]) => new THREE.Mesh(mergeGeometries(parts), materials[finish]));
  }
}

const WARM = '#ffe9bf';
const rod = (kit: Kit, x: number, z: number, from: number, to: number, r = 0.03, css = '#a8854a') => kit.add('metal', new THREE.CylinderGeometry(r, r, to - from, 6).translate(x, (from + to) / 2, z), css);
const around = (n: number, r: number, each: (x: number, z: number, i: number) => void) => {
  for (let i = 0; i < n; i++) each(Math.cos((i * Math.PI * 2) / n) * r, Math.sin((i * Math.PI * 2) / n) * r, i);
};
const bowl = (r: number, x: number, y: number, z: number, up = false) => new THREE.SphereGeometry(r, 12, 6, 0, Math.PI * 2, up ? 0 : Math.PI / 2, Math.PI / 2).translate(x, y, z);

/** Every lamp hangs from `top` in the middle of the hall; those marked `beside` go to the columns or walls at `side`. */
export const LAMPS: Record<Lamp, { step: number; build(kit: Kit, x: number, top: number, side: number): void }> = {
  // Chilonzor: a wide bronze hoop with candles on both edges.
  ring: { step: 12.5, build(kit, x, top) {
    const y = top - 1.5;
    kit.add('metal', new THREE.CylinderGeometry(1.7, 1.7, 0.24, 32, 1, true).translate(x, y, 0), '#a07f3c');
    kit.add('metal', new THREE.TorusGeometry(1.72, 0.05, 6, 32).rotateX(Math.PI / 2).translate(x, y - 0.13, 0), '#5a4526');
    around(20, 1.85, (dx, dz) => {
      kit.box('metal', '#2e2820', 0.12, 0.12, 0.12, x + dx, y - 0.02, dz);
      kit.add('glow', new THREE.CylinderGeometry(0.06, 0.05, 0.3, 7).translate(x + dx, y + 0.2, dz), WARM);
    });
    around(4, 1.68, (dx, dz) => { rod(kit, x + dx, dz, y, top + 0.1); kit.add('metal', new THREE.CylinderGeometry(0.22, 0.08, 0.1, 8).translate(x + dx, top, dz), '#c39a48'); });
  } },
  // Buyuk Ipak Yo'li: a round window of milk glass with a silver shield inside.
  skylight: { step: 9, build(kit, x, top) {
    const y = top - 0.35;
    around(28, 1, (dx, dz, i) => {
      const a = (i * Math.PI * 2) / 28;
      kit.add('glow', new THREE.RingGeometry(1.35, 2.15, 1, 1, a + 0.02, 0.185).rotateX(Math.PI / 2).translate(x, y, 0), '#fff6df');
      void dx; void dz;
    });
    kit.add('metal', new THREE.TorusGeometry(2.2, 0.09, 6, 40).rotateX(Math.PI / 2).translate(x, y, 0), '#6b5a42');
    kit.add('metal', new THREE.TorusGeometry(1.32, 0.06, 6, 36).rotateX(Math.PI / 2).translate(x, y, 0), '#8c8c88');
    kit.add('metal', new THREE.SphereGeometry(2, 28, 6, 0, Math.PI * 2, 0, 0.72).scale(1, 0.55, 1).translate(x, y - 0.8, 0), '#b9bab4');
    kit.add('plaster', new THREE.CylinderGeometry(2.25, 2.25, 0.7, 40, 1, true).translate(x, y + 0.36, 0), '#c9c9c6');
  } },
  // Mustaqillik maydoni: a cascade of glass prisms on brass rods, small ones over the tracks.
  crystal: { step: 6.25, build(kit, x, top, side) {
    kit.add('metal', new THREE.CylinderGeometry(0.5, 0.42, 0.14, 20).translate(x, top + 0.3, 0), '#b08a48');
    around(18, 1, (dx, dz, i) => {
      const [r, y] = [0.25 + (i % 3) * 0.2, top - 0.35 - ((i * 7) % 18) * 0.1];
      const [px, pz] = [x + dx * r, dz * r];
      rod(kit, px, pz, y + 0.2, top + 0.3, 0.012, '#b08a48');
      kit.add('glow', new THREE.CylinderGeometry(0.075, 0.075, 0.34, 6).translate(px, y, pz), i % 3 ? '#fff6dc' : '#ffe6b0');
      kit.add('metal', new THREE.CylinderGeometry(0.085, 0.085, 0.05, 6).translate(px, y + 0.2, pz), '#b08a48');
    });
    for (const z of [side + 1.6, -side - 1.6]) around(5, 0.18, (dx, dz, i) => {
      const y = top - 0.7 - i * 0.12;
      kit.add('glow', new THREE.CylinderGeometry(0.05, 0.05, 0.26, 6).translate(x + dx, y, z + dz), '#fff2d2');
      rod(kit, x + dx, z + dz, y + 0.13, top + 0.2, 0.01, '#8a6c3a');
    });
  } },
  // Abdulla Qodiriy: silvered arms that carry crowns of glass.
  brass: { step: 6.25, build(kit, x, top, side) {
    const y = top - 1.7;
    kit.add('metal', new THREE.SphereGeometry(0.2, 14, 10).translate(x, y, 0), '#b3aa94');
    rod(kit, x, 0, y, top, 0.03, '#b3aa94');
    around(6, 0.75, (dx, dz, i) => {
      const lift = i % 2 ? 0.75 : 0.35;
      kit.add('metal', new THREE.TorusGeometry(0.38, 0.018, 5, 10, Math.PI).rotateZ(Math.PI).rotateY(-Math.atan2(dz, dx)).translate(x + dx / 2, y + 0.1, dz / 2), '#b3aa94');
      kit.add('metal', bowl(0.17, x + dx, y + lift, dz), '#8f8672');
      rod(kit, x + dx, dz, y + 0.1, i % 2 ? top : y + lift, 0.014, '#b3aa94');
      kit.add('glow', new THREE.CylinderGeometry(0.2, 0.12, 0.2, 8, 1, true).translate(x + dx, y + lift + 0.12, dz), '#fffaf0');
    });
    for (const z of [side + 1.4, -side - 1.4]) around(3, 0.22, (dx, dz) => {
      kit.add('metal', bowl(0.12, x + dx, 3.75, z + dz), '#8f8672');
      kit.add('glow', new THREE.CylinderGeometry(0.14, 0.09, 0.14, 8, 1, true).translate(x + dx, 3.85, z + dz), '#fffaf0');
    });
  } },
  // Beruniy, Yunus Rajabiy: a gilded crown of upright candles.
  gold: { step: 9, build(kit, x, top) {
    const y = top - 1.5;
    rod(kit, x, 0, y - 0.3, top, 0.05, '#c79a3c');
    kit.add('metal', new THREE.CylinderGeometry(0.12, 0.32, 0.4, 10).translate(x, y - 0.1, 0), '#c79a3c');
    for (const [n, r, up] of [[12, 0.95, 0], [8, 0.55, 0.35]]) {
      kit.add('metal', new THREE.TorusGeometry(r, 0.035, 5, 28).rotateX(Math.PI / 2).translate(x, y + up, 0), '#c79a3c');
      around(n, r, (dx, dz) => {
        kit.add('metal', new THREE.CylinderGeometry(0.012, 0.012, r, 4).rotateZ(Math.PI / 2).rotateY(-Math.atan2(dz, dx)).translate(x + dx / 2, y + up, dz / 2), '#c79a3c');
        kit.add('glow', new THREE.CylinderGeometry(0.045, 0.065, 0.26, 7).translate(x + dx, y + up + 0.16, dz), '#fff3cf');
      });
    }
  } },
  // Hamid Olimjon: a bronze flower on a marble stem, standing on the platform.
  torch: { step: 20, build(kit, x) {
    kit.turned('stone', 16, [[0, 0.42, '#d6d0c2'], [0.35, 0.36, '#d6d0c2'], [0.6, 0.22, '#3a2c22'], [0.85, 0.24, '#d6d0c2'], [1.05, 0.2, '#3a2c22'], [1.3, 0.13, '#e0dbce'], [2.5, 0.1, '#e0dbce']], x, 0);
    kit.turned('metal', 16, [[2.5, 0.12, '#3a2c22'], [2.75, 0.2, '#3a2c22'], [2.8, 0.3, '#4a3828'], [3.15, 0.85, '#4a3828'], [3.3, 0.9, '#4a3828']], x, 0);
    around(14, 0.62, (dx, dz) => kit.add('glow', new THREE.SphereGeometry(0.11, 8, 6).scale(1, 1.5, 1).translate(x + dx, 3.12, dz), WARM));
    kit.add('glow', new THREE.CircleGeometry(0.8, 20).rotateX(-Math.PI / 2).translate(x, 3.28, 0), WARM);
  } },
  // Bodomzor: gilded trees with seats around the trunk.
  tree: { step: 12.5, build(kit, x) {
    for (const [dx, dz, h] of [[0, 0, 3.5], [0.3, 0.2, 2.9], [-0.2, 0.3, 2.6]]) {
      kit.turned('metal', 12, [[0, 0.1, '#c7a04e'], [h - 0.5, 0.08, '#c7a04e'], [h - 0.1, 0.45, '#d9b765'], [h, 0.55, '#d9b765']], x + dx, dz);
      kit.add('glow', new THREE.CircleGeometry(0.48, 16).rotateX(-Math.PI / 2).translate(x + dx, h - 0.03, dz), '#fff4d8');
    }
    around(7, 1, (dx, dz) => {
      kit.turned('metal', 12, [[0, 0.24, '#8a6a34'], [0.4, 0.27, '#b08c46'], [0.46, 0.27, '#b08c46']], x + dx, dz);
      kit.add('plaster', new THREE.CircleGeometry(0.27, 12).rotateX(-Math.PI / 2).translate(x + dx, 0.46, dz), '#7a4a34');
    });
  } },
  // O'zbekiston: cotton bolls on brackets along both sides.
  cotton: { step: 7.5, build(kit, x, _top, side) {
    for (const s of [1, -1]) {
      const z = s * (side + 1.9);
      kit.add('metal', new THREE.TorusGeometry(0.42, 0.04, 6, 12, Math.PI).rotateZ(Math.PI).translate(x, 3.75, z), '#2a211a');
      kit.box('metal', '#2a211a', 0.07, 0.07, 1.6, x, 3.4, z + s * 0.75);
      for (const [dx, y] of [[-0.42, 3.8], [0.42, 3.8], [0, 4.25]]) {
        kit.add('metal', bowl(0.25, x + dx, y, z), '#2a211a');
        around(4, 0.1, (ax, az) => kit.add('glow', new THREE.SphereGeometry(0.15, 10, 8).translate(x + dx + ax, y + 0.1, z + az), '#ffeebf'));
      }
    }
  } },
  // Pushkin, Tinchlik: iron brackets with tall candles on every column.
  candles: { step: 6.25, build(kit, x, _top, side) {
    for (const s of [1, -1]) for (const [dx, dz] of [[0.75, 0], [-0.75, 0], [0, 0.75], [0, -0.75]]) {
      const [px, pz] = [x + dx, s * side + dz];
      kit.add('metal', new THREE.CylinderGeometry(0.025, 0.025, 0.45, 5).rotateZ(dx ? Math.PI / 2 : 0).rotateX(dz ? Math.PI / 2 : 0).translate(x + dx * 0.75, 2.95, s * side + dz * 0.75), '#1f1b17');
      around(3, 0.12, (ax, az, i) => {
        kit.add('glow', new THREE.CylinderGeometry(0.035, 0.035, 0.4, 7).translate(px + ax, 3.2 + i * 0.06, pz + az), '#ffedb8');
        kit.add('metal', new THREE.CylinderGeometry(0.06, 0.03, 0.08, 7).translate(px + ax, 2.98 + i * 0.06, pz + az), '#1f1b17');
      });
    }
  } },
  // Novza: honeycombs of light held by a dark frame.
  hexagons: { step: 6.25, build(kit, x, top) {
    for (const [i, j] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1], [0, 2], [0, -2]]) {
      const [px, pz] = [x + i * 1.32, j * 1.52 + (i ? 0.76 * (j >= 0 ? 1 : -1) : 0)];
      const y = top - 0.35 - Math.abs(pz) * 0.12;
      kit.add('metal', new THREE.TorusGeometry(0.8, 0.07, 4, 6).rotateX(Math.PI / 2).translate(px, y, pz), '#4a382c');
      kit.add(i || j ? 'glow' : 'metal', new THREE.CircleGeometry(0.76, 6).rotateX(Math.PI / 2).translate(px, y + 0.02, pz), i || j ? '#fbfcff' : '#5a4a3e');
    }
  } },
  // Mashinasozlar: lumps of blue-green glass on the beam above every column.
  ice: { step: 6.25, build(kit, x, _top, side) {
    for (const s of [1, -1]) around(9, 0.2, (dx, dy, i) => {
      kit.add('glow', new THREE.OctahedronGeometry(0.24).scale(1, 0.75, 0.8).rotateZ(i).translate(x + dx * 1.7, 4.45 + dy, s * (side - 0.55) - s * (i % 3) * 0.06), ['#d8f3f0', '#9fcfd0', '#74aeb4'][i % 3]);
    });
  } },
  // Minor: fluted glass shades around the head of every column.
  fans: { step: 6.25, build(kit, x, _top, side) {
    for (const s of [1, -1]) around(4, 0.72, (dx, dz) => {
      const [px, pz] = [x + dx, s * side + dz];
      kit.add('glow', new THREE.CylinderGeometry(0.2, 0.09, 0.42, 9).translate(px, 3.95, pz), '#f6f8ff');
      kit.add('metal', new THREE.CylinderGeometry(0.1, 0.03, 0.12, 9).translate(px, 3.68, pz), '#9a8a6a');
    });
  } },
};
