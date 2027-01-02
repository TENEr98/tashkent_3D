import type { Slopes } from '../../../engine/metro/relief.ts';

// Here the pictures of the stations are painted, in a thread of its own, while the visitor is already walking about. A book is a file
// <station>-art.ts, a page is a function in it: it gives a sheet with a picture, or slopes for a relief.
type Page = () => OffscreenCanvas | Slopes;
const books = import.meta.glob<Record<string, Page>>('./*-art.ts');

self.onmessage = async ({ data: { id, book, page } }: MessageEvent<{ id: number; book: string; page: string }>) => {
  try {
    const made = (await books[`./${book}-art.ts`]())[page]();
    if (made instanceof OffscreenCanvas) {
      // Textures have their first line at the bottom.
      const image = await createImageBitmap(made, { imageOrientation: 'flipY', premultiplyAlpha: 'none' });
      self.postMessage({ id, image }, { transfer: [image] });
    } else self.postMessage({ id, slopes: made }, { transfer: [made.data.buffer] });
  } catch (error) {
    self.postMessage({ id, error: String(error) });
  }
};
