import { BLUE, CHALK, type Clay, DEEP, ease, type Head, OCHRE, SKIN, type Tone } from '../../../engine/metro/clay.ts';
import { Painting } from '../../../engine/metro/painter.ts';
import { paper, type Pen, relief, ribbon, scroll } from '../../../engine/metro/relief.ts';

// Twelve medallions on the subjects of those by Arnold Gan at Kosmonavtlar: the same size, place, colours and manner, the drawings are our
// own. No face is a likeness. From the east to the west; first the wall behind the track to Beruniy, then the one behind the track to Do'stlik.

const BROWN: Tone = [74, 46, 36], HAIR: Tone = [104, 78, 62], GREY: Tone = [226, 226, 220], PALE: Tone = [206, 214, 214];
/** Hair on a head of size `s`: cut short and combed aside, or, with `long`, in waves to the ears. */
const hair = (c: Clay, x: number, y: number, z: number, s: number, { tone = HAIR, long = 0, way = 0, high = 1 } = {}) => {
  const turn = way * 0.2 * s, top = (a: number) => y + (0.99 - a * a * 0.52) * s * high;
  // The mass of it behind the brow and over the ears.
  c.add([x - s, y + 0.1 * s, x + s, y + 1.2 * s], (px, py) => { const [a, b] = [(px - x) / s, (py - y) / s / high], brow = 0.56 - 0.9 * Math.max(0, Math.abs(a + way * 0.2) - 0.34) ** 1.3 + 0.05 * Math.sin(a * 9 + 1), q = (a / 0.8) ** 2 + ((b - 0.1) / 0.97) ** 2; return q > 1 || b < brow - (long ? 0.3 * ease(0.4, 0.7, Math.abs(a)) : 0) ? NaN : z + (0.12 + Math.sqrt(1 - q) * 0.86) * s; }, { tone, blend: s * 0.04, thick: 0.8 });
  c.strands(40, t => [x + turn + (-0.3 + t * 0.16) * s, y + (0.62 + t * 0.34) * s * high], t => [x + turn + (t * 0.5 - 0.05) * s, top(t * 0.4) + 0.05 * s], (t, r) => [x + turn + (0.34 + t * 0.34) * s, y + (0.5 + t * 0.2 + r * 0.06) * s * high], z + 0.72 * s, s * 0.026, { tone });
  c.strands(22, t => [x + turn - (0.3 + t * 0.1) * s, y + (0.66 + t * 0.26) * s * high], t => [x - (0.56 + t * 0.08) * s, y + (0.78 + t * 0.06) * s * high], (t, r) => [x - (0.66 + t * 0.05) * s, y + (0.28 + t * 0.2 + r * 0.05) * s], z + 0.6 * s, s * 0.026, { tone });
  if (long) for (const e of [-1, 1]) c.strands(26, t => [x + e * (0.4 + t * 0.3) * s, y + (0.72 - t * 0.16) * s], (t, r) => [x + e * (0.86 + r * 0.1) * s, y + (0.42 - t * 0.2) * s], (t, r) => [x + e * (0.6 + t * 0.2 + r * 0.06) * s, y + (0.06 - t * 0.5) * s], z + 0.4 * s, s * 0.032, { tone });
  return c;
};
/** A suit for space about the neck: rolls of the collar, shoulders, sleeves that go down to `left` and `right`. */
const suit = (c: Clay, x: number, y: number, s: number, left?: [number, number], right?: [number, number]) => {
  c.ball(x, y - 1.15 * s, -0.5, 1.25 * s, 1.0 * s, 0.5 * s, 0, { tone: DEEP, thick: 0.85 });
  c.limb([[x - 0.75 * s, y - 0.55 * s, -0.25, 0.32 * s], [x, y - 0.78 * s, -0.1, 0.4 * s], [x + 0.75 * s, y - 0.55 * s, -0.25, 0.32 * s]], { folds: 5, tone: PALE });
  for (const [side, to] of [[-1, left], [1, right]] as const) { const [a, b] = to ?? [x + side * 1.35 * s, y - 1.7 * s]; c.limb([[x + side * 0.85 * s, y - 0.68 * s, -0.16, 0.34 * s], [(x + side * 1.45 * s + a) / 2, (y - 1.35 * s + b) / 2, 0, 0.28 * s], [a, b, 0.12, 0.2 * s]], { folds: 7, tone: PALE }); }
  return c.limb([[x - 0.5 * s, y - 0.42 * s, 0.12, 0.1 * s], [x, y - 0.66 * s, 0.24, 0.12 * s], [x + 0.5 * s, y - 0.42 * s, 0.12, 0.1 * s]], { tone: BLUE, folds: 9 });
};
/** Somebody in a glass helmet. */
const flier = (p: Painting, x: number, y: number, s: number, { curls = 0, left, right, ...head }: Head & { curls?: number; left?: [number, number]; right?: [number, number] } = {}, more?: (c: Clay) => unknown) => p.figure(c => {
  suit(c, x, y, s * 1.12, left, right);
  c.limb([[x, y - 0.5 * s, 0, 0.3 * s], [x, y - 0.95 * s, 0, 0.34 * s]], { tone: SKIN });
  c.head(x, y, 0.05, s, head);
  hair(c, x, y, 0.05, s, { long: curls, way: head.way });
  more?.(c);
}).helmet(x, y - 0.02 * s, s * 1.42);
const beard = (c: Clay, x: number, y: number, z: number, s: number, long: number, tone = GREY) => c.strands(70, t => [x + (t - 0.5) * 0.95 * s, y - (0.42 + 0.3 * (1 - (2 * t - 1) ** 2)) * s], t => [x + (t - 0.5) * 1.1 * s, y - (0.9 + long * 0.35) * s], (t, r) => [x + (t - 0.5) * 0.34 * s + (r - 0.5) * 0.12 * s, y - (1.1 + long * (1 - Math.abs(t - 0.5) * 0.9)) * s], z + 0.62 * s, s * 0.04, { tone }).strands(18, t => [x + (t - 0.5) * 0.12 * s, y - 0.3 * s], t => [x + (t - 0.5) * 0.5 * s, y - 0.3 * s], (t, r) => [x + (t - 0.5) * 0.85 * s, y - (0.5 + r * 0.1) * s], z + 0.78 * s, s * 0.03, { tone });
const rocket = (c: Clay, x: number, y: number, s: number, lean: number, tone = OCHRE) => {
  const at = (a: number, b: number): [number, number] => [x + (a * Math.cos(lean) - b * Math.sin(lean)) * s, y + (a * Math.sin(lean) + b * Math.cos(lean)) * s];
  c.limb([[...at(0, -0.5), -0.3, 0.13 * s], [...at(0, 0.1), -0.3, 0.13 * s], [...at(0, 0.5), -0.3, 0.02 * s]], { tone });
  for (const e of [-1, 1]) c.limb([[...at(e * 0.19, -0.55), -0.34, 0.07 * s], [...at(e * 0.12, -0.05), -0.34, 0.02 * s]], { tone });
};

const WORKS: ((p: Painting) => Painting)[] = [
  // Tsiolkovsky: an old man with a beard and spectacles, rockets in his mind.
  p => {
    p.board(BROWN, [{ at: [0.52, 0.4], r: 0.62, tone: BLUE, thick: 0.45 }, { at: [-0.55, 0.3], r: 0.5, tone: [150, 112, 82] }]).swirl(0.5, 0.42, 0.45, CHALK, 30, 0.25).stars(60);
    p.figure(c => {
      rocket(c, 0.6, 0.42, 0.42, -0.5); rocket(c, -0.7, 0.36, 0.26, 0.35, PALE); rocket(c, 0.74, -0.06, 0.2, -0.9, PALE);
      c.limb([[-0.85, -0.9, -0.4, 0.4], [-0.5, -0.56, -0.3, 0.3], [-0.05, -0.5, -0.2, 0.3], [0.45, -0.58, -0.3, 0.3], [0.8, -0.95, -0.4, 0.4]], { tone: DEEP, folds: 5, thick: 0.9 });
      c.head(-0.05, 0.18, 0, 0.42, { way: 0.28, age: 1, stern: 0.7, smile: 0.05 });
      c.strands(40, t => [-0.05 + (t < 0.5 ? -0.24 : 0.2), 0.42 - (t % 0.5) * 0.5], t => [-0.05 + (t < 0.5 ? -0.42 : 0.33), 0.44 - (t % 0.5) * 0.5], (t, r) => [-0.05 + (t < 0.5 ? -0.36 : 0.3) + (r - 0.5) * 0.06, 0.2 - (t % 0.5) * 0.5], 0.12, 0.02, { tone: GREY });
      beard(c, 0, 0.18, 0, 0.42, 0.75);
    });
    for (const e of [-1, 1]) p.arc(0.06 + e * 0.105, 0.222, 0.078, 0.07, 0, 360, 0.011, OCHRE, 0.95);
    return p.stroke([[0.03, 0.235], [0.06, 0.25], [0.09, 0.235]], 0.01, OCHRE, 0.95).stroke([[-0.12, 0.23], [-0.2, 0.25], [-0.28, 0.24]], 0.009, OCHRE, 0.85).legend('К.Э. ЦИОЛКОВСКИЙ', 222, { out: false });
  },
  // Man, mind, universe: two faces grow out of one cloud of stars, a hand holds the earth up to them.
  p => {
    p.board(BROWN, [{ at: [0, 0.25], r: 0.95, tone: BLUE, thick: 0.6 }]).swirl(0, 0.2, 0.9, BLUE, 70, 0.35).swirl(0.05, 0.3, 0.55, CHALK, 30, 0.28);
    p.figure(c => {
      c.head(-0.36, 0.26, -0.1, 0.36, { way: 0.62, tone: PALE, eyes: 'shut', blend: 0.03 });
      c.head(0.38, 0.22, -0.1, 0.35, { way: -0.62, tone: BLUE, eyes: 'shut', blend: 0.03 });
      for (const s of [-1, 1]) c.strands(90, t => [s * (0.3 - t * 0.08), 0.6 - t * 0.02], (t, r) => [s * (0.5 + t * 0.3), 0.86 - t * 0.5 + r * 0.05], (t, r) => [s * (0.92 - Math.abs(t - 0.5) * 0.24 - r * 0.05), 0.5 - t * 1.05 + r * 0.06], 0.1, 0.013, { tone: s < 0 ? PALE : BLUE });
      c.ball(0, -0.26, 0.2, 0.17, 0.17, 0.17, 0, { tone: BLUE });
      c.limb([[0.1, -1.1, 0, 0.2], [0.02, -0.86, 0.05, 0.14]], { tone: SKIN, folds: 3 });
      c.hand(0, -0.84, 0.1, 0.3, Math.PI / 2, 1, 0.55);
    });
    for (let i = 0; i < 6; i++) p.arc(0, -0.26, 0.25 + i * 0.045, 0.09 + i * 0.016, 0, 360, 0.007, OCHRE, 0.65, i * 0.52);
    return p.stars(110).legend('ЧЕЛОВЕК. РАЗУМ. ВСЕЛЕННАЯ', 196, { out: false });
  },
  // Intercosmos: two friends, their hands meet.
  p => {
    p.board(BROWN, [{ at: [0, 0.35], r: 0.85, tone: DEEP }]).swirl(0, 0.35, 0.85, BLUE, 50).stars(70);
    flier(p, -0.4, 0.3, 0.25, { way: 0.45, smile: 0.5, left: [-0.72, -0.5], right: [-0.1, -0.4] });
    flier(p, 0.38, 0.26, 0.26, { way: -0.4, smile: 0.8, left: [0.1, -0.44], right: [0.72, -0.5] }, c => c.hand(0.12, -0.42, 0.3, 0.2, 2.9, -1, 0.5).hand(-0.14, -0.4, 0.36, 0.2, 0.15, 1, 0.45));
    return p.legend('ПРОГРАММА «ИНТЕРКОСМОС»', 198, { out: false });
  },
  // Soyuz and Apollo: two ships meet over the earth.
  p => {
    p.board(BROWN, [{ at: [0, -0.6], r: 1, tone: BLUE, thick: 0.75 }]).stars(160).swirl(0.3, 0.45, 0.6, BLUE, 30);
    p.figure(c => {
      c.ball(0, -1.55, -1, 1.35, 1.1, 0.7, 0, { tone: BLUE, thick: 0.85 });
      for (const e of [-1, 1]) for (let i = 0; i < 4; i++) c.limb([[-0.5 - e * 0.05 + i * 0.03 + e * (0.02 + i * 0.012), -0.02 + e * (0.15 + i * 0.1), -0.1, 0.05], [-0.36 + i * 0.03 - e * 0.05, 0.02 + e * (0.15 + i * 0.1), -0.1, 0.05]], { tone: DEEP, blend: 0.005 });
      c.limb([[-0.78, -0.1, 0, 0.13], [-0.5, 0, 0, 0.13]], { folds: 3, tone: PALE }).limb([[-0.5, 0, 0, 0.14], [-0.36, 0.05, 0, 0.1]], { tone: PALE }).ball(-0.22, 0.1, 0.02, 0.13, 0.13, 0.13, 0, { tone: PALE }).limb([[-0.1, 0.14, 0, 0.07], [0.1, 0.21, 0, 0.07]], { tone: OCHRE, folds: 4 });
      c.limb([[0.1, 0.21, 0, 0.06], [0.28, 0.27, 0, 0.19]], { tone: PALE, blend: 0.01 }).limb([[0.3, 0.28, 0, 0.19], [0.62, 0.39, 0, 0.19]], { folds: 2, tone: DEEP, blend: 0.01 }).limb([[0.64, 0.4, -0.05, 0.06], [0.78, 0.45, -0.05, 0.14]], { tone: PALE, blend: 0.01 });
      c.cut([[0.4, 0.12], [0.34, 0.47]], 0.01, 0.04).cut([[-0.65, -0.17], [-0.7, 0.06]], 0.01, 0.03);
    });
    for (let i = 0; i < 14; i++) p.arc(0, -1.55, 1.37 + i * 0.012, 1.12 + i * 0.012, 50 + i, 130 - i, 0.008, CHALK, 0.32 - i * 0.015);
    return p.legend('«СОЮЗ» – «АПОЛЛОН»', 216, { out: false });
  },
  // The first woman in space: daisies in her hand.
  p => {
    p.board(BROWN, [{ at: [0, 0.35], r: 0.85, tone: DEEP }]).swirl(0, 0.3, 0.9, BLUE, 50).stars(60);
    flier(p, 0, 0.32, 0.31, { curls: 1, way: -0.14, wide: 0.93, smile: 0.45, age: 0, left: [-0.2, -0.46], right: [0.66, -0.66] }, c => c.hand(-0.2, -0.46, 0.3, 0.22, 0.5, -1, 0.75));
    for (let n = 0; n < 10; n++) {
      const [x, y] = [0.26 + p.dice(-0.2, 0.3), -0.16 + p.dice(-0.14, 0.16)], turn = p.dice(0, 6), flat = p.dice(0.72, 1);
      p.stroke([[x, y], [x - 0.07, y - 0.15], [0.02, -0.38]], 0.008, [120, 148, 120], 0.8);
      for (let i = 0; i < 13; i++) { const a = turn + (i / 13) * 6.283, q = p.dice(0.066, 0.078); p.stroke([[x + Math.cos(a) * 0.014, y + Math.sin(a) * 0.014 * flat], [x + Math.cos(a) * q * 0.6, y + Math.sin(a) * q * 0.6 * flat], [x + Math.cos(a) * q, y + Math.sin(a) * q * flat]], 0.022, i % 4 ? [242, 243, 238] : [200, 214, 222], 0.95); }
      p.arc(x, y, 0.011, 0.01, 0, 360, 0.024, [224, 176, 78], 1);
    }
    return p.legend('ПЕРВАЯ В МИРЕ ЖЕНЩИНА-КОСМОНАВТ В.В. ТЕРЕШКОВА', 168, { out: false, high: 0.07 });
  },
  // Dzhanibekov: a man who works with both hands in open space.
  p => {
    p.board(BROWN, [{ at: [0, 0.4], r: 0.85, tone: BLUE, thick: 0.4 }]).swirl(-0.05, 0.25, 0.92, BLUE, 60).stars(80);
    return flier(p, 0.04, 0.4, 0.27, { way: 0.12, smile: 0.25, stern: 0.3, left: [-0.42, -0.14], right: [0.5, 0.02] }, c => c.hand(-0.42, -0.12, 0.35, 0.22, 2.35, -1, 0.4).hand(0.52, 0.05, 0.35, 0.22, 1.1, 1, 0.3)).legend('НАШ ЗЕМЛЯК КОСМОНАВТ В.А. ДЖАНИБЕКОВ', 182, { out: false, high: 0.075 });
  },
  // Ulugh Beg: a sage in a turban, his sextant and the sky he measured.
  p => {
    p.board(BROWN, [{ at: [-0.5, 0.5], r: 0.6, tone: DEEP }]).swirl(-0.5, 0.5, 0.4, CHALK, 30, 0.22).stars(80, OCHRE);
    p.figure(c => {
      c.limb([[-0.85, -0.98, -0.5, 0.4], [-0.5, -0.5, -0.35, 0.32], [0.08, -0.42, -0.25, 0.32], [0.62, -0.5, -0.35, 0.32], [0.95, -0.98, -0.5, 0.4]], { tone: DEEP, folds: 4 });
      c.head(0.08, 0.16, 0, 0.36, { way: -0.32, age: 0.9, stern: 0.5, smile: 0, wide: 0.94 });
      for (const [y, r, w] of [[0.44, 0.1, 0.33], [0.55, 0.11, 0.35], [0.66, 0.1, 0.27]]) c.limb([[0.08 - w, y - 0.03, 0, r * 0.7], [0.0, y + 0.02, 0.2, r], [0.16, y + 0.05, 0.2, r], [0.08 + w, y + 0.03, 0, r * 0.7]], { tone: PALE, folds: 5, blend: 0.02, deep: 0.16 });
      c.ball(0.1, 0.77, 0, 0.13, 0.09, 0.12, 0, { tone: [150, 70, 58] });
      beard(c, 0.02, 0.16, 0, 0.36, 0.5);
      c.limb([[0.78, -0.8, 0.1, 0.24], [0.42, -0.62, 0.22, 0.18], [0.16, -0.58, 0.3, 0.12]], { tone: DEEP, folds: 5 }).limb([[-0.72, -0.84, 0.05, 0.24], [-0.36, -0.7, 0.16, 0.18], [-0.12, -0.68, 0.22, 0.12]], { tone: DEEP, folds: 5 });
      c.hand(-0.12, -0.68, 0.2, 0.19, 0.12, -1, 0.35).hand(0.18, -0.57, 0.32, 0.19, Math.PI - 0.05, 1, 0.3);
    });
    for (let i = 0; i < 4; i++) p.arc(-0.72, 0.1, 0.36 + i * 0.026, 0.36 + i * 0.026, -24, 66, 0.008, OCHRE, 0.85);
    for (let i = 0; i < 14; i++) { const a = ((-23 + i * 6.8) * Math.PI) / 180; p.stroke([[-0.72 + Math.cos(a) * 0.36, 0.1 + Math.sin(a) * 0.36], [-0.72 + Math.cos(a) * 0.438, 0.1 + Math.sin(a) * 0.438]], 0.006, OCHRE, 0.85); }
    return p.stroke([[-0.72, 0.1], [-0.42, 0.44]], 0.011, OCHRE, 0.95).legend('МИРЗО УЛУГБЕК', 66);
  },
  // Lunokhod: eight wheels in the dust of the moon, the earth over the hills.
  p => {
    p.board(BROWN, [{ at: [-0.5, 0.52], r: 0.5, tone: BLUE, thick: 0.6 }]).stars(140);
    p.figure(c => {
      c.ball(-0.5, 0.52, -0.6, 0.21, 0.21, 0.21, 0, { tone: BLUE });
      c.ball(0, -1.4, -0.9, 1.7, 1.02, 0.7, 0, { tone: [176, 168, 156], thick: 0.85 });
      for (const [x, y, r] of [[-0.56, -0.58, 0.15], [0.54, -0.68, 0.12], [-0.08, -0.82, 0.1], [0.12, -0.52, 0.055], [-0.3, -0.7, 0.05]]) c.cut(Array.from({ length: 13 }, (_, i): [number, number] => [x + Math.cos(i * 0.5236) * r, y + Math.sin(i * 0.5236) * r * 0.34]), 0.014, -0.05).cut([[x - r * 0.6, y], [x + r * 0.6, y]], r * 0.3, 0.07);
      c.limb([[0.34, 0.14, -0.1, 0.03], [0.66, 0.6, -0.1, 0.025]], { tone: OCHRE }).ball(0.5, 0.42, -0.12, 0.2, 0.05, 0.03, 0.9, { tone: PALE });
      c.limb([[-0.32, 0.02, 0, 0.19], [0.32, 0.02, 0, 0.22]], { tone: PALE, blend: 0.01 }).limb([[-0.44, 0.19, 0.04, 0.045], [0.44, 0.24, 0.04, 0.045]], { tone: DEEP }).limb([[-0.42, 0.24, 0, 0.03], [-0.66, 0.46, 0, 0.03]], { tone: DEEP });
      for (const x of [-0.4, -0.14, 0.13, 0.4]) { c.ball(x, -0.25, 0.12, 0.125, 0.135, 0.06, 0, { tone: DEEP, blend: 0 }); c.cut(Array.from({ length: 13 }, (_, i): [number, number] => [x + Math.cos(i * 0.5236) * 0.09, -0.25 + Math.sin(i * 0.5236) * 0.1]), 0.014, 0.035); c.ball(x, -0.25, 0.15, 0.045, 0.05, 0.06, 0, { tone: PALE, blend: 0.01 }); }
      for (const y of [-0.03, 0.1]) c.ball(0.47, y, 0.14, 0.04, 0.04, 0.05, 0, { tone: PALE, blend: 0 }).tint(0.475, y, 0.022, 0.022, [30, 30, 40]);
    });
    for (const x of [-0.4, -0.14, 0.13, 0.4]) for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; p.stroke([[x + Math.cos(a) * 0.05, -0.25 + Math.sin(a) * 0.055], [x + Math.cos(a) * 0.12, -0.25 + Math.sin(a) * 0.13]], 0.006, CHALK, 0.55); }
    return p.legend('ПЕРВЫЙ АВТОМАТИЧЕСКИЙ САМОХОДНЫЙ АППАРАТ «ЛУНОХОД-1»', 158, { out: false, high: 0.07 });
  },
  // Korolyov: a broad man in thought, a rocket going up behind him.
  p => {
    p.board(BROWN, [{ at: [0.56, -0.1], r: 0.85, tone: [176, 130, 88], thick: 0.55 }]).stars(70);
    for (let i = 0; i < 90; i++) { const a = p.dice(-1, 1); p.stroke([[0.58 + a * 0.07, 0.02], [0.58 + a * 0.15, -0.28], [0.58 + a * 0.36 + p.dice(-0.05, 0.05), -0.6 - p.dice(0, 0.1)]], p.dice(0.008, 0.026), i % 3 ? [240, 206, 156] : CHALK, 0.3); }
    return p.figure(c => {
      rocket(c, 0.58, 0.36, 0.72, 0, PALE);
      c.limb([[-0.98, -0.95, -0.4, 0.4], [-0.62, -0.5, -0.3, 0.32], [-0.16, -0.46, -0.2, 0.32], [0.3, -0.56, -0.3, 0.32], [0.6, -1, -0.4, 0.4]], { tone: DEEP, folds: 3 });
      c.limb([[-0.3, -0.36, 0.06, 0.05], [-0.14, -0.62, 0.12, 0.05]], { tone: PALE }).limb([[0.04, -0.36, 0.06, 0.05], [-0.14, -0.62, 0.12, 0.05]], { tone: PALE });
      c.head(-0.16, 0.16, 0, 0.42, { way: 0.3, wide: 1.08, age: 0.6, stern: 0.9, smile: 0 });
      hair(c, -0.16, 0.16, 0, 0.42, { way: 0.3, high: 0.94 });
      c.limb([[-0.74, -0.86, 0.1, 0.2], [-0.5, -0.62, 0.2, 0.15], [-0.36, -0.46, 0.3, 0.1]], { tone: DEEP, folds: 4 }).hand(-0.36, -0.44, 0.34, 0.19, 1.0, 1, 0.8);
    }).legend('С.П. КОРОЛЁВ', 236, { out: false });
  },
  // Out into open space: a figure on its line among the stars.
  p => {
    p.board(BROWN, [{ at: [0, 0.3], r: 0.95, tone: DEEP, thick: 0.75 }, { at: [-0.9, -0.7], r: 0.9, tone: BLUE, thick: 0.6 }]).swirl(0, 0.2, 0.95, BLUE, 56).stars(170);
    p.stroke([[0.28, -0.1], [0.6, -0.02], [0.78, -0.24], [0.56, -0.44], [0.74, -0.64]], 0.018, OCHRE, 0.95);
    return p.figure(c => {
      c.limb([[0.05, -0.2, -0.1, 0.19], [0.3, -0.46, -0.05, 0.17], [0.46, -0.78, -0.1, 0.13]], { folds: 9, tone: PALE }).limb([[-0.08, -0.22, -0.05, 0.19], [-0.14, -0.52, 0.02, 0.17], [-0.34, -0.8, -0.05, 0.13]], { folds: 9, tone: PALE });
      c.ball(0, 0.02, 0, 0.3, 0.33, 0.26, -0.3, { tone: PALE }).ball(0.03, 0.02, 0.18, 0.15, 0.11, 0.12, -0.2, { tone: DEEP, blend: 0.01 });
      c.limb([[0.2, 0.16, 0.04, 0.16], [0.44, 0.18, 0.12, 0.14], [0.58, 0.36, 0.2, 0.1]], { folds: 7, tone: PALE }).hand(0.59, 0.37, 0.22, 0.19, 1.15, 1, 0.15, { tone: PALE });
      c.limb([[-0.22, 0.12, 0.04, 0.16], [-0.46, 0.02, 0.14, 0.14], [-0.66, 0.1, 0.22, 0.1]], { folds: 7, tone: PALE }).hand(-0.67, 0.1, 0.24, 0.19, 2.7, -1, 0.3, { tone: PALE });
      c.ball(-0.1, 0.48, 0.08, 0.27, 0.28, 0.25, 0, { tone: PALE, blend: 0.02 }).ball(-0.13, 0.49, 0.26, 0.2, 0.205, 0.14, 0, { tone: [64, 78, 104], blend: 0, thick: 0.8 });
      c.cut(Array.from({ length: 17 }, (_, i): [number, number] => [-0.13 + Math.cos(i * 0.3927) * 0.21, 0.49 + Math.sin(i * 0.3927) * 0.215]), 0.016, -0.03);
    }).arc(-0.13, 0.49, 0.15, 0.155, 105, 165, 0.03, CHALK, 0.7).arc(-0.13, 0.49, 0.13, 0.135, 300, 340, 0.016, BLUE, 0.7).legend('ВЫХОД А.А. ЛЕОНОВА В ОТКРЫТЫЙ КОСМОС', 180, { out: false, high: 0.075 });
  },
  // Gagarin: the smile that everybody knows, in a helmet.
  p => {
    p.board(BROWN, [{ at: [0, 0.35], r: 0.9, tone: BLUE, thick: 0.5 }]).swirl(0, 0.3, 0.92, BLUE, 54).stars(80);
    return flier(p, 0, 0.28, 0.35, { way: 0.1, smile: 1, age: 0.1 }).legend('Ю.А. ГАГАРИН – ПЕРВЫЙ В МИРЕ КОСМОНАВТ', 180, { out: false, high: 0.075 });
  },
  // Icarus: wings that come apart before the sun.
  p => {
    p.board([104, 70, 42], [{ at: [0.46, 0.56], r: 0.85, tone: [244, 200, 120], thick: 1 }]);
    for (let i = 0; i < 60; i++) { const a = (i / 60) * 6.283, q = p.dice(0.28, 0.6); p.stroke([[0.46 + Math.cos(a) * 0.17, 0.56 + Math.sin(a) * 0.17], [0.46 + Math.cos(a + 0.16) * q * 0.7, 0.56 + Math.sin(a + 0.16) * q * 0.7], [0.46 + Math.cos(a) * q, 0.56 + Math.sin(a) * q]], 0.018, [248, 216, 148], 0.45); }
    return p.figure(c => {
      const gold: Tone = [236, 200, 140], flesh: Tone = [240, 206, 158];
      c.ball(0.46, 0.56, -0.6, 0.16, 0.16, 0.1, 0, { tone: [252, 226, 160] });
      for (const s of [-1, 1]) c.strands(26, t => [-0.14 + s * (0.12 + t * 0.42), 0.16 + Math.sin(t * 2.4) * 0.34], t => [-0.14 + s * (0.24 + t * 0.5), 0.02 + Math.sin(t * 2.4) * 0.26], (t, r) => [-0.14 + s * (0.3 + t * 0.56), -0.26 - t * 0.12 - r * 0.2], -0.1, 0.034, { tone: gold }).limb([[-0.14 + s * 0.12, 0.14, 0, 0.05], [-0.14 + s * 0.34, 0.42, 0, 0.05], [-0.14 + s * 0.62, 0.44, 0, 0.03]], { tone: gold });
      c.limb([[-0.06, -0.3, 0.02, 0.13], [0.1, -0.52, 0.06, 0.1], [0.0, -0.8, 0, 0.06]], { tone: flesh }).limb([[-0.2, -0.3, 0.02, 0.13], [-0.34, -0.54, 0.04, 0.1], [-0.56, -0.68, 0, 0.06]], { tone: flesh });
      c.limb([[-0.13, -0.3, 0.02, 0.16], [-0.12, -0.08, 0.05, 0.14], [-0.14, 0.12, 0.05, 0.19]], { tone: flesh }).ball(-0.22, 0.12, 0.13, 0.1, 0.08, 0.08, 0, { tone: flesh, blend: 0.05 }).ball(-0.05, 0.13, 0.13, 0.1, 0.08, 0.08, 0, { tone: flesh, blend: 0.05 });
      c.limb([[-0.3, 0.18, 0.05, 0.08], [-0.5, 0.26, 0.1, 0.06], [-0.64, 0.42, 0.1, 0.045]], { tone: flesh }).limb([[0.02, 0.2, 0.05, 0.08], [0.22, 0.24, 0.12, 0.06], [0.28, 0.44, 0.14, 0.045]], { tone: flesh }).hand(-0.65, 0.43, 0.1, 0.09, 1.9, 1, 0.2, { tone: flesh }).hand(0.29, 0.45, 0.14, 0.09, 1.3, -1, 0.1, { tone: flesh });
      c.limb([[-0.14, 0.26, 0.05, 0.06], [-0.12, 0.34, 0.06, 0.06]], { tone: flesh }).head(-0.1, 0.44, 0.06, 0.16, { way: 0.5, lean: -0.15, age: 0, tone: flesh });
      c.strands(40, t => [-0.1 + (t - 0.5) * 0.16, 0.58 - (t - 0.5) ** 2 * 0.2], t => [-0.24 - t * 0.06, 0.62 - t * 0.14], (t, r) => [-0.34 - r * 0.1, 0.56 - t * 0.3], 0.14, 0.016, { tone: [196, 142, 84] });
      c.limb([[-0.3, -0.24, 0.12, 0.09], [-0.12, -0.34, 0.16, 0.11], [0.06, -0.24, 0.12, 0.08], [0.3, -0.36, 0.05, 0.05]], { tone: [214, 172, 120], folds: 8 });
    }, { shade: [62, 38, 22] }).swirl(0, -0.3, 0.85, [232, 192, 124], 30, 0.25).legend('ИКАР', 24, { r: 0.84, high: 0.13 });
  },
];

/** All of them on one sheet, four in a row. */
export function medals(size = 512) {
  const { canvas, c } = paper(size * 4, size * 3);
  WORKS.forEach((work, i) => c.drawImage(work(new Painting(size, i + 1)).canvas, (i % 4) * size, Math.floor(i / 4) * size));
  return canvas;
}

/** Leaves and scrolls that grow to both sides of a pane, eight different panes, as heights. */
function foliage(c: Pen, wide: number, high: number) {
  const [w, h] = [wide / 4, high / 2];
  let seed = 5;
  const dice = (a: number, b: number) => a + (b - a) * ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let n = 0; n < 8; n++) {
    c.save();
    c.beginPath();
    c.rect((n % 4) * w, Math.floor(n / 4) * h, w, h);
    c.clip();
    c.translate(((n % 4) + 0.5) * w, Math.floor(n / 4) * h);
    // Ripples of the melt under the drawing.
    for (let i = 0; i < 26; i++) { const [x, y] = [dice(-0.5, 0.5) * w, dice(0, 1) * h]; ribbon(c, [[x, y, 10], [x + dice(-14, 14), y + dice(20, 70), 7], [x + dice(-20, 20), y + dice(70, 130), 2]], dice(0.18, 0.4)); }
    // Leaves curl out of a stem that wanders up the pane, large ones first, small ones wherever there is room.
    for (const [many, big] of [[9, 1], [22, 0.55], [30, 0.3]]) for (let i = 0; i < many; i++) {
      const t = (i + dice(0, 1)) / many, y = h * (1.02 - t * 1.05), x = Math.sin(t * 7 + n * 2) * w * 0.1 + dice(-0.34, 0.34) * w * (big < 1 ? 1.25 : 0.5), hand = dice(0, 1) > 0.5 ? 1 : -1, size = w * dice(0.24, 0.42) * big;
      ribbon(c, scroll(x, y, -Math.PI / 2 + hand * dice(-0.9, 0.5), size, hand, dice(0.1, 0.17), dice(0.5, 1.5)), dice(0.45, 1));
      if (big === 1) ribbon(c, [[x, y, 3], [x - hand * w * 0.1, y - h * 0.05, 8], [x - hand * w * dice(0.16, 0.3), y - h * dice(0.1, 0.16), 2]], dice(0.5, 0.9));
    }
    c.restore();
  }
}
/** The cast glass of the columns. */
export const leaves = () => relief(foliage, [1024, 1024], { depth: 0.012, span: 0.832, soft: 2 });


// Those who flew until 1984, in the order of their first flights, as they stand in bronze on the dark wall of the upper hall.
const FLEW = 'ГАГАРИН ТИТОВ НИКОЛАЕВ ПОПОВИЧ БЫКОВСКИЙ ТЕРЕШКОВА КОМАРОВ ФЕОКТИСТОВ ЕГОРОВ БЕЛЯЕВ ЛЕОНОВ БЕРЕГОВОЙ ШАТАЛОВ ВОЛЫНОВ ЕЛИСЕЕВ ХРУНОВ ШОНИН КУБАСОВ ФИЛИПЧЕНКО ВОЛКОВ ГОРБАТКО СЕВАСТЬЯНОВ РУКАВИШНИКОВ ДОБРОВОЛЬСКИЙ ПАЦАЕВ ЛАЗАРЕВ МАКАРОВ КЛИМУК ЛЕБЕДЕВ АРТЮХИН САРАФАНОВ ДЁМИН ГУБАРЕВ ГРЕЧКО ЖОЛОБОВ ВОЛЫНОВ ЗУДОВ РОЖДЕСТВЕНСКИЙ ГЛАЗКОВ КОВАЛЁНОК РЮМИН РОМАНЕНКО ДЖАНИБЕКОВ ИВАНЧЕНКОВ ЛЯХОВ ПОПОВ МАЛЫШЕВ АКСЁНОВ СТРЕКАЛОВ КИЗИМ САВИНЫХ БЕРЕЗОВОЙ СЕРЕБРОВ САВИЦКАЯ АЛЕКСАНДРОВ СОЛОВЬЁВ АТЬКОВ ВОЛК 1984'.split(' ').filter((name, i, all) => all.indexOf(name) === i);
/** Their names as raised letters. */
export const honour = () => relief((c, wide, high) => {
  c.fillStyle = '#fff';
  c.textBaseline = 'middle';
  const size = high / 15;
  c.font = `600 ${size}px Optima, "Gill Sans", "Trebuchet MS", sans-serif`;
  const dot = size * 0.9, lines: string[][] = [[]];
  for (const name of FLEW) {
    const line = lines.at(-1)!, long = [...line, name].reduce((sum, n) => sum + c.measureText(n).width + dot, -dot);
    if (long > wide * 0.95 && line.length) lines.push([name]); else line.push(name);
  }
  lines.forEach((line, i) => {
    const words = line.reduce((sum, n) => sum + c.measureText(n).width, 0), gap = line.length > 1 ? Math.min(size * 2.4, (wide * 0.95 - words) / (line.length - 1)) : 0;
    let x = wide * 0.025;
    line.forEach((name, k) => {
      const y = ((i + 1) * high) / (lines.length + 1);
      c.fillText(name, x, y);
      x += c.measureText(name).width;
      if (k < line.length - 1) { c.beginPath(); c.arc(x + gap / 2, y, size * 0.16, 0, 7); c.fill(); }
      x += gap;
    });
  });
}, [1536, 768], { depth: 0.02, span: 5.6 });
