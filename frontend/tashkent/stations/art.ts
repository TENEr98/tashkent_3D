import * as THREE from 'three';
import type { Slopes } from '../../../engine/metro/relief.ts';
import type { Picture } from '../../../engine/metro/skin.ts';

let painter: Worker | null = null;
const asked = new Map<number, { done(texture: THREE.Texture): void; failed(error: Error): void }>();
/** A page of a book of pictures, see atelier.ts: painted when it is first looked at. `before`: the colour that stands there until then. */
export const art = (book: string, page: string, before?: string): Picture => Object.assign(() => new Promise<THREE.Texture>((done, failed) => {
  if (!painter) {
    painter = new Worker(new URL('./atelier.ts', import.meta.url), { type: 'module' });
    painter.onmessage = ({ data: { id, image, slopes, error } }: MessageEvent<{ id: number; image?: ImageBitmap; slopes?: Slopes; error?: string }>) => {
      const who = asked.get(id)!, rest = { magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 8, needsUpdate: true };
      asked.delete(id);
      if (image) who.done(Object.assign(new THREE.Texture(image), rest, { colorSpace: THREE.SRGBColorSpace }));
      else if (slopes) who.done(Object.assign(new THREE.DataTexture(slopes.data, slopes.width, slopes.height), rest, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }));
      else who.failed(new Error(error));
    };
    painter.onerror = e => { for (const who of asked.values()) who.failed(new Error(e.message)); asked.clear(); };
  }
  const id = count++;
  asked.set(id, { done, failed });
  painter.postMessage({ id, book, page });
}), { before, page });
let count = 0;
/** One picture for several looks, as when the same tiles hang in two halls: it is painted once. */
export const shared = (picture: Picture): Picture => {
  let made: ReturnType<Picture> | undefined;
  return Object.assign(() => (made ??= picture()), { before: picture.before, page: picture.page });
};
