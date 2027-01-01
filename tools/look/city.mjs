// What the tools share about the opened city.
import { readFileSync, writeFileSync } from 'node:fs';
import { extname } from 'node:path';
import { sleep } from './browser.mjs';

/** Opens a trial build at a view "x,z,camera x,camera y,camera z" and waits until the city stands. */
export async function enter(page, url, view, { date = '2026-06-15', hour = 13 } = {}) {
  await page.run(`localStorage.setItem('tip', '1')`);
  await page.go(`${url}?look#${view}`);
  await settle(page, 40);
  await moment(page, date, hour);
}
/** Until the quarters around are loaded. */
export async function settle(page, seconds = 15) {
  await sleep(600);
  for (let i = 0; i < seconds * 4; i++) {
    if (await page.run(`!!window.__s && !__s.loading && !document.querySelector('.status')?.textContent`)) break;
    await sleep(250);
  }
  await sleep(700);
}
/** A value as it may stand in code that is sent to the page: no sign in it can end the text it is in. */
export const said = value => JSON.stringify(value).replace(/[<>/\u2028\u2029]/g, sign => `\\u${sign.charCodeAt(0).toString(16).padStart(4, '0')}`);
/** Turns the clock and the calendar of the city. */
export async function moment(page, date, hour) {
  await page.run(`(async () => {
    document.querySelector('.moment.brief')?.click();
    await new Promise(done => setTimeout(done, 80));
    const set = (input, value) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value); input.dispatchEvent(new Event('input', { bubbles: true })); };
    set(document.querySelector('.moment input[type=date]'), ${said(String(date))});
    await new Promise(done => setTimeout(done, 80));
    set(document.querySelector('.moment input[type=range]'), ${Number(hour)});
  })()`);
}
export const fly = (page, view) => page.run(`(() => { __s.restore(${said(String(view))}); __s.controls.update(); })()`);
/** Stands on the pavement of the street nearest to this place and looks along it. */
export const stand = (page, x, z) => page.run(`(() => {
  const s = __s; let best = null, near = Infinity;
  for (const road of s.actors.roads.paths) {
    if (road.y || road.width < 9 || road.length < 60) continue;
    for (let i = 2; i < road.p.length; i += 2) {
      const [x0, z0, x1, z1] = road.p.slice(i - 2, i + 2), length = Math.hypot(x1 - x0, z1 - z0);
      if (length < 40) continue;
      const [mx, mz] = [(x0 + x1) / 2, (z0 + z1) / 2], away = Math.hypot(mx - (${x}), mz - (${z}));
      if (away < near) { near = away; best = [mx, mz, (x1 - x0) / length, (z1 - z0) / length, road.width / 2 + 2.5]; }
    }
  }
  const [mx, mz, fx, fz, out] = best;
  s.controls.target.set(mx + fx * 25, 1.5, mz + fz * 25);
  s.camera.position.set(mx - fx * 8 - fz * out, 3.2, mz - fz * 8 + fx * out);
  s.controls.update(); s.redraw();
})()`);

/** One picture out of many, so that they can be judged together. `labels` are written on them. */
export async function sheet(page, files, out, { columns = 2, width = 900, labels = [] } = {}) {
  const sources = files.map(file => `data:image/${extname(file) === '.png' ? 'png' : 'jpeg'};base64,${readFileSync(file).toString('base64')}`);
  const picture = await page.run(`(async () => {
    const images = await Promise.all(${JSON.stringify(sources)}.map(src => new Promise(done => { const i = new Image(); i.onload = () => done(i); i.onerror = () => done(null); i.src = src; })));
    const labels = ${JSON.stringify(labels)}, [columns, w] = [${columns}, ${width}], h = Math.max(...images.map(i => (i ? (w * i.height) / i.width : 0)));
    const canvas = document.createElement('canvas'); canvas.width = columns * (w + 6) - 6; canvas.height = Math.ceil(images.length / columns) * (h + 6) - 6;
    const c = canvas.getContext('2d'); c.fillStyle = '#111'; c.fillRect(0, 0, canvas.width, canvas.height); c.font = '600 22px system-ui';
    images.forEach((image, i) => { if (!image) return; const [x, y] = [(i % columns) * (w + 6), Math.floor(i / columns) * (h + 6)]; c.drawImage(image, x, y, w, (w * image.height) / image.width);
      if (labels[i]) { c.fillStyle = '#000b'; c.fillRect(x, y, c.measureText(labels[i]).width + 20, 34); c.fillStyle = '#fff'; c.fillText(labels[i], x + 10, y + 25); } });
    return canvas.toDataURL('image/jpeg', 0.84);
  })()`);
  writeFileSync(out, Buffer.from(picture.split(',')[1], 'base64'));
  return out;
}
