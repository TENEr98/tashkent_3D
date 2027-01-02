import * as THREE from 'three';
import { finish } from '../../../engine/metro/ends.ts';
import { BED, bench, tracks } from '../../../engine/metro/fittings.ts';
import { across, block, column, facing, lines, net, type Point, ring, sheet, type StationKit, toward } from '../../../engine/metro/kit.ts';
import { words } from '../../../engine/metro/letters.ts';
import { arrow, notice, signsOf, write } from '../../../engine/metro/signs.ts';
import { float, type Room, slabs, STAR } from '../../../engine/metro/skin.ts';
import { archway, height, type Pointed, type Sails, sails, sailStops, turned } from '../../../engine/metro/vault.ts';
import { BALL as SHELL, GIRIH, MEDALS, PANEL, plateLine, SHEETS, SLICE } from './alisher-navoiy-art.ts';
import { art, shared } from './art.ts';

// Alisher Navoiy, 1984. Architects V. Mahmudov and Ya. Mansurov, ceramics by A. Shaymuradov, panels by Chingiz Ahmarov, ornament by
// R. Muhamadjonov and A. Rahimov: pictures and ornament here are drawings of our own on the same subjects. Measured from eight photographs
// (docs/metro.md); the step of the columns, 6 m, is the scale. Looked at, and not kept in the repository:
//   along the platform, arches, a dome from below, three panels, the stairs with the star over them: https://hook.report/2022/12/ne-transport-a-muzey-kakoy-to/
//   the walls: https://commons.wikimedia.org/wiki/File:Metrostation_Alisher_Navoiy_in_Taschkent_1.jpg and …_2.jpg, Schokifaktor, CC BY-SA 4.0
//   a dome, a train, the floor: https://commons.wikimedia.org/wiki/File:Alisher_Navoiy_station_on_Uzbekistan_Line_of_Tashkent_Metro_in_Tashkent_Uzbekistan.jpg, CC BY 4.0
//   the floor and the far end: https://www.journalofnomads.com/best-metro-tashkent-photo-guide/
//   the gallery upstairs: https://varandej.livejournal.com/758594.html

const STEP = 6, COUNT = 16, HALF = (STEP * COUNT) / 2;
const [ROW, EDGE, TRACK, FACE, WALL] = [3, 5.05, 6.5, 8.6, 8.672];
/** Half a column: at the floor and where the arches begin; that height; the block at its foot and the courses over it. */
const [THICK, THIN, FOOT, BASE, COURSE] = [0.341, 0.283, 3.868, 0.333, 0.345];
const ARCH: Pointed = { half: ROW - THIN, rise: 2.072, r: 1.617, turn: (52 * Math.PI) / 180 }, BAND = 0.25;
const SAILS: Sails = { half: ROW - THIN, proud: 0.05, arch: ARCH, foot: FOOT, band: BAND, border: 0.06, step: 0.055, apex: 6.295, cross: 6.175, top: 6.5, deep: [0.29, 0.05] };
/** Over the track the square is a little narrower than over the middle. */
const SIDE = { z: (ROW + THIN + FACE) / 2, squeeze: (FACE - ROW - THIN) / 2 / (ROW - THIN) };
/** The dome is a part of a ball that stands on the ledge behind the cornice. */
const BALL = { r: SHELL.r, y: 5.74, rim: Math.sqrt(SHELL.r ** 2 - (7.03 - 5.74) ** 2) };
/** Foot of the stone wall behind the track, under the level of the platform. */
const SILL = -0.55;
const MARBLE = '#cbc4b3', BLUE = '#cfdde5', WHITE = '#e4e4e6';
/** Ceramic panels behind the tracks: x, which wall, which poem. Whoever stands before the wall with z < 0 has x growing to the right. */
const PANELS: [x: number, side: 1 | -1, poem: number][] = [[-3, -1, 0], [3, -1, 1], [3, 1, 2], [-3, 1, 3], [39, 1, 4], [-39, 1, 4], [39, -1, 4], [-39, -1, 4]];
/** How far they stand out from the wall: the frame, the stone within it, the ring and the picture of the medallion, the cartouche. */
const OUT = { frame: 0.124, ground: 0.07, ring: 0.118, picture: 0.088, plate: 0.112 };
/** Middles of the medallion and of the cartouche over the lower edge of a panel. */
const [MEDAL, PLATE] = [3.22, 1.41];

/** What marble is multiplied by: clouds, and dark streaks that run aslant through some of the slabs, `many` of them from 0 to 1. */
const VEINS = `
float streaks(vec2 at, float many) {
  vec2 turned = vec2(at.x * 0.83 + at.y * 0.56, at.y * 0.83 - at.x * 0.56);
  vec4 g = grains(at, 0.6), s = grains(turned * vec2(0.28, 1.0), 0.9), f = grains(at.yx + 0.37, 1.9);
  return 1.0 + (g.g - 0.5) * 0.16 + (f.a - 0.5) * 0.07 - many * many * (s.b * 0.3 + smoothstep(0.62, 0.9, s.g) * 0.16);
}`;

export default function navoiy(k: StationKit) {
  const hall = k.room([-HALF, BED, -WALL], [HALF, 6.2, WALL], { step: STEP, heart: [3, 1.7, 0] });
  const both = (node: string, look: THREE.Material, shapes: THREE.BufferGeometry | THREE.BufferGeometry[], css = '#ffffff') => k.add(node, look, shapes, css).add(node, look, across(shapes), css);

  // Pale marble in slabs: on a column between posts at its corners, on an arch one slab to a stone.
  const stone = k.skin('Stone', {
    rough: 0.2, more: VEINS, code: `
    float y = uv.y, row, low_, high_, face = uv.x > 5.0 ? 1.0 : 0.0;
    vec2 id;
    if (y < ${float(FOOT)}) {
      row = y < ${float(BASE)} ? 0.0 : 1.0 + floor((y - ${float(BASE)}) / ${float(COURSE)});
      low_ = row < 0.5 ? 0.0 : ${float(BASE)} + (row - 1.0) * ${float(COURSE)};
      high_ = row < 0.5 ? ${float(BASE)} : min(low_ + ${float(COURSE)}, ${float(FOOT)});
      id = vec2(floor((place.x + 3.0) / 6.0) * 5.0 + own.x * 1.3, sign(place.z) * 3.0 + own.z * 1.7);
    } else {
      // From the joint at the foot of an arch to its apex; every half of it, and both its faces, of other stones.
      row = 20.0 + floor((y - ${float(FOOT + 0.232)}) / ${float(COURSE)});
      low_ = max(${float(FOOT + 0.232)} + (row - 20.0) * ${float(COURSE)}, ${float(FOOT)});
      high_ = ${float(FOOT + 0.232)} + (row - 19.0) * ${float(COURSE)};
      bool over = face > 0.5 ? abs(own.x) > 0.5 : abs(own.x) < 0.01;
      id = over ? vec2(floor((place.x + 1.5) / 3.0) * 2.0 + face * own.x * 0.4, sign(place.z) * (abs(place.z) < 2.85 ? 1.0 : abs(place.z) < ${float(+SIDE.z.toFixed(3))} ? 2.0 : 3.0)) : vec2(floor(place.x / 3.0) * 2.0 + 90.0, sign(place.z) * (abs(place.z) < 5.0 ? 4.0 : 5.0) + face * own.z * 0.4);
    }
    vec2 slab = id * 7.3 + vec2(row * 3.1, row);
    float t = dice(slab), from = min(y - low_, high_ - y);
    vec2 in_ = vec2(uv.x + 0.35, y - low_);
    tint *= mix(vec3(1.0, 0.985, 0.94), vec3(0.94, 0.96, 0.97), dice(slab + 4.0)) * (0.9 + 0.16 * dice(slab + 9.0)) * (t > 0.86 ? (y < ${float(FOOT)} ? 0.72 : 0.84) : 1.0);
    tint *= streaks(quarry(in_, slab), dice(slab + 2.0));
    lean += (across * (dice(slab + 5.0) - 0.5) + up * (dice(slab + 6.0) - 0.5)) * 0.006;
    float line = seam(from, 0.004);
    if (y < ${float(FOOT)}) {
      // The posts stand a little behind the slabs, which end over the block at the foot.
      float post = ${float(THICK)} - ${float(+((THICK - THIN) / FOOT).toFixed(5))} * y - abs(uv.x), away = sign(uv.x);
      float groove = max(seam(abs(post - 0.072), 0.007), 0.6 * seam(abs(post - 0.036), 0.004)), body = smoothstep(0.066, 0.078, post);
      if (row > 0.5) {
        line = max(line * mix(step(0.985, dice(slab)), 1.0, body), groove);
        n += across * away * (smoothstep(0.012 + point, 0.0, abs(post - 0.079)) - smoothstep(0.012 + point, 0.0, post)) * 0.5;
        line = max(line, body * 1.4 * seam(y - ${float(BASE)}, 0.014));
      }
      tint *= mix(1.04, 1.0, body);
      // Hands, soles and brooms have darkened it towards the floor.
      tint *= mix(0.62, 0.92, smoothstep(0.1, 3.7, y));
      tint *= 1.0 - 0.3 * smoothstep(0.16, 0.0, y) * (0.5 + grains(uv, 0.9).g);
    } else if (face < 0.5) {
      // Two dowels in every stone within reach of a ladder.
      float hole = length(vec2(abs(uv.x) - 0.13, y - (low_ + high_) * 0.5));
      tint *= 1.0 - 0.75 * smoothstep(0.009 + point * 0.6, 0.004, hole) * step(row, 24.5) * smoothstep(0.016, 0.006, point);
    }
    line = max(line, seam(abs(y - ${float(FOOT)}), 0.016));
    if (face < 0.5 && y > ${float(FOOT)}) tint *= vec3(0.66, 0.64, 0.585);
    if (row < 0.5) tint *= vec3(0.60, 0.61, 0.62) * (0.85 + 0.3 * t);
    tint *= 1.0 - (y < ${float(FOOT)} ? 0.42 : 0.3) * min(1.0, line) * vec3(0.96, 1.0, 1.04);
    rough = mix(0.17, 0.24, grains(uv, 0.37).g) + (y > ${float(FOOT)} ? 0.24 : 0.0);
    gloss *= 1.0 - min(1.0, line);`,
  });
  // The wall behind the track: courses of 30 cm, no two slabs of one length, rust and damp in the stone.
  const wall = k.skin('Stone', {
    rough: 0.5, shine: 0.03, more: VEINS, code: `
    float side = sign(place.z), row = floor((uv.y - ${float(SILL)}) / 0.3), y = uv.y - ${float(SILL)} - row * 0.3, flat_ = uv.x > 5.0 ? 1.0 : 0.0, x = place.x / 0.5 + dice(vec2(row, side)) * 9.0, cell = floor(x);
    vec2 slab, at;
    float from = min(y, 0.3 - y);
    if (flat_ > 0.5) { slab = vec2(floor((place.x + 3.0) / 6.0) * 3.0, row + side * 40.0); at = vec2(uv.x - 9.7, y); tint *= vec3(0.93, 0.97, 1.05); }
    else {
      float a = cell + (dice(vec2(cell, row * 2.0 + side)) - 0.5) * 0.62, b = cell + 1.0 + (dice(vec2(cell + 1.0, row * 2.0 + side)) - 0.5) * 0.62;
      if (x < a) { b = a; cell -= 1.0; a = cell; } else if (x > b) { a = b; cell += 1.0; b = cell + 1.0; }
      slab = vec2(cell, row * 2.0 + side * 50.0);
      at = vec2((x - cell) * 0.5, y);
      from = min(from, min(x - a, b - x) * 0.5 + (b == cell + 1.0 || a == cell ? 0.0 : 0.0));
    }
    float t = dice(slab + 1.0), big = grains(vec2(place.x + side * 31.0, uv.y * 0.7), 0.083).g, damp = grains(vec2(place.x + side * 17.0, uv.y * 0.35), 0.21).g;
    vec3 tone = t < 0.3 ? vec3(0.90, 0.95, 0.98) : t < 0.75 ? vec3(1.0, 0.97, 0.90) : vec3(1.08, 0.98, 0.76);
    tint *= mix(vec3(1.0), tone, 0.7) * (0.88 + 0.2 * dice(slab + 7.0)) * streaks(quarry(at, slab), dice(slab + 3.0));
    // Where water came through, iron has coloured the stone.
    tint *= mix(vec3(1.0), vec3(1.12, 0.78, 0.42), smoothstep(0.62, 0.84, big) * (0.25 + 0.5 * dice(slab + 11.0)) * (1.0 - flat_ * 0.7)) * (0.9 + 0.2 * damp);
    float line = seam(from, 0.004);
    tint *= 1.0 - 0.45 * line * vec3(0.9, 1.0, 1.1);
    lean += (across * (dice(slab + 5.0) - 0.5) + up * (dice(slab + 6.0) - 0.5)) * 0.012;
    rough = mix(0.44, 0.58, grains(uv, 0.5).g);
    gloss *= 0.6 * (1.0 - line);
    // A panel stands close by: it takes light away from the stone beside it.
    vec2 off = vec2(min(abs(abs(place.x) - 3.0), abs(abs(place.x) - 39.0)) - ${float(PANEL.half)}, place.y - ${float(+(SILL + PANEL.high).toFixed(3))});
    shade *= 1.0 - 0.5 * (1.0 - flat_) * exp(-max(0.0, max(off.x, off.y)) / 0.05);`,
  });
  const granite = k.skin('Stone', {
    rough: 0.26, code: `
    vec2 cell = vec2(uv.x / 0.9 + sign(place.z) * 0.37, 0.0), id = vec2(floor(cell.x), sign(place.z)), at = vec2(fract(cell.x) * 0.9, uv.y);
    tint *= granite(quarry(at, id)) * (0.85 + 0.3 * dice(id)) * (0.75 + 0.5 * grains(uv * vec2(1.0, 0.3), 0.4).g);
    float line = seam(min(at.x, 0.9 - at.x), 0.004);
    tint *= 1.0 - 0.5 * line;
    gloss *= 1.0 - line;`,
  });
  // Plaster. uv tells what it is: 50 and more a border with a line scratched into it, 200 and 400 the carved belts, 600 the ring.
  const plaster = k.skin('Plaster', {
    rough: 0.7, shine: 0.025, code: `
    vec4 g = grains(uv, 0.37), f = grains(uv, 1.7);
    float line = 0.0;
    if (uv.x > 595.0) line = max(seam(abs(uv.y - 0.012), 0.007), seam(abs(uv.y - 0.05), 0.005));
    else if (uv.x > 195.0) {
      // Triangles cut into the belt, head up and head down by turns, each to a point in its middle; a plain rim on both sides.
      float wide = 0.083, t = (uv.y - 0.009) / (wide - 0.018), per = 0.104, p = uv.x / per, c = floor(p), q = abs(fract(p) * 2.0 - 1.0), small = smoothstep(0.004, 0.02, point), way = sign(fract(p) - 0.5);
      if (t > 0.0 && t < 1.0) {
        bool up_ = t < 1.0 - q;
        float foot_ = up_ ? t : 1.0 - t, flank = up_ ? (1.0 - q - t) : (t - 1.0 + q), lean_ = up_ ? way : -way;
        vec2 cut = foot_ * 1.15 < flank ? vec2(0.0, up_ ? 1.0 : -1.0) : vec2(lean_ * -0.86, up_ ? -0.5 : 0.5);
        float deep = min(foot_ * 1.15, flank);
        n += (across * cut.x + up * cut.y) * (1.0 - small) * smoothstep(0.0, 0.06, deep);
        shade *= mix(0.9 - 0.6 * smoothstep(0.0, 0.34, deep), 0.7, small);
      } else line = 0.35 * max(seam(abs(t) * 0.065, 0.004), seam(abs(t - 1.0) * 0.065, 0.004));
    } else if (uv.x > 45.0) line = seam(abs(uv.y - 0.053), 0.0045);
    // The ledge between the twelve sides and the circle lies in the shadow of both.
    else if (uv.x > 35.0) tint *= 0.5;
    // Blue paint: paler in the shapes, for the light that goes about under the vault, than to the eye.
    if (vTint.b > vTint.r * 1.08) tint *= vec3(0.66, 0.735, 0.79);
    tint *= (0.95 + 0.1 * g.g) * (0.97 + 0.06 * f.a) * (1.0 - (uv.x > 595.0 ? 0.85 : 0.62) * line);
    n += (across * (g.g - 0.5) + up * (g.a - 0.5)) * 0.03 * smoothstep(0.1, 0.5, dot(own, vLead));`,
  });
  // Terracotta granite; in every bay a large star of pale marble edged with dark granite, a small dark one under every column.
  const floor = k.skin('Stone', {
    rough: 0.16, mirror: true, more: VEINS + STAR, code: `
    float x = mod(place.x, 6.0) - 3.0, z = place.z, side = sign(z), az = abs(z), wide = 0.0022;
    vec2 bay_ = vec2(floor(place.x / 6.0), 0.0), post = vec2(mod(place.x + 3.0, 6.0) - 3.0, az - 3.0), size = vec2(0.9, 0.6), cell, id, at;
    float big = star8(vec2(x, z), 1.48), pale = star8(vec2(x, z), 1.22), plate = 0.86 - max(abs(post.x), abs(post.y)), small_ = star8(post, 0.61), rim = smoothstep(4.545 - point, 4.545 + point, az);
    float kind = big > 0.0 ? (pale > 0.0 ? 1.0 : 2.0) : plate > 0.0 ? (small_ > 0.0 ? 2.0 : 1.0) : 0.0;
    if (kind > 0.5 && big > 0.0) size = vec2(1.2, 0.6);
    if (rim > 0.5) size = vec2(1.1, 0.505);
    float row = floor((z - side * (rim > 0.5 ? 4.545 : 0.0)) / size.y), long_ = place.x / size.x + (kind > 0.5 ? row * 0.5 : dice(vec2(row, 3.0)) * 7.0);
    float c = floor(long_), a = c, b = c + 1.0;
    if (kind < 0.5) { a = c + (dice(vec2(c, row)) - 0.5) * 0.5; b = c + 1.0 + (dice(vec2(c + 1.0, row)) - 0.5) * 0.5; if (long_ < a) { b = a; c -= 1.0; a = c; } else if (long_ > b) { a = b; c += 1.0; b = c + 1.0; } }
    id = vec2(c, row + side * 0.3 + kind * 40.0);
    float y = mod(z - side * (rim > 0.5 ? 4.545 : 0.0), size.y);
    at = vec2((long_ - c) * size.x, y);
    float line = max(seam(min(long_ - a, b - long_) * size.x, wide), seam(min(y, size.y - y), wide));
    line = max(line, max(seam(abs(big), wide), max(seam(abs(pale), wide), big > 0.0 ? 0.0 : max(seam(abs(plate), wide), plate > 0.0 ? seam(abs(small_), wide) : 0.0))));
    float speck = mix(granite(quarry(at, id)), 1.0, smoothstep(0.004, 0.02, point) * 0.5), t = dice(id + 2.0);
    vec3 clay_ = mix(vec3(0.124, 0.070, 0.046), vec3(0.150, 0.098, 0.060), t * t) * (0.86 + 0.28 * dice(id + 5.0)) * speck, marble_ = vec3(0.255, 0.25, 0.225) * (0.92 + 0.14 * t) * mix(1.0, streaks(quarry(at, id), 0.3), 0.5), dark_ = vec3(0.021, 0.021, 0.021) * (0.8 + 0.4 * t) * speck;
    tint = mix(kind < 0.5 ? clay_ : kind < 1.5 ? marble_ : dark_, vec3(0.150, 0.134, 0.118) * speck * (0.9 + 0.2 * t), rim);
    lean += vec3(dice(id + 7.0) - 0.5, 0.0, dice(id + 8.0) - 0.5) * 0.0035;
    // Worn by forty years of soles: it shines less than polished stone does.
    rough = mix(0.16, 0.25, grains(place.xz, 0.21).g) + rim * 0.22;
    gloss *= 0.62;
    tint *= 1.0 - 0.42 * line;
    // A grate at the point of every fourth star.
    vec2 iron_ = abs(vec2(mod(place.x + 41.4 + 12.0, 24.0) - 12.0, z)) - vec2(0.13, 0.18);
    float grate = smoothstep(point, -point, max(iron_.x, iron_.y));
    tint = mix(tint, vec3(0.05, 0.048, 0.045) * (0.45 + 0.8 * step(0.45, fract(place.x / 0.052)) * step(0.16, fract(z / 0.12 + 0.5))), grate);
    gloss *= 1.0 - 0.7 * grate;
    float yellow = smoothstep(4.455 - point, 4.455 + point, az) * (1.0 - smoothstep(4.545 - point, 4.545 + point, az));
    tint = mix(tint, vec3(0.46, 0.36, 0.09) * (0.7 + 0.5 * grains(place.xz, 1.3).a), yellow * (0.55 + 0.45 * smoothstep(0.3, 0.6, grains(place.xz, 0.35).g)));
    rough = mix(rough, 0.5, yellow);
    gloss *= 1.0 - line;`,
  });
  const lamp = k.skin('Glow', { rough: 1, glow: 62 });
  // Glazed flowers and straps on the white shell of a dome. uv is the shell unrolled from its top; a slice of fifteen degrees and its
  // reflections make the whole. Sixteen drawings: no two domes side by side are alike.
  const painted = k.skin('Relief', {
    rough: 0.6, pictures: { domes: art('alisher-navoiy', 'domes', '#ecebef'), reliefs: art('alisher-navoiy', 'domeReliefs') }, code: `
    float turn = floor(atan(uv.y, uv.x) / 0.5235988 + 0.5) * 0.5235988, which = mod(floor(place.x / 6.0) * 5.0 + (abs(place.z) < 3.0 ? 7.0 : place.z < 0.0 ? 0.0 : 14.0) + 80.0, 16.0);
    mat2 back_ = mat2(cos(turn), -sin(turn), sin(turn), cos(turn));
    vec2 q = back_ * uv, qx = back_ * dx, qy = back_ * dy, flip = vec2(1.0, q.y < 0.0 ? -1.0 : 1.0);
    vec2 cell = vec2(mod(which, ${float(SLICE.columns)}), floor(which / ${float(SLICE.columns)})), size = vec2(${float(SLICE.columns)}, ${float(SLICE.rows)}), scale = vec2(${(SLICE.wide / SHELL.long).toFixed(4)}) / vec2(${float(SLICE.wide)}, ${float(SLICE.high)});
    vec2 at = clamp(q * flip * scale + vec2(0.0, ${(SLICE.spare / SLICE.high).toFixed(5)}), vec2(0.002), vec2(0.998));
    // The first line of a sheet is its top.
    vec2 spot = vec2(cell.x + at.x, size.y - cell.y - at.y) / size, down = vec2(1.0, -1.0);
    vec4 paint = textureGrad(domes, spot, qx * flip * scale * down / size, qy * flip * scale * down / size), h = textureGrad(reliefs, spot, qx * flip * scale * down / size, qy * flip * scale * down / size);
    vec2 slope = (h.xy * 2.0 - 1.0) * down * flip * back_;
    // Where light only grazes the shell a slope would burn white.
    n += (across * slope.x + up * slope.y) * mix(0.12, 0.95, smoothstep(0.05, 0.5, dot(own, vLead)));
    float glaze = smoothstep(0.04, 0.16, h.a), g = grains(uv, 0.23).g;
    tint *= mix(vec3(1.22, 1.17, 1.17) * (0.94 + 0.1 * g), mix(paint.rgb, vec3(dot(paint.rgb, vec3(0.3, 0.6, 0.1))), 0.2) * vec3(1.42, 1.34, 1.3), glaze);
    shade *= mix(1.0, h.z, mix(0.3, 0.6, glaze));
    shade *= min(1.0, 1.3 * max(dot(own, vLead), 0.12) / max(dot(normalize(n), vLead), 1e-3));
    rough = mix(0.62, 0.4 + 0.1 * g, glaze);
    shine = mix(0.04, 0.055, glaze);
    // Seen aslant every ridge would mirror the lamps under the rim as a white thread.
    gloss *= 0.14 * smoothstep(0.25, 0.75, dot(normalize(cameraPosition - vPlace), normalize(n)));`,
  });

  const xs = lines(-3, 3, 0.75), zs = lines(EDGE, -EDGE, 0.75, [3.34, 2.66, -2.66, -3.34]);
  k.add('bay', floor, net(xs.length - 1, zs.length - 1, (i, j) => [xs[i], 0, zs[j], xs[i], zs[j]], () => [0, 1, 0]), '#866f60');

  // Columns, half of each in this bay and half in the next: a square that grows narrower, its corners set off by grooves.
  const wide = (y: number) => THICK - ((THICK - THIN) * y) / FOOT, ys = [0, BASE, 1.5, 2.7, FOOT];
  for (const s of [1, -1]) both('bay', stone, [
    ...toward(net(1, 4, (i, j) => { const y = ys[j], w = wide(y), a = (i * 2 - 1) * w; return [s * (3 - w), y, ROW + a, a, y]; }), [-s, 0, 0]),
    ...[1, -1].flatMap(o => toward(net(1, 4, (i, j) => { const y = ys[j], w = wide(y), x = s * (3 - (i ? w : 0)); return [x, y, ROW + o * w, x - s * 3, y]; }), [0, 0, o])),
  ], MARBLE);

  // Arches across the hall, half of each; between the columns; before the wall.
  const stops = sailStops(SAILS), half = { stops, faces: [true, false] as [boolean, boolean], run: FOOT };
  for (const s of [1, -1]) {
    k.add('bay', stone, archway(ARCH, [-THIN, 0], BAND, (a, y, d) => [s * (3 + d), FOOT + y, a], half), MARBLE);
    both('bay', stone, archway(ARCH, [-THIN, 0], BAND, (a, y, d) => [s * (3 + d), FOOT + y, SIDE.z + a * SIDE.squeeze], half), MARBLE);
  }
  both('bay', stone, [
    archway(ARCH, [-THIN, THIN], BAND, (a, y, d) => [a, FOOT + y, ROW + d], { stops, run: FOOT }),
    archway(ARCH, [0, WALL - FACE], BAND, (a, y, d) => [a, FOOT + y, FACE + d], half),
  ], MARBLE);

  // The wall behind the track under its arch, flat pillars between the bays, the granite at its foot.
  both('bay', wall, [
    ...toward(net(12, 6, (i, j) => { const x = [1, 0.985, 0.93, 0.82, 0.6, 0.3, 0][Math.min(i, 12 - i)] * ARCH.half * (i < 6 ? -1 : 1), top = FOOT + height(ARCH, 0, Math.abs(x)) + 0.05, y = SILL + ((top - SILL) * j) / 6; return [x, y, WALL, x, y]; }), [0, 0, -1]),
    ...[1, -1].flatMap(s => [
      ...toward(net(1, 4, (i, j) => { const x = s * (ARCH.half + i * THIN), y = SILL + ((FOOT - SILL) * j) / 4; return [x, y, FACE, 10 + x - s * 3, y]; }), [0, 0, -1]),
      ...toward(net(1, 4, (i, j) => { const y = SILL + ((FOOT - SILL) * j) / 4; return [s * ARCH.half, y, FACE + i * (WALL - FACE), 10 + i * 0.07, y]; }), [-s, 0, 0]),
    ]),
  ], '#a89e82');
  both('bay', granite, [
    ...toward(net(8, 2, (i, j) => [-3 + i * 0.75, BED + ((SILL - BED) * j) / 2, FACE, -3 + i * 0.75, j * 0.5]), [0, 0, -1]),
    ...toward(net(4, 1, (i, j) => [-3 + i * 1.5, SILL, FACE + j * (WALL - FACE), -3 + i * 1.5, 1 + j * 0.07]), [0, 1, 0]),
  ], '#4b3523');

  tracks(k, hall, { z: TRACK, edge: EDGE, wall: FACE }, STEP);

  // The panels. Their shadows are worked out here: the light of a bay is the same in all of them, whether a panel hangs there or not.
  const tiles = { sheet: shared(art('alisher-navoiy', 'panel', '#63a896')), slopes: shared(art('alisher-navoiy', 'panelRelief')) }, book = { book: shared(art('alisher-navoiy', 'scenes', '#a5c2c6')), slopes: shared(art('alisher-navoiy', 'sceneReliefs')) };
  const tiled = (room: Room, tone = 'vec3(1.0)') => k.skin('Relief', {
    rough: 0.2, shine: 0.055, thin: true, pictures: tiles, code: `
    vec4 paint = textureGrad(sheet, uv, dx, dy), g = grains(place.xy, 0.41);
    tint *= paint.rgb * ${tone} * (0.86 + 0.28 * g.g);
    carve(slopes, uv, dx, dy, 1.0, n, shade);
    // Glaze never lies quite even.
    lean += (across * (g.g - 0.5) + up * (g.a - 0.5)) * 0.05;
    rough = 0.2 + 0.12 * g.a;
    gloss *= 0.7;`,
  }, room), drawn = (room: Room) => k.skin('Relief', {
    rough: 0.16, shine: 0.055, thin: true, pictures: book, code: `
    vec4 g = grains(place.xy, 0.41);
    tint *= textureGrad(book, uv, dx, dy).rgb * (0.9 + 0.2 * g.g);
    carve(slopes, uv, dx, dy, 1.0, n, shade);
    lean += (across * (g.g - 0.5) + up * (g.a - 0.5)) * 0.045;
    rough = 0.24 + 0.1 * g.a;
    gloss *= 0.42;`,
  }, room), glaze = tiled(hall), scene = drawn(hall), ground = k.skin('Stone', {
    rough: 0.4, shine: 0.03, thin: true, more: VEINS, code: `
    // uv: metres from the middle of the panel and from its lower edge.
    float side = sign(place.z), row = floor(uv.y / 0.3), y = uv.y - row * 0.3, x = place.x / 0.56 + dice(vec2(row, side + 5.0)) * 9.0, cell = floor(x), a = cell + (dice(vec2(cell, row)) - 0.5) * 0.6, b = cell + 1.0 + (dice(vec2(cell + 1.0, row)) - 0.5) * 0.6;
    if (x < a) { b = a; cell -= 1.0; a = cell; } else if (x > b) { a = b; cell += 1.0; b = cell + 1.0; }
    vec2 slab = vec2(cell, row + side * 30.0), at = vec2((x - cell) * 0.56, y);
    tint *= mix(vec3(1.0, 0.96, 0.97), vec3(0.93, 0.98, 1.0), dice(slab + 1.0)) * (0.84 + 0.28 * dice(slab + 7.0)) * mix(1.0, streaks(quarry(at, slab), dice(slab + 3.0)), 0.6) * (0.88 + 0.24 * grains(vec2(place.x + side * 9.0, uv.y * 0.3), 0.3).g);
    float line = seam(min(min(y, 0.3 - y), min(x - a, b - x) * 0.56), 0.004);
    tint *= 1.0 - 0.5 * line;
    gloss *= 1.0 - line;
    // In the corners of the frame, and about what stands out from it.
    vec2 in_ = vec2(${float(+(PANEL.half - PANEL.band).toFixed(3))} - abs(uv.x), min(uv.y - ${float(PANEL.band)}, ${float(+(PANEL.crest - PANEL.band).toFixed(3))} - uv.y)), on = abs(uv - vec2(0.0, ${float(PLATE)}));
    float near = min(min(in_.x, in_.y), min(length(uv - vec2(0.0, ${float(MEDAL)})) - ${float(PANEL.ring[1])}, min(length(max(on - vec2(0.66, 0.2), 0.0)), length(on - vec2(0.67, 0.0)) - 0.26)));
    shade *= 1.0 - 0.62 * exp(-max(near, 0.0) / 0.035);`,
  });
  const { half: PH, high: PT, crest: CREST, band: PB, ring: [R0, R1] } = PANEL, [SW, SH] = SHEETS.size, DOT = SHEETS.scale;
  // Places on the sheet: of the frame and the cartouche it has the left halves, of the ring a quarter.
  const onFrame = (a: number, b: number) => [((PH - Math.abs(a)) * DOT) / SW, 1 - (2 + (PT - b) * DOT) / SH], onRing = (a: number, b: number) => [(SHEETS.ring[0] + Math.abs(a) * DOT) / SW, 1 - (SHEETS.ring[1] + (1 - Math.abs(b)) * DOT) / SH], onPlate = (a: number, b: number) => [(SHEETS.plate[0] + (PANEL.plate[0] - Math.abs(a)) * DOT) / SW, 1 - (SHEETS.plate[1] + (PANEL.plate[1] - b) * DOT) / SH], BARE = [300 / SW, 1 - 1200 / SH];
  for (const [x, side, poem] of PANELS) {
    type Flat = [a: number, b: number, c: number];
    const at = ([a, b, c]: Flat): [number, number, number] => [x - side * a, SILL + b, side * (WALL - c)], out: [number, number, number] = [0, 0, -side];
    const face = (nu: number, nv: number, place: (i: number, j: number) => Flat, uv: (a: number, b: number) => number[], look = out) => toward(net(nu, nv, (i, j) => { const p = place(i, j); return [...at(p), ...uv(p[0], p[1])] as [number, number, number, number, number]; }), look);
    const bare = () => BARE, mix = (a: number, b: number, t: number) => a + (b - a) * t, IN = PH - PB, TOP = CREST - PB;
    const shapes = [1, -1].flatMap(e => [
      ...face(1, 9, (i, j) => [e * mix(IN, PH, i), (CREST * j) / 9, OUT.frame], onFrame),
      ...face(1, 5, (i, j) => [e * PH, (PT * j) / 5, OUT.frame * i], bare, [-side * e, 0, 0]),
      ...face(1, 4, (i, j) => [e * IN, mix(PB, TOP, j / 4), mix(OUT.ground, OUT.frame, i)], bare, [side * e, 0, 0]),
    ]);
    for (const [low, high] of [[0, PB], [TOP, CREST]]) shapes.push(...face(4, 1, (i, j) => [mix(-IN, IN, i / 4), mix(low, high, j), OUT.frame], onFrame));
    shapes.push(...face(2, 1, (i, j) => [mix(-IN, IN, i / 2), TOP, mix(OUT.ground, OUT.frame, j)], bare, [0, -1, 0]), ...face(2, 1, (i, j) => [mix(-IN, IN, i / 2), PB, mix(OUT.ground, OUT.frame, j)], bare, [0, 1, 0]));
    // The crest leans out over the frame.
    shapes.push(...face(6, 1, (i, j) => [mix(-PH, PH, i / 6), mix(CREST, PT, j), OUT.frame + 0.012 + j * 0.02], onFrame), ...face(2, 1, (i, j) => [mix(-PH, PH, i / 2), CREST, OUT.frame + j * 0.012], bare, [0, -1, 0]));
    const N = 56, turn = (i: number, r: number): [number, number] => { const a = (i / N) * Math.PI * 2; return [Math.cos(a) * r, MEDAL + Math.sin(a) * r]; };
    shapes.push(...face(N, 1, (i, j) => [...turn(i, j ? R1 : R0), OUT.ring], (a, b) => onRing(a, b - MEDAL)));
    for (const [r, low, s] of [[R1, OUT.ground, 1], [R0, OUT.picture, -1]]) shapes.push(facing(net(N, 1, (i, j) => [...at([...turn(i, r), j ? OUT.ring : low]), ...BARE] as [number, number, number, number, number], i => { const a = (i / N) * Math.PI * 2; return [-side * s * Math.cos(a), s * Math.sin(a), 0]; })));
    const line = plateLine();
    for (const e of [1, -1]) {
      const plate = new THREE.ShapeGeometry(new THREE.Shape(line.map(([a, b]) => new THREE.Vector2(a * e, b)))), [p, uv] = [plate.getAttribute('position'), plate.getAttribute('uv')];
      for (let i = 0; i < p.count; i++) { const [a, b] = [p.getX(i), p.getY(i)]; uv.setXY(i, ...(onPlate(a, b) as [number, number])); p.setXYZ(i, ...at([a, PLATE + b, OUT.plate])); }
      plate.computeVertexNormals();
      shapes.push(...toward(plate, out));
      // Its edge, seen from above as far as it looks up or aside.
      for (let i = 1; i < line.length; i++) { const [[a0, b0], [a1, b1]] = [line[i - 1], line[i]]; if (Math.abs(b1 - b0) > 1e-3 || b0 > 0) shapes.push(...face(1, 1, (p_, q) => [e * mix(a0, a1, p_), PLATE + mix(b0, b1, p_), mix(OUT.ground, OUT.plate, q)], bare, [side * e * (b0 - b1), a0 - a1, 0])); }
    }
    const [tw, th, td] = SHEETS.title;
    shapes.push(...face(1, 1, (i, j) => [(i - 0.5) * (tw - 0.03), PLATE + (j - 0.5) * (th - 0.03), OUT.plate + 0.003], (a, b) => [(SHEETS.titles[0] + (a + tw / 2) * td) / SW, 1 - (SHEETS.titles[1] + (poem + 0.5) * th * td - (b - PLATE) * td) / SH]));
    k.add('hall', glaze, shapes);
    const disc = new THREE.CircleGeometry(R0 + 0.004, N), [p, uv] = [disc.getAttribute('position'), disc.getAttribute('uv')], cell = 1.632, { columns, rows } = MEDALS;
    for (let i = 0; i < p.count; i++) { const [a, b] = [p.getX(i), p.getY(i)]; uv.setXY(i, ((poem % columns) + 0.5 + a / cell) / columns, 1 - (Math.floor(poem / columns) + 0.5 - b / cell) / rows); p.setXYZ(i, ...at([a, MEDAL + b, OUT.picture])); }
    disc.computeVertexNormals();
    k.add('hall', scene, toward(disc, out));
    k.add('hall', ground, face(4, 7, (i, j) => [mix(-IN, IN, i / 4), mix(PB, TOP, j / 7), OUT.ground], (a, b) => [a, b]), '#938a82');
  }

  // Three domes on folded sails.
  const at = (z: number) => (g: THREE.BufferGeometry) => (z ? g.clone().scale(1, 1, SIDE.squeeze).translate(0, 0, z) : g);
  for (const z of [0, SIDE.z, -SIDE.z]) {
    const n = z ? 36 : 48, vault = sails(SAILS, z ? 1 : 2, n), r = vault.round;
    const put = (shapes: THREE.BufferGeometry[], look: THREE.Material, css: string) => k.add('bay', look, shapes.map(at(z)), css);
    put([vault.blue, vault.under], plaster, BLUE);
    // The ring, the white cove with its lamps, two belts of carving, and the ledge behind which the dome begins.
    put([turned([[r, 6.5], [r, 6.56]], n, { x: 600 }), turned([[2.59, 6.77], [2.533, 6.83]], n, { x: 200 }), turned([[2.533, 6.83], [2.313, 6.84]], n), turned([[2.313, 6.84], [2.292, 6.92]], n, { x: 400 }), turned([[2.292, 6.92], [2.27, 7.025]], n), ...toward(turned([[2.27, 7.025], [BALL.rim, 7.03]], n), [0, 1, 0])], plaster, WHITE);
    // The dark of the corner over the ledge stays in the first hand's breadth.
    put([turned([[r, 6.56], [2.59, 6.77]], n)], plaster, '#bfc2ca');
    const rim = Math.acos((7.03 - BALL.y) / BALL.r), down = (j: number) => (j ? (rim - 0.035) * (1 - (j - 1) / 5) : rim);
    put([net(n, 6, (i, j) => { const [a, t] = [(i / n) * Math.PI * 2, down(j)], far = BALL.r * Math.sin(t); return [Math.cos(a) * far, BALL.y + BALL.r * Math.cos(t), Math.sin(a) * far, Math.cos(a) * BALL.r * t, Math.sin(a) * BALL.r * t]; }, (i, j) => { const [a, t] = [(i / n) * Math.PI * 2, down(j)]; return [-Math.cos(a) * Math.sin(t), -Math.cos(t), -Math.sin(a) * Math.sin(t)]; })].map(facing), painted, '#a7aeb0');
    for (let q = 0; q < 4; q++) for (const s of [1, -1]) {
      // Over the tracks only one of the eight burns, on the side of the platform.
      const a = (q * Math.PI) / 2 + s * 0.496, lit = !z || (q === (z > 0 ? 3 : 1) && s * z > 0), set = (g: THREE.BufferGeometry) => g.rotateY(-a);
      put(block([2.325, 6.705, -0.6], [2.415, 6.775, 0.6], { bare: 'y+z-z+', fine: 0.7 }).map(set), lit ? lamp : plaster, lit ? (z ? '#8f95a3' : '#eef3ff') : '#c9ccd0');
      put([1, -1].flatMap(e => block([2.34, 6.69, e * 0.616 - 0.014], [2.4, 6.832, e * 0.616 + 0.014], { bare: 'y+', fine: 2 })).map(set), plaster, '#b9a77a');
    }
  }

  // The name, twice on each wall.
  const iron = k.skin('Metal', { rough: 0.45, metal: 0.3, thin: true }), name = words('АЛИШЕР НАВОИЙ', { high: 0.215, thick: 0.03, deep: 0.03, gap: 0.062 });
  for (const s of [1, -1]) for (const x of [9, -9]) k.add('hall', iron, name.shape.clone().rotateY(s > 0 ? Math.PI : 0).translate(x, 2.05, s * (WALL - 0.008)), '#1f1a17');
  // Along both walls a wire runs from pillar to pillar.
  const black = k.skin('Metal', { rough: 0.6, metal: 0.2, thin: true });
  both('bay', black, [...block([-3, 3.985, FACE - 0.07], [3, 3.992, FACE - 0.063], { bare: 'x-x+z+y+', fine: 9 }), ...[1, -1].flatMap(s => block([Math.min(s * 3, s * 2.97), 3.95, FACE - 0.09], [Math.max(s * 3, s * 2.97), 4.0, FACE], { bare: 'z+', fine: 1 }))], '#15120f');

  // Boards under the arches along the hall: the ways out on one side, the other line on the other. Read from both sides.
  const signs = signsOf(k), body = k.once('board body', 'Metal', { rough: 0.5, metal: 0.4 });
  for (const x of [33, -33]) for (const z of [-ROW, ROW]) {
    const out = z < 0, wide = out ? 1.4 : 1.94, [low, high] = [3.22, 0.52];
    k.add('hall', body, block([x - wide / 2 - 0.02, low - 0.02, z - 0.05], [x + wide / 2 + 0.02, low + high + 0.02, z + 0.05], { fine: 2 }), '#23272b');
    for (const s of [1, -1]) k.add('hall', body, column(ring(0.012, 5), [[low + high], [5.86]], { crease: 90, fine: 9 }).translate(x + s * wide * 0.36, 0, z), '#23272b');
    for (const look of [1, -1] as const) k.add('hall', signs.look, signs.face(`arch ${out} ${look}`, wide, high, 260, (c, { stops, here }, w, h) => {
      c.fillStyle = out ? '#e0a100' : '#0d4f9e';
      c.fillRect(0, 0, w, h);
      const css = out ? '#14181d' : '#ffffff';
      if (out) {
        // Whoever reads the side that looks to +z has x growing to the right.
        const sides = [-1, 1].map(s => k.exits[s === look ? 1 : -1].slice().sort((a, b) => a - b)), middle = w / 2 + (sides[0].length - sides[1].length) * 0.085;
        write(c, 'Chiqish', middle, h * 0.36, 0.115, css, { align: 'center', weight: 700 });
        write(c, 'Выход', middle, h * 0.7, 0.085, css, { align: 'center' });
        sides.forEach((ways, right) => {
          arrow(c, right ? w - 0.14 : 0.14, h / 2, 0.16, right ? 0 : 2, css);
          ways.forEach((n, i) => { const px = right ? w - 0.32 - (ways.length - 1 - i) * 0.17 : 0.32 + i * 0.17; c.fillStyle = css; c.fillRect(px - 0.07, h / 2 - 0.075, 0.14, 0.15); write(c, String(n), px, h / 2 + 0.008, 0.12, '#f2c12e', { align: 'center', weight: 700 }); });
        });
      } else {
        const to = stops[here].change[0], right = look < 0;
        write(c, to?.uz ?? '', w / 2, h * 0.34, 0.17, css, { align: 'center', wide: w - 0.7, weight: 700 });
        write(c, 'O‘tish · Переход', w / 2, h * 0.72, 0.1, css, { align: 'center', wide: w - 0.7 });
        // The passage to the other line begins at the end where x falls.
        arrow(c, right ? w - 0.2 : 0.2, h * 0.5, 0.22, right ? 0 : 2, css);
      }
    }).rotateY(look > 0 ? 0 : Math.PI).translate(x, low + high / 2, z + look * 0.053), out ? '#7a6620' : '#2c4f72');
  }
  // The line on a plate with a pointed foot, on columns that one walks towards.
  const [PW, PL] = [0.42, 0.9], foot: [number, number][] = [[-PW / 2, 0.11 - PL / 2], [0, -PL / 2], [PW / 2, 0.11 - PL / 2], [PW / 2, PL / 2 - 0.05], [PW / 2 - 0.08, PL / 2], [0.08 - PW / 2, PL / 2], [-PW / 2, PL / 2 - 0.05]], tablet = (size: number) => new THREE.ShapeGeometry(new THREE.Shape(foot.map(([a, b]) => new THREE.Vector2(a * size, b * size))));
  for (const [x, z] of [[-36, -ROW], [-18, -ROW], [18, ROW], [36, ROW]]) {
    const e = Math.sign(x), y = 1.68, face = x + e * (wide(y) + 0.02), hang = (g: THREE.BufferGeometry, out: number) => g.rotateY((e * Math.PI) / 2).translate(face + e * out, y, z);
    k.add('hall', body, hang(tablet(1.035), 0), '#70757c');
    // Its place on the sheet of signs is a rectangle: the plate is cut out of it.
    const whole = signs.face('line', PW, PL, 430, (c, { stops, here }, w, h) => {
      c.fillStyle = '#dfe2e8';
      c.fillRect(0, 0, w, h);
      const from = 0.145, pitch = (h - 0.29) / (stops.length - 1), px = 0.06;
      c.fillStyle = '#1559a8';
      c.fillRect(0, 0, w, 0.1);
      write(c, 'O‘zbekiston yo‘li', w / 2, 0.06, 0.038, '#ffffff', { align: 'center', wide: w - 0.1, weight: 700 });
      c.fillRect(px - 0.007, from, 0.014, h - 0.29);
      stops.forEach((stop, i) => {
        const at = from + i * pitch, own = i === here;
        if (own) { c.fillStyle = '#1559a8'; c.fillRect(px + 0.024, at - pitch * 0.44, w - px - 0.04, pitch * 0.88); }
        c.beginPath();
        c.arc(px, at, own ? 0.019 : 0.013, 0, 7);
        c.fillStyle = own || stop.change.length ? '#ffffff' : '#1559a8';
        c.fill();
        c.lineWidth = 0.006;
        c.strokeStyle = '#1559a8';
        c.stroke();
        write(c, stop.uz, px + 0.036, at + 0.002, 0.034, own ? '#ffffff' : '#1a2026', { wide: w - px - 0.056, weight: own ? 700 : 600 });
      });
      arrow(c, w / 2, h - 0.05, 0.05, 1, '#1559a8');
    }).getAttribute('uv'), plate = tablet(1), [p, uv] = [plate.getAttribute('position'), plate.getAttribute('uv')];
    for (let i = 0; i < p.count; i++) uv.setXY(i, whole.getX(2) + (p.getX(i) / PW + 0.5) * (whole.getX(1) - whole.getX(2)), whole.getY(2) + (p.getY(i) / PL + 0.5) * (whole.getY(1) - whole.getY(2)));
    k.add('hall', signs.look, hang(plate, 0.004), '#8a8a88');
  }
  for (const [x, z] of [[-37, -2.4], [-12.7, 2.35], [-1.7, 2.4], [1.7, -2.4], [12.7, -2.35], [37, 2.4]]) bench(k, hall, x, z, 0, 2.2, '#4c2c19');
  for (const s of [1, -1] as const) for (const x of [-15, 15]) notice(k, x, s, { wall: WALL, y: 1.45 });

  // Over the stairs at both ends: a white wall under the last arch, a lit box with the name on it.
  const limewash = `if (uv.y > ${float(FOOT)}) { tint = vec3(0.72, 0.73, 0.75) * (0.95 + 0.1 * grains(uv, 0.5).g); rough = 0.6; shine = 0.03; lean = vec3(0.0); gloss = 1.0; }`;
  const last = k.skin('Stone', { rough: 0.24, code: slabs({ size: [0.62, 0.345], shift: 'wild', kind: 'marble', drawn: 0.6, seam: 0.004, vary: 0.1, dark: 0.6 }) + limewash });
  for (const end of [1, -1] as const) {
    // The last columns are cut in half by the wall: what of them stands in the opening has a back.
    for (const s of [1, -1]) k.add('hall', stone, toward(net(1, 4, (i, j) => { const y = ys[j], z = ROW - wide(y) + i * 0.1; return [end * HALF, y, s * z, z - ROW, y]; }), [end, 0, 0]), MARBLE);
    const at = end * (HALF - 0.16), [broad, low, high] = [3.9, 3.98, 1.02];
    k.add('hall', body, block([Math.min(end * HALF, at), low, -broad / 2], [Math.max(end * HALF, at), low + high, broad / 2], { bare: end > 0 ? 'x+' : 'x-', fine: 1 }), '#191714');
    k.add('hall', signs.look, signs.face('end', broad - 0.1, high - 0.1, 200, (c, { stops, here, colour }, w, h) => {
      c.fillStyle = '#101317';
      c.fillRect(0, 0, w, h);
      c.fillStyle = colour;
      c.fillRect(0, h - 0.06, w, 0.06);
      write(c, stops[here].uz, w / 2, h * 0.33, 0.33, '#f3f1ea', { align: 'center', wide: w - 0.3, weight: 700 });
      write(c, `${stops[here].ru}  ·  Chiqish  ·  Выход`, w / 2, h * 0.69, 0.17, '#c9c5ba', { align: 'center', wide: w - 0.3 });
    }).rotateY((-end * Math.PI) / 2).translate(at - end * 0.004, low + high / 2, 0), '#3a3a3a');
  }

  stairs(k, hall, last);
  passage(k, hall, last, tiled, drawn);
  k.walk(-HALF, HALF, -EDGE, EDGE);
  for (let i = 1; i < COUNT; i++) for (const s of [1, -1]) k.post(i * STEP - HALF, s * ROW, 0.7);
  k.mark('train_1', 0, -1.1, TRACK).mark('train_2', 0, -1.1, -TRACK, Math.PI);
  return { step: STEP, count: COUNT };
}

/** Brown marble in courses of 34 cm, slabs of all lengths, lime that ran down over it. `x`: along the wall. */
const BROWN = (x: string) => `
    float side = sign(place.z) + sign(place.x) * 2.0, row = floor(uv.y / 0.345), y = uv.y - row * 0.345, x = ${x} / 0.62 + dice(vec2(row, side)) * 9.0, cell = floor(x), a = cell + (dice(vec2(cell, row + side * 7.0)) - 0.5) * 0.6, b = cell + 1.0 + (dice(vec2(cell + 1.0, row + side * 7.0)) - 0.5) * 0.6;
    if (x < a) { b = a; cell -= 1.0; a = cell; } else if (x > b) { a = b; cell += 1.0; b = cell + 1.0; }
    vec2 slab = vec2(cell, row + side * 50.0), at = vec2((x - cell) * 0.62, y);
    float t = dice(slab + 1.0), run = grains(vec2(${x} * 1.7 + side * 3.0, uv.y * 0.05), 0.5).g;
    vec4 cloud = grains(quarry(at, slab), 0.7);
    tint *= mix(vec3(0.62, 0.53, 0.47), vec3(0.80, 0.60, 0.40), t) * (0.74 + 0.4 * dice(slab + 7.0)) * streaks(quarry(at, slab), dice(slab + 3.0)) * (0.95 + 0.13 * smoothstep(0.5, 0.85, run));
    tint *= mix(vec3(1.0), vec3(1.06, 0.78, 0.58), smoothstep(0.45, 0.8, cloud.g) * dice(slab + 11.0)) * (0.84 + 0.32 * cloud.a);
    float line = seam(min(min(y, 0.345 - y), min(x - a, b - x) * 0.62), 0.004);
    tint *= 1.0 - 0.35 * line;
    lean += (across * (dice(slab + 5.0) - 0.5) + up * (dice(slab + 6.0) - 0.5)) * 0.01;
    gloss *= 0.5 * (1.0 - line);`;

/** Where x grows: the stairs climb in a hall as wide as they are, high and brown; over the way to the platform hangs a star of glazed straps. Measured from one photograph. */
function stairs(k: StationKit, hall: Room, last: ReturnType<StationKit['skin']>) {
  const MID = 6.34, { unit: U, half, low, top, cut, scale, size } = GIRIH, [wide, ceiling] = [half * U, MID + top * U];
  finish(k, hall, { end: 1, half: HALF, stairs: wide, top: 6, wall: WALL, track: TRACK, door: MID + low * U, from: 1.4, landing: 0, long: 24, wide, high: ceiling - 4.8, exits: [3, 2], looks: { end: last } }, {
    line: false,
    stone: room => k.skin('Stone', { rough: 0.34, shine: 0.03, more: VEINS, code: BROWN('uv.x') }, room),
    floor: room => k.skin('Stone', { rough: 0.17, mirror: true, code: slabs({ size: [0.6, 0.6], kind: 'granite', drawn: 0.6, seam: 0.003, vary: 0.1 }) + 'tint *= vec3(1.25, 1.2, 1.12);' }, room),
    more: (put, room, { x0, x1 }) => {
      const straps = k.skin('Relief', {
        rough: 0.3, pictures: { girih: art('alisher-navoiy', 'girih', '#8c9296'), slopes: art('alisher-navoiy', 'girihRelief') }, code: `
        vec4 paint = textureGrad(girih, uv, dx, dy), g = grains(place.zy, 0.37);
        tint *= mix(paint.rgb, vec3(dot(paint.rgb, vec3(0.3, 0.6, 0.1))), 0.3) * vec3(0.94, 0.98, 1.08) * (0.88 + 0.24 * g.g);
        carve(slopes, uv, dx, dy, 1.0, n, shade);
        lean += (across * (g.g - 0.5) + up * (g.a - 0.5)) * 0.05;
        rough = 0.2 + 0.14 * g.a;
        shine = 0.05;`,
      }, room);
      // Its right half and the reflection of it; the corners are cut as the ceiling is.
      const vs = [...lines(low, cut[1][1], 0.42), cut[0][1], top], aside = (v: number) => (v > cut[0][1] - 1e-6 ? cut[0][0] : v > cut[1][1] ? cut[1][0] + ((cut[0][0] - cut[1][0]) * (v - cut[1][1])) / (cut[0][1] - cut[1][1]) : half);
      for (const e of [1, -1]) put(straps, toward(net(5, vs.length - 1, (i, j) => { const v = vs[j], u = (aside(v) * i) / 5; return [x0 + 0.03, MID + v * U, -e * u * U, (u * scale) / size[0], 1 - ((top - v) * scale) / size[1]]; }), [1, 0, 0]), '#ffffff');
      put(straps, toward(net(2, 1, (i, j) => [x0 + j * 0.03, MID + low * U, (i - 1) * wide, 0.01, 0.01]), [0, -1, 0]), '#45402c');
      // The ceiling: a flat field between two beams, white slopes down to the walls.
      const white = k.skin('Plaster', { rough: 0.62, code: 'tint *= (0.92 + 0.14 * grains(uv, 0.5).g) * (1.0 - 0.25 * seam(abs(mod(uv.x, 3.0) - 1.5), 0.008));' }, room), grey = k.skin('Plaster', { rough: 0.6, code: 'vec4 g = grains(uv, 0.8); tint *= 0.72 + 0.5 * g.g - 0.3 * smoothstep(0.75, 0.95, g.b);' }, room), xs = lines(x0, x1, 0.9);
      const [edge, step, foot] = [cut[0][0] * U, MID + cut[0][1] * U, MID + cut[1][1] * U];
      put(white, toward(sheet([[-edge, ceiling], [edge, ceiling]], xs, { fine: 0.9 }), [0, -1, 0]), '#d9d8d2');
      for (const s of [1, -1]) {
        put(grey, toward(sheet([[s * edge, ceiling], [s * edge, step]], xs), [0, 0, -s]), '#a59f97');
        put(white, toward(sheet([[s * edge, step], [s * wide, foot]], xs), [0, -1, -s]), '#d9d8d2');
      }
      // Shelves of carved stone climb beside the stairs, a lamp on each that is turned to the star.
      const carved = k.skin('Plaster', { rough: 0.6, code: 'float p = abs(fract(uv.x / 0.11) - 0.5) * 2.0, t = (uv.y - 0.03) / 0.08, small = smoothstep(0.006, 0.03, point); if (t > 0.0 && t < 1.0) { float deep = min(1.0 - p - t, 0.4); tint *= 1.0 - 0.45 * smoothstep(0.0, 0.25, deep) * (1.0 - 0.5 * small); } tint *= 0.9 + 0.2 * grains(uv, 1.1).g;' }, room), iron = k.skin('Metal', { rough: 0.5, metal: 0.4 }, room), beam = k.skin('Glow', { rough: 0.4, glow: 350 }, room), faint = k.skin('Glow', { rough: 0.4, glow: 8 }, room);
      for (const s of [1, -1]) for (const [far, up] of [[1.72, 4.54], [4.6, 5.97], [7.48, 7.4]]) {
        const x = x0 + far, plan: Point[] = [[-0.43, 0], [-0.3, 0.42], [0.3, 0.42], [0.43, 0]], at = ([a, b]: Point, h: number): [number, number, number] => [x + a, up + h, s * (wide - b)];
        plan.slice(1).forEach((q, i) => { const p = plan[i], long = Math.hypot(q[0] - p[0], q[1] - p[1]); put(carved, toward(net(1, 1, (u, v) => [...at(u ? q : p, (v - 1) * 0.15), i * 0.44 + u * long, v * 0.15] as [number, number, number, number, number]), [i - 1, 0, i === 1 ? -s : 0]), '#8f887d'); });
        for (const [h, n] of [[0, 1], [-0.15, -1]]) put(carved, toward(net(1, 1, (u, v) => [...at([(u - 0.5) * (v ? 0.6 : 0.86), v * 0.42], h), u, 0.2] as [number, number, number, number, number]), [0, n, 0]), '#8f887d');
        // A flat floodlight on a bow, and a small lamp under the shelf.
        const lean = (g: THREE.BufferGeometry) => g.rotateZ(0.5).translate(x - 0.02, up + 0.1, s * (wide - 0.24));
        put(iron, block([-0.02, -0.055, -0.08], [0.02, 0.055, 0.08], { fine: 1 }).map(lean), '#15161a');
        put(beam, lean(toward(net(1, 1, (u, v) => [-0.022, (v - 0.5) * 0.095, (u - 0.5) * 0.14, u, v]), [-1, 0, 0])[0]), '#f6f7ff');
        put(faint, toward(net(1, 1, (u, v) => [x + (u - 0.5) * 0.4, up - 0.16, s * (wide - 0.3 + v * 0.05), u, v]), [0, -1, 0]), '#f2f4ff');
      }
      // Over the hall with the turnstiles.
      const lamp = k.skin('Glow', { rough: 0.5, glow: 9, code: 'glow *= 0.75 + 0.35 * smoothstep(0.5, 0.2, abs(uv.x - 0.5));' }, room);
      for (let x = x0 + 11.5; x < x1 - 1; x += 3) put(lamp, toward(net(1, 3, (u, v) => [x + (u - 0.5) * 0.3, ceiling - 0.02, (v / 3 - 0.5) * 3.2, u, v]), [0, -1, 0]), '#fff8ec');
    },
  });
}

/** Where x falls: the passage to the other line, a gallery of ceramics under beams of light. Proportions from one photograph. */
function passage(k: StationKit, hall: Room, last: ReturnType<StationKit['skin']>, tiled: (room: Room, tone?: string) => ReturnType<StationKit['skin']>, drawn: (room: Room) => ReturnType<StationKit['skin']>) {
  const WIDE = 4.6, HIGH = 3.95, [W, H, FROM, PITCH] = [4.1, 2.0, 1.38, 5.4];
  finish(k, hall, { end: -1, half: HALF, stairs: 2.7, top: 6, wall: WALL, track: TRACK, door: 3.9, wide: WIDE, high: HIGH, exits: [1], looks: { end: last } }, {
    // Ivory and rust, a dark strip at the foot.
    stone: room => k.skin('Stone', {
      rough: 0.22, more: VEINS, code: `
      float side = sign(place.z) + 3.0, row = floor(uv.y / 0.3), y = uv.y - row * 0.3, x = uv.x / 0.58 + dice(vec2(row, side)) * 9.0, cell = floor(x), a = cell + (dice(vec2(cell, row + side * 7.0)) - 0.5) * 0.5, b = cell + 1.0 + (dice(vec2(cell + 1.0, row + side * 7.0)) - 0.5) * 0.5, foot = uv.y - 4.8;
      if (x < a) { b = a; cell -= 1.0; a = cell; } else if (x > b) { a = b; cell += 1.0; b = cell + 1.0; }
      vec2 slab = vec2(cell, row + side * 50.0), at = vec2((x - cell) * 0.58, y);
      float t = dice(slab + 1.0), line = seam(min(min(y, 0.3 - y), min(x - a, b - x) * 0.58), 0.004);
      vec4 rust = grains(quarry(at, slab) * vec2(1.0, 0.4), 0.9);
      tint *= (t < 0.55 ? vec3(0.86, 0.83, 0.74) : t < 0.8 ? vec3(0.70, 0.71, 0.68) : vec3(0.88, 0.72, 0.54)) * (0.86 + 0.24 * dice(slab + 7.0)) * streaks(quarry(at, slab), dice(slab + 3.0));
      tint *= mix(vec3(1.0), vec3(1.05, 0.66, 0.38), smoothstep(0.55, 0.8, rust.g) * step(0.62, dice(slab + 11.0)) * 0.8);
      if (foot > 0.0 && foot < 0.3 && abs(place.z) > 3.0) { tint = foot < 0.14 ? vec3(0.02) : vec3(0.30, 0.30, 0.31) * streaks(quarry(vec2(mod(uv.x, 0.9), foot), vec2(floor(uv.x / 0.9), 3.0)), 0.5); line = max(seam(abs(foot - 0.14), 0.004), seam(mod(uv.x, 0.9), 0.004)); }
      tint *= 1.0 - 0.45 * line;
      lean += (across * (dice(slab + 5.0) - 0.5) + up * (dice(slab + 6.0) - 0.5)) * 0.008;
      gloss *= 0.6 * (1.0 - line);`,
    }, room),
    floor: room => k.skin('Stone', { rough: 0.15, mirror: true, code: slabs({ size: [0.62, 0.31], shift: 'wild', kind: 'granite', drawn: 0.5, seam: 0.003, vary: 0.16, lean: 0.002 }) + 'tint *= mix(vec3(0.95, 0.86, 0.74), vec3(0.72, 0.72, 0.72), grains(uv, 0.11).g);' }, room),
    more: (put, room, { x0, x1, y }) => {
      // The tiles up here are bluer.
      const glaze = tiled(room, 'vec3(0.74, 0.96, 1.22)'), scene = drawn(room), plaster = k.skin('Plaster', { rough: 0.6, code: 'tint *= 0.93 + 0.12 * grains(uv, 0.5).g;' }, room), lamp = k.skin('Glow', { rough: 0.5, glow: 32 }, room), ceiling = y + HIGH;
      // Beams across; a tube behind each of them lights the next one.
      const n = Math.round((x1 - x0) / 2), step = (x1 - x0) / n;
      for (let i = 0; i < n; i++) {
        const x = x0 + i * step;
        put(plaster, toward(sheet([[-WIDE, ceiling], [WIDE, ceiling]], [x + 0.42, x + 1.2, x + step], { fine: 1.1 }), [0, -1, 0]), '#dcdbd6');
        put(plaster, block([x, ceiling - 0.45, -WIDE], [x + 0.42, ceiling + 0.02, WIDE], { bare: 'z-z+y+', fine: 1.1 }), '#d2d1cc');
        put(lamp, toward(net(1, 5, (u, v) => [x + 0.5 + u * 0.1, ceiling - 0.05, (v / 5 - 0.5) * (WIDE * 2 - 0.8), u, v]), [0, -1, 0]), '#eef3ff');
      }
      // The gallery. uv of the tiles lie on the same sheets as those of the panels downstairs.
      const stone = k.skin('Stone', { rough: 0.2, thin: true, more: VEINS, code: slabs({ size: [0.6, 0.45], shift: 0.5, kind: 'plain', seam: 0.003, vary: 0.14, dark: 0.55, lean: 0.004 }) + 'tint *= streaks(uv + floor(uv / vec2(0.6, 0.45)) * 3.1, 0.75);' }, room), [SW, SH] = SHEETS.size, D = SHEETS.scale, BARE = [300 / SW, 1 - 1200 / SH];
      for (const s of [1, -1]) for (let i = 0; i < 4; i++) {
        type Flat = [a: number, b: number, c: number];
        const middle = x0 + 10.4 + i * PITCH, at = ([a, b, c]: Flat): [number, number, number] => [middle + a, y + FROM + H / 2 + b, s * (WIDE - c)], out: [number, number, number] = [0, 0, -s];
        const face = (nu: number, nv: number, place: (p: number, q: number) => Flat, uv: (p: number, q: number) => number[]) => toward(net(nu, nv, (p, q) => [...at(place(p, q)), ...uv(p, q)] as [number, number, number, number, number]), out);
        // Four strips that meet aslant in the corners of a square or a long field: `half` its sides, `band` their width, `from` and `to` how far across the border of the sheet they reach, metres.
        const border = (ha: number, hb: number, band: number, [from, to]: [number, number], c: number, mid = 0, size = 1) => ([[1, 0], [-1, 0], [0, 1], [0, -1]] as Point[]).flatMap(([p, q]) => {
          const [long, far] = p ? [hb, ha] : [ha, hb], put2 = (along: number, off: number): Flat => (p ? [mid + p * (far - off), along, c] : [mid + along, q * (far - off), c]);
          const cut2 = (u: number, v: number): [number, number] => { const off = v * band; return [(u / 3 - 0.5) * 2 * (long - off), off]; };
          return [
            ...face(3, 1, (u, v) => put2(...cut2(u, v)), (u, v) => [((from + (to - from) * v) * D) / SW, 1 - ((290 + (cut2(u, v)[0] / size + long / size) * D) % 1900) / SH]),
            ...toward(net(1, 1, (u, v) => [...at(p ? [mid + p * far, (u * 2 - 1) * long, c * v] : [mid + (u * 2 - 1) * long, q * far, c * v]), ...BARE] as [number, number, number, number, number]), p ? [p, 0, 0] : [0, q, 0]),
          ];
        });
        put(stone, face(4, 2, (p, q) => [(p / 4 - 0.5) * W, (q / 2 - 0.5) * H, 0.012], (p, q) => [(p / 4) * W, (q / 2) * H]), '#9b9d9a');
        put(glaze, border(W / 2, H / 2, 0.115, [0.087, 0.201], 0.03));
        const picture = (cell: number, a: number, rx: number, ry: number, c: number, zoom: number, round: boolean) => {
          const g = round ? new THREE.CircleGeometry(rx, 24) : new THREE.PlaneGeometry(rx * 2, ry * 2), [p, uv] = [g.getAttribute('position'), g.getAttribute('uv')], { columns, rows } = MEDALS;
          for (let q = 0; q < p.count; q++) { const [px, py] = [p.getX(q), p.getY(q)]; uv.setXY(q, ((cell % columns) + 0.5 + (px * zoom) / 1.632) / columns, 1 - (Math.floor(cell / columns) + 0.5 - (py * zoom) / 1.632) / rows); p.setXYZ(q, ...at([a + px, py, c])); }
          g.computeVertexNormals();
          put(scene, toward(g, out));
        }, disc = (a: number, r: number, c: number) => put(glaze, facing(net(24, 1, (u, v) => [...at([a + Math.cos((u / 12) * Math.PI) * r, Math.sin((u / 12) * Math.PI) * r, c * v]), ...BARE] as [number, number, number, number, number], u => [Math.cos((u / 12) * Math.PI), Math.sin((u / 12) * Math.PI), 0])));
        const poem = (i + (s > 0 ? 0 : 2)) % 4;
        if (i % 2 === 0) {
          for (const e of [1, -1]) { disc(e * 1.37, 0.41, 0.045); picture(5, e * 1.37, 0.41, 0.41, 0.045, 0.8 / 0.41, true); }
          put(glaze, border(0.7, 0.7, 0.3, [0.0, 0.315], 0.06, 0, 0.95));
          picture(poem, 0, 0.402, 0.402, 0.035, 0.54 / 0.402, false);
        } else {
          for (const e of [1, -1]) { put(glaze, border(0.265, 0.6, 0.03, [0.213, 0.253], 0.045, e * 1.37)); picture(5, e * 1.37, 0.237, 0.572, 0.04, 1.3, false); }
          const [R0, R1] = [0.58, 0.72], N = 32;
          disc(0, R1, 0.06);
          put(glaze, face(N, 1, (u, v) => { const a = (u / N) * Math.PI * 2, q = v ? R1 : R0; return [Math.cos(a) * q, Math.sin(a) * q, 0.06]; }, (u, v) => { const a = (u / N) * Math.PI * 2, q = v ? 1 : 0.8; return [(SHEETS.ring[0] + Math.abs(Math.cos(a) * q) * D) / SW, 1 - (SHEETS.ring[1] + (1 - Math.abs(Math.sin(a) * q)) * D) / SH]; }));
          picture(poem, 0, R0, R0, 0.04, 0.8 / R0, true);
        }
      }
    },
  });
}
