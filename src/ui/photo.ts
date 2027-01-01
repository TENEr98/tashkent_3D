/** The pure parts of the photo mode: colours, sizes, words. */

/** Rows of red, green and blue: so much of each of the three, and so much added, 0-255. */
export type Colours = number[];
const grey = [0.299, 0.587, 0.114];
export const STYLES: [id: string, name: string, colours: Colours | null][] = [
  ['plain', 'Обычный', null],
  ['warm', 'Тёплый', [1.08, 0.04, 0, 6, 0, 1.01, 0, 2, 0, 0, 0.86, 0]],
  ['bw', 'Чёрно-белый', [...grey, 0, ...grey, 0, ...grey, 0]],
  // Faded blacks, soft colours, a yellowish light.
  ['film', 'Плёнка', [0.82, 0.08, 0.02, 20, 0.04, 0.82, 0.04, 18, 0.03, 0.08, 0.72, 24]],
];

/** Safari has no ctx.filter: the dots are counted one by one. */
export function recolour(data: Uint8ClampedArray, m: Colours) {
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    data[i] = m[0] * r + m[1] * g + m[2] * b + m[3];
    data[i + 1] = m[4] * r + m[5] * g + m[6] * b + m[7];
    data[i + 2] = m[8] * r + m[9] * g + m[10] * b + m[11];
  }
}

/** The same for the living picture under an SVG filter, which counts from 0 to 1 and keeps transparency in a fifth column. */
export const svgColours = (m: Colours) => [0, 4, 8].flatMap(i => [m[i], m[i + 1], m[i + 2], 0, m[i + 3] / 255]).concat(0, 0, 0, 1, 0).join(' ');

/** What is there over black and over white tells how transparent it is; writes into `black`, premultiplication undone. */
export function transparency(black: Uint8ClampedArray, white: Uint8ClampedArray) {
  for (let i = 0; i < black.length; i += 4) {
    const alpha = 255 - (white[i + 1] - black[i + 1]);
    for (let k = 0; k < 3; k++) black[i + k] = alpha > 0 ? (black[i + k] * 255) / alpha : 0;
    black[i + 3] = alpha;
  }
}

/** Dots of the photograph for a window of this shape: at least 2560×1440 on a computer, 2560 along the long side of a phone. */
export function photoSize(width: number, height: number, phone: boolean): [number, number] {
  const aspect = width / height;
  const size = phone ? (aspect > 1 ? [2560, 2560 / aspect] : [2560 * aspect, 2560]) : [Math.max(2560, 1440 * aspect), Math.max(1440, 2560 / aspect)];
  // More than this many video cards will not draw.
  return size.map(v => Math.min(4096, Math.round(v))) as [number, number];
}

export const CREDIT = 'Живой Ташкент · © OpenStreetMap contributors · Open-Meteo';
export const words = (typed: string) => typed.replace(/\s+/g, ' ').trim().slice(0, 60);

/** Focal length of a lens, mm, for a film 24 mm high, and what it sees from top to bottom, degrees. */
export const fovOf = (mm: number) => (2 * Math.atan(12 / mm) * 180) / Math.PI;
export const mmOf = (fov: number) => Math.round(12 / Math.tan((fov * Math.PI) / 360));
