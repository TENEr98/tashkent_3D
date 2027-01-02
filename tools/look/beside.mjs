// node tools/look/beside.mjs <out.jpg> <model.glb> <measured.json> photo.jpg=#f4f4f2 other.jpg:crop=x,y,w,h
// The model beside each photograph, drawn from the very place it was taken: this is how a car, a cabin or a station is accepted.
// measured.json comes from tools/measure.py; a photograph is found there by its name without the ending. =#colour paints the body.
// Photographs of others stay in .studio and never get into git or into a task.
import { existsSync, readFileSync } from 'node:fs';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { MAIN, ROOT, studio } from '../studio.mjs';
import { open, serve, sleep } from './browser.mjs';
import { sheet } from './city.mjs';
import { writeFileSync } from 'node:fs';

const { values, positionals: [out, glb, measured, ...photos] } = parseArgs({ allowPositionals: true, options: { shift: { type: 'string', default: '0,0,0' } } });
if (!photos.length) throw new Error('node tools/look/beside.mjs <картинка.jpg> <модель.glb> <measured.json> фото.jpg[:crop=x,y,w,h][=#цвет] [--shift x,y,z]');
const model = existsSync(glb) ? resolve(glb) : join(ROOT, 'frontend/public/models', `${glb}.glb`);
const { cams } = JSON.parse(readFileSync(measured, 'utf8'));
const shift = values.shift.split(',').map(Number);
const jobs = photos.map(text => {
  const [, file, , crop, , paint] = text.match(/^(.*?)(:crop=([\d.,]+))?(=(#\w+))?$/);
  const name = basename(file, extname(file));
  if (!cams[name]) throw new Error(`Нет камеры для ${name}: есть ${Object.keys(cams).join(', ')}`);
  return { file: resolve(file), camera: cams[name].map((v, i) => v + (i < 3 ? shift[i] : 0)), crop: crop?.split(',').map(Number), paint };
});
const site = await serve(join(ROOT, 'tools/look/page'), join(MAIN, 'node_modules/three'), dirname(model), ...new Set(jobs.map(job => dirname(job.file))));
await open(site.url, async page => {
  while (!(await page.run('!!window.ready'))) await sleep(100);
  const parts = [];
  for (const [i, { file, camera, crop, paint }] of jobs.entries()) {
    const picture = await page.run(`beside('/${basename(model)}', '/${encodeURIComponent(basename(file))}', ${JSON.stringify(camera)}, ${JSON.stringify({ crop, paint })})`);
    parts.push(studio('beside', `${i}.jpg`));
    writeFileSync(parts.at(-1), Buffer.from(picture.split(',')[1], 'base64'));
  }
  console.log(await sheet(page, parts, out, { columns: 1, width: 1806 }));
}, { size: [1700, 1000] });
site.close();
process.exit(0);
