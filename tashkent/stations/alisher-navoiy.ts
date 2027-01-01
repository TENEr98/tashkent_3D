import * as THREE from 'three';
import { finish } from '../../engine/metro/ends.ts';
import { BED, tracks } from '../../engine/metro/fittings.ts';
import { across, block, facing, lines, net, type StationKit, toward } from '../../engine/metro/kit.ts';
import { float } from '../../engine/metro/skin.ts';
import { art } from './art.ts';
import { BALL as SHELL, MEDALS, PANEL, plateLine, SHEETS, SLICE } from './alisher-navoiy-art.ts';
import { archway, height, type Pointed, type Sails, sails, sailStops, turned } from '../../engine/metro/vault.ts';

// Alisher Navoiy, 1984. Architects V. Mahmudov and Ya. Mansurov, ceramics by A. Shaymuradov, panels by Chingiz Ahmarov, ornament by
// R. Muhamadjonov and A. Rahimov: pictures and ornament here are drawings of our own on the same subjects. Measured from seven photographs
// at once (docs/metro.md); the step of the columns, 6 m, is the scale.

const STEP = 6, COUNT = 16, HALF = (STEP * COUNT) / 2;
const [ROW, EDGE, TRACK, FACE, WALL] = [3, 5.05, 6.5, 8.6, 8.672];
/** Half a column: at the floor and where the arches begin; that height; the block at its foot and the courses over it. */
const [THICK, THIN, FOOT, BASE, COURSE] = [0.341, 0.283, 3.868, 0.333, 0.345];
const ARCH: Pointed = { half: ROW - THIN, rise: 2.072, r: 1.617, turn: (52 * Math.PI) / 180 }, BAND = 0.25;
const SAILS: Sails = { half: ROW - THIN, proud: 0.05, arch: ARCH, foot: FOOT, band: BAND, border: 0.06, step: 0.055, apex: 6.295, cross: 6.175, top: 6.5, deep: [0.29, 0.05] };
/** Over the track the square is a little narrower than over the middle. */
const SIDE = { z: (ROW + THIN + FACE) / 2, squeeze: (FACE - ROW - THIN) / 2 / (ROW - THIN) };
/** The dome is a part of a ball; its rim hides behind the cornice. */
const BALL = { r: SHELL.r, y: 5.74, rim: 2.58 };
/** Foot of the stone wall behind the track, under the level of the platform. */
const SILL = -0.55;
const MARBLE = '#cbc4b3', BLUE = '#b0c6d3', WHITE = '#e4e4e6';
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
/** How deep a place lies within a star of two squares; \`half_\` of their side. */
const STAR = 'float star8(vec2 p, float half_) { p = abs(p); return half_ - min(max(p.x, p.y), (p.x + p.y) * 0.70711); }\n';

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
      // Soles and brooms have darkened the foot.
      tint *= 1.0 - 0.3 * smoothstep(0.16, 0.0, y) * (0.5 + grains(uv, 0.9).g);
    } else if (face < 0.5) {
      // Two dowels in every stone within reach of a ladder.
      float hole = length(vec2(abs(uv.x) - 0.13, y - (low_ + high_) * 0.5));
      tint *= 1.0 - 0.75 * smoothstep(0.009 + point * 0.6, 0.004, hole) * step(row, 24.5) * smoothstep(0.016, 0.006, point);
    }
    line = max(line, seam(abs(y - ${float(FOOT)}), 0.016));
    if (face < 0.5 && y > ${float(FOOT)}) tint *= vec3(0.80, 0.75, 0.66);
    if (row < 0.5) tint *= vec3(0.70, 0.71, 0.72) * (0.85 + 0.3 * t);
    tint *= 1.0 - 0.52 * min(1.0, line) * vec3(0.94, 1.0, 1.06);
    rough = mix(0.17, 0.24, grains(uv, 0.37).g);
    gloss *= 1.0 - min(1.0, line);`,
  });
  // The wall behind the track: courses of 30 cm, no two slabs of one length, rust and damp in the stone.
  const wall = k.skin('Stone', {
    rough: 0.36, shine: 0.03, more: VEINS, code: `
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
    tint *= mix(vec3(1.0), vec3(1.12, 0.78, 0.42), smoothstep(0.6, 0.78, big) * (0.35 + 0.65 * dice(slab + 11.0)) * (1.0 - flat_ * 0.7)) * (0.9 + 0.2 * damp);
    float line = seam(from, 0.004);
    tint *= 1.0 - 0.45 * line * vec3(0.9, 1.0, 1.1);
    lean += (across * (dice(slab + 5.0) - 0.5) + up * (dice(slab + 6.0) - 0.5)) * 0.012;
    rough = mix(0.32, 0.44, grains(uv, 0.5).g);
    gloss *= 1.0 - line;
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
    rough: 0.55, code: `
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
    vec3 clay_ = mix(vec3(0.262, 0.158, 0.110), vec3(0.315, 0.225, 0.150), t * t) * (0.86 + 0.28 * dice(id + 5.0)) * speck, marble_ = vec3(0.44, 0.44, 0.395) * (0.92 + 0.14 * t) * mix(1.0, streaks(quarry(at, id), 0.3), 0.5), dark_ = vec3(0.052, 0.055, 0.060) * (0.8 + 0.4 * t) * speck;
    tint = mix(kind < 0.5 ? clay_ : kind < 1.5 ? marble_ : dark_, vec3(0.215, 0.195, 0.175) * speck * (0.9 + 0.2 * t), rim);
    lean += vec3(dice(id + 7.0) - 0.5, 0.0, dice(id + 8.0) - 0.5) * 0.0035;
    rough = mix(0.14, 0.2, grains(place.xz, 0.21).g) + rim * 0.22;
    tint *= 1.0 - 0.42 * line;
    float yellow = smoothstep(4.455 - point, 4.455 + point, az) * (1.0 - smoothstep(4.545 - point, 4.545 + point, az));
    tint = mix(tint, vec3(0.80, 0.55, 0.04) * (0.8 + 0.3 * grains(place.xz, 1.3).a), yellow);
    rough = mix(rough, 0.5, yellow);
    gloss *= 1.0 - line;`,
  });
  const lamp = k.skin('Glow', { rough: 1, glow: 150 });
  // Glazed flowers and straps on the white shell of a dome. uv is the shell unrolled from its top; a slice of fifteen degrees and its
  // reflections make the whole. Sixteen drawings: no two domes side by side are alike.
  const painted = k.skin('Relief', {
    rough: 0.6, pictures: { domes: art('alisher-navoiy', 'domes', '#b9bbc2'), reliefs: art('alisher-navoiy', 'domeReliefs') }, code: `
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
    tint *= mix(vec3(1.24, 1.20, 1.15) * (0.94 + 0.1 * g), mix(paint.rgb, vec3(dot(paint.rgb, vec3(0.3, 0.6, 0.1))), 0.15) * 1.5, glaze);
    shade *= mix(1.0, h.z, mix(0.3, 0.6, glaze));
    rough = mix(0.62, 0.2 + 0.1 * g, glaze);
    shine = mix(0.04, 0.055, glaze);`,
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
  both('bay', granite, toward(net(8, 2, (i, j) => [-3 + i * 0.75, BED + ((SILL - BED) * j) / 2, FACE, -3 + i * 0.75, j * 0.5]), [0, 0, -1]), '#4b3523');

  tracks(k, hall, { z: TRACK, edge: EDGE, wall: FACE }, STEP);

  // The panels. Their shadows are worked out here: the light of a bay is the same in all of them, whether a panel hangs there or not.
  const glaze = k.skin('Relief', {
    rough: 0.2, shine: 0.055, thin: true, pictures: { sheet: art('alisher-navoiy', 'panel', '#63a896'), slopes: art('alisher-navoiy', 'panelRelief') }, code: `
    vec4 paint = textureGrad(sheet, uv, dx, dy), g = grains(place.xy, 0.41);
    tint *= paint.rgb * (0.86 + 0.28 * g.g);
    carve(slopes, uv, dx, dy, 1.0, n, shade);
    // Glaze never lies quite even.
    lean += (across * (g.g - 0.5) + up * (g.a - 0.5)) * 0.05;
    rough = 0.17 + 0.12 * g.a;`,
  }), scene = k.skin('Relief', {
    rough: 0.16, shine: 0.055, thin: true, pictures: { book: art('alisher-navoiy', 'scenes', '#a5c2c6'), slopes: art('alisher-navoiy', 'sceneReliefs') }, code: `
    vec4 g = grains(place.xy, 0.41);
    tint *= textureGrad(book, uv, dx, dy).rgb * (0.9 + 0.2 * g.g);
    carve(slopes, uv, dx, dy, 1.0, n, shade);
    lean += (across * (g.g - 0.5) + up * (g.a - 0.5)) * 0.06;
    rough = 0.14 + 0.1 * g.a;`,
  }), ground = k.skin('Stone', {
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
    vec2 in_ = vec2(${float(+(PANEL.half - PANEL.band).toFixed(3))} - abs(uv.x), min(uv.y - ${float(PANEL.band)}, ${float(+(PANEL.crest - PANEL.band).toFixed(3))} - uv.y)), on = abs(uv - vec2(0.0, ${float(PLATE)})) - vec2(0.9, 0.24);
    float near = min(min(in_.x, in_.y), min(length(uv - vec2(0.0, ${float(MEDAL)})) - ${float(PANEL.ring[1])}, length(max(on, 0.0))));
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
    const N = 40, turn = (i: number, r: number): [number, number] => { const a = (i / N) * Math.PI * 2; return [Math.cos(a) * r, MEDAL + Math.sin(a) * r]; };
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
    k.add('hall', ground, face(4, 7, (i, j) => [mix(-IN, IN, i / 4), mix(PB, TOP, j / 7), OUT.ground], (a, b) => [a, b]), '#8b8489');
  }

  // Three domes on folded sails.
  const at = (z: number) => (g: THREE.BufferGeometry) => (z ? g.clone().scale(1, 1, SIDE.squeeze).translate(0, 0, z) : g);
  for (const z of [0, SIDE.z, -SIDE.z]) {
    const n = z ? 36 : 48, vault = sails(SAILS, z ? 1 : 2, n), r = vault.round;
    const put = (shapes: THREE.BufferGeometry[], look: THREE.Material, css: string) => k.add('bay', look, shapes.map(at(z)), css);
    put([vault.blue, vault.under], plaster, BLUE);
    // The ring, the white cove with its lamps, two belts of carving, and the ledge behind which the dome begins.
    put([turned([[r, 6.5], [r, 6.56]], n, { x: 600 }), turned([[r, 6.56], [2.59, 6.77]], n), turned([[2.59, 6.77], [2.533, 6.83]], n, { x: 200 }), turned([[2.533, 6.83], [2.313, 6.84]], n), turned([[2.313, 6.84], [2.292, 6.92]], n, { x: 400 }), turned([[2.292, 6.92], [2.27, 7.025]], n), ...toward(turned([[2.27, 7.025], [BALL.rim, 7.03]], n), [0, 1, 0])], plaster, WHITE);
    const rim = Math.asin(BALL.rim / BALL.r);
    put([net(n, 6, (i, j) => { const [a, t] = [(i / n) * Math.PI * 2, rim * (1 - j / 6)], far = BALL.r * Math.sin(t); return [Math.cos(a) * far, BALL.y + BALL.r * Math.cos(t), Math.sin(a) * far, Math.cos(a) * BALL.r * t, Math.sin(a) * BALL.r * t]; }, (i, j) => { const [a, t] = [(i / n) * Math.PI * 2, rim * (1 - j / 6)]; return [-Math.cos(a) * Math.sin(t), -Math.cos(t), -Math.sin(a) * Math.sin(t)]; })].map(facing), painted, '#a7aeb0');
    for (let q = 0; q < 4; q++) for (const s of [1, -1]) {
      // Over the tracks only one of the eight burns, on the side of the platform.
      const a = (q * Math.PI) / 2 + s * 0.496, lit = !z || (q === (z > 0 ? 3 : 1) && s * z > 0), set = (g: THREE.BufferGeometry) => g.rotateY(-a);
      put([set(new THREE.CylinderGeometry(0.016, 0.016, 1.2, 6, 1, true).rotateX(Math.PI / 2).translate(2.365, 6.708, 0))], lit ? lamp : plaster, lit ? (z ? '#8f95a3' : '#eef3ff') : '#c9ccd0');
      put([...block([2.338, 6.742, -0.6], [2.392, 6.832, 0.6], { bare: 'y+z-z+', fine: 0.7 }), ...[1, -1].flatMap(e => block([2.325, 6.685, e * 0.618 - 0.014], [2.405, 6.8, e * 0.618 + 0.014], { bare: 'y+', fine: 2 }))].map(set), plaster, '#dfd8c2');
    }
  }

  for (const end of [1, -1] as const) finish(k, hall, { end, half: HALF, stairs: 2.7, top: 6, wall: WALL, track: TRACK, exits: end > 0 ? [2, 3] : [1], looks: {} });
  k.walk(-HALF, HALF, -EDGE, EDGE);
  for (let i = 1; i < COUNT; i++) for (const s of [1, -1]) k.post(i * STEP - HALF, s * ROW, 0.7);
  k.mark('train_1', 0, -1.1, TRACK).mark('train_2', 0, -1.1, -TRACK, Math.PI);
  return { step: STEP, count: COUNT };
}
