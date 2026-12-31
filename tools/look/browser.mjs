// A browser for one piece of work: it waits for its turn, takes pictures and always goes away. What it is made of lies in the studio.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { launch, serve, sleep } from '../../studio/browser.mjs';
import { release, turn } from '../queue.mjs';

export { serve, sleep };

/** Opens `url` and hands a page to `work`. `phone` is 390 px wide with touch. Nothing may take longer than `minutes`. */
export async function open(url, work, { size = [1400, 900], phone = false, minutes = 5 } = {}) {
  await turn();
  const late = setTimeout(() => { console.error(`дольше ${minutes} минут, закрываю браузер`); process.exit(3); }, minutes * 60_000);
  const [width, height] = phone ? [390, 844] : size;
  let page;
  try {
    page = await launch({ size: [width, height] });
    const { send, run } = page;
    if (phone) {
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: true });
      await send('Emulation.setTouchEmulationEnabled', { enabled: true });
    }
    const shot = async file => {
      mkdirSync(dirname(file), { recursive: true });
      const jpeg = /\.jpe?g$/.test(file);
      writeFileSync(file, Buffer.from((await send('Page.captureScreenshot', jpeg ? { format: 'jpeg', quality: 80 } : {})).data, 'base64'));
      return file;
    };
    const go = async address => { await send('Page.navigate', { url: address }); await sleep(400); };
    await go(url);
    await work({ send, run, shot, go });
  } finally {
    clearTimeout(late);
    page?.close();
    release();
  }
}
