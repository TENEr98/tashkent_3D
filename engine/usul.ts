// What is heard from the windows of a car: a doira in six, a bass and a plucked string. No recording and nobody's tune: the beat is after ufar, to which
// one dances at weddings, the melody is our own, in hijaz.

/** Seconds from one eighth to the next, six of them in a bar. */
const EIGHTH = 0.205;
/** Half tones above A for every eighth of a bar, a dot where the last one rings on; and the bass under each bar. */
const TUNE: [melody: string, bass: number][] = [
  ['7 . 8 7 . 5', 0], ['4 . 5 7 . .', 0], ['8 . 7 5 . 4', 5], ['5 . 4 1 . .', 5],
  ['7 . 8 10 . 8', 0], ['7 . 5 4 . .', 0], ['5 4 1 4 . 1', 1], ['0 . . 0 . .', 0],
];
export const SECONDS = TUNE.length * 6 * EIGHTH;

/** One round of it, `rate` numbers a second: what still rings at the end goes on at the beginning. */
export function usul(rate: number): Float32Array<ArrayBuffer> {
  const out = new Float32Array(Math.round(SECONDS * rate)), turn = 2 * Math.PI;
  const add = (eighth: number, long: number, sound: (t: number) => number) => {
    const from = Math.round(eighth * EIGHTH * rate);
    for (let i = 0; i < long * rate; i++) out[(from + i) % out.length] += sound(i / rate);
  };
  let grain = 1;
  const noise = () => ((grain = (grain * 48271) % 2147483647) / 2147483647) * 2 - 1;
  /** The palm in the middle of the skin, and the fingers at its edge. */
  const bum = (at: number, loud: number) => add(at, 0.35, t => loud * Math.sin(turn * (54 * t + 2.2 * (1 - Math.exp(-t * 24)))) * Math.exp(-t * 10));
  const bak = (at: number, loud: number) => add(at, 0.09, t => loud * (noise() * 0.6 + Math.sin(turn * 410 * t) * 0.5) * Math.exp(-t * 55));
  TUNE.forEach(([melody, bass], bar) => {
    const at = bar * 6, low = 55 * 2 ** (bass / 12);
    bum(at, 1);
    bak(at + 2, 0.5);
    bum(at + 3, 0.7);
    bak(at + 4, 0.55);
    bak(at + (bar % 2 ? 1 : 5), 0.25);
    for (const k of [0, 3]) add(at + k, 0.6, t => 0.42 * (Math.sin(turn * low * t) + 0.35 * Math.sin(turn * low * 2 * t)) * Math.min(1, t * 90) * Math.exp(-t * 4));
    melody.split(' ').forEach((note, k) => {
      if (note === '.') return;
      const pitch = 220 * 2 ** (Number(note) / 12);
      add(at + k, 0.8, t => { let sum = 0; for (let n = 1; n < 6; n++) sum += (Math.sin(turn * pitch * n * t) / n) * Math.exp(-t * (3.5 + n * 2)); return 0.3 * sum * Math.min(1, t * 400); });
    });
  });
  const peak = out.reduce((most, v) => Math.max(most, Math.abs(v)), 0);
  return out.map(v => (v / peak) * 0.9);
}
