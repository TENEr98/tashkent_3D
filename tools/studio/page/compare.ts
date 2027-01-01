// What a change of the code or of the map has done to a picture.

const SQUARE = 8;
/** Two pictures of the same size, four numbers a point. Gives the squares of eight points in which they differ, row by row: 1 where something has changed. A few points a little off are the noise of a packed picture. */
export function changes(was: Uint8ClampedArray, now: Uint8ClampedArray, width: number) {
  const across = Math.ceil(width / SQUARE);
  const count = new Uint8Array(across * Math.ceil(now.length / 4 / width / SQUARE));
  for (let i = 0; i < now.length; i += 4) {
    if (Math.max(Math.abs(was[i] - now[i]), Math.abs(was[i + 1] - now[i + 1]), Math.abs(was[i + 2] - now[i + 2])) < 24) continue;
    const point = i / 4;
    count[Math.floor(point / width / SQUARE) * across + Math.floor((point % width) / SQUARE)]++;
  }
  return count.map(n => (n > 3 ? 1 : 0));
}

const load = async (address: string) => createImageBitmap(await (await fetch(address)).blob());
const drawn = (picture: ImageBitmap | HTMLCanvasElement) => {
  const pen = Object.assign(document.createElement('canvas'), { width: picture.width, height: picture.height }).getContext('2d')!;
  pen.drawImage(picture, 0, 0);
  return pen;
};
export const label = (pen: CanvasRenderingContext2D, text: string, x: number, y: number) => {
  pen.font = '600 22px system-ui, sans-serif';
  pen.fillStyle = '#101418cc';
  pen.fillRect(x, y, pen.measureText(text).width + 20, 34);
  pen.fillStyle = '#fff';
  pen.fillText(text, x + 10, y + 25);
};

/** Puts "it was", "it is" and the map of what differs side by side; `share` of the picture has changed. */
export async function compare(before: string, after: string) {
  const [was, now] = [await load(before), await load(after)];
  const { width, height } = now;
  if (was.width !== width || was.height !== height) throw new Error(`Снимки разного размера: ${was.width}x${was.height} и ${width}x${height}`);
  const map = drawn(now);
  const found = changes(drawn(was).getImageData(0, 0, width, height).data, map.getImageData(0, 0, width, height).data, width);
  // The city in pale grey, and over it only what is new.
  Object.assign(map, { globalCompositeOperation: 'saturation', fillStyle: '#808080' });
  map.fillRect(0, 0, width, height);
  Object.assign(map, { globalCompositeOperation: 'source-over', fillStyle: '#ffffff99' });
  map.fillRect(0, 0, width, height);
  map.fillStyle = '#ff3d00';
  const across = Math.ceil(width / SQUARE);
  found.forEach((is, i) => is && map.fillRect((i % across) * SQUARE, Math.floor(i / across) * SQUARE, SQUARE, SQUARE));
  // What it was and what it is are small, the map is as large as the picture itself. Upright ones stand in a row.
  const flat = width > height;
  const [w, h] = [Math.round(width / 2), Math.round(height / 2)];
  const sheet = Object.assign(document.createElement('canvas'), { width: flat ? width : w * 2 + width, height: flat ? h + height : height });
  const pen = sheet.getContext('2d')!;
  for (const [picture, text, x, y, size] of [[was, 'было', 0, 0, w], [now, 'стало', w, 0, w], [map.canvas, 'отличия', flat ? 0 : w * 2, flat ? h : 0, width]] as const) {
    pen.drawImage(picture, x, y, size, (size * height) / width);
    label(pen, text, x, y);
  }
  return { sheet: sheet.toDataURL('image/jpeg', 0.85), share: found.reduce((sum, is) => sum + is, 0) / found.length };
}
