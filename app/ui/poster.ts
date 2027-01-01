// The district poster: the sizes of the sheets and a PDF written by hand around one JPEG picture.

export type Format = 'A4' | 'A3';
/** Sheet in points (1/72 inch), and the picture in pixels: 300 dots an inch, so A3 is well above 2340×3310. */
export const SHEETS: Record<Format, { points: [number, number]; pixels: [number, number] }> = {
  A4: { points: [595, 842], pixels: [2480, 3508] },
  A3: { points: [842, 1191], pixels: [3508, 4961] },
};

const INK: Record<string, string> = { plain: '#0d2b33', warm: '#3b2414', bw: '#111111', film: '#2b2a24' };

/** Sizes in pixels of the sheet: the photograph on top, the words on paper below it. Style only changes the colour of the words. */
export function layout(format: Format, style: string) {
  const [width, height] = SHEETS[format].pixels;
  const margin = Math.round(width * 0.06);
  const photo = Math.round(height * 0.7);
  return {
    width, height, photo, margin,
    ink: INK[style] ?? INK.plain,
    paper: '#fbf7ef',
    district: Math.round(width * 0.09),
    second: Math.round(width * 0.05),
    small: Math.round(width * 0.025),
  };
}

const ascii = (text: string) => new TextEncoder().encode(text);

/** Width and height in pixels from the start-of-frame marker of a JPEG. */
export function jpegSize(jpeg: Uint8Array): [number, number] {
  for (let i = 2; i + 9 < jpeg.length;) {
    if (jpeg[i] !== 0xff) throw new Error('not a JPEG');
    const marker = jpeg[i + 1];
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return [(jpeg[i + 7] << 8) | jpeg[i + 8], (jpeg[i + 5] << 8) | jpeg[i + 6]];
    }
    i += 2 + ((jpeg[i + 2] << 8) | jpeg[i + 3]);
  }
  throw new Error('JPEG without a frame');
}

/**
 * A PDF of one page, `width`×`height` points, with the JPEG drawn over all of it. The picture is the only object that
 * carries data; the cross-reference table gives where each object starts, counted in bytes.
 */
export function pdfOf(jpeg: Uint8Array, width: number, height: number): Uint8Array<ArrayBuffer> {
  const [pixelWidth, pixelHeight] = jpegSize(jpeg);
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const put = (part: Uint8Array) => {
    parts.push(part);
    length += part.length;
  };
  const text = (s: string) => put(ascii(s));
  const object = (n: number, body: string) => {
    offsets[n] = length;
    text(`${n} 0 obj\n${body}\nendobj\n`);
  };
  text('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  object(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  object(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
  offsets[4] = length;
  text(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${pixelWidth} /Height ${pixelHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`);
  put(jpeg);
  text('\nendstream\nendobj\n');
  const drawing = `q ${width} 0 0 ${height} 0 0 cm /Im0 Do Q`;
  object(5, `<< /Length ${drawing.length} >>\nstream\n${drawing}\nendstream`);
  const start = length;
  const row = (offset: number, free = false) => `${String(offset).padStart(10, '0')} ${free ? '65535 f' : '00000 n'} \n`;
  text(`xref\n0 6\n${row(0, true)}`);
  for (let n = 1; n <= 5; n++) text(row(offsets[n]));
  text(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`);
  const out = new Uint8Array(length);
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

/** The sheet of the format in points, as the PDF needs it. */
export const pointsOf = (format: Format) => SHEETS[format].points;
