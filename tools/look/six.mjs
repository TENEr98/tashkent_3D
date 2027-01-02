// node tools/look/six.mjs <out.jpg> gentra gentra-ltz [--paint '#8e1424'] [--holes]
// Models from frontend/public/models (or paths to .glb) from six sides, a row each, with size and triangles. Says how much of the inside is seen
// through holes and turned triangles: a good body shows less than 0.3 %. --holes paints those places pink.
import { existsSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { MAIN, ROOT } from '../studio.mjs';
import { open, serve, sleep } from './browser.mjs';

const { values, positionals: [out, ...names] } = parseArgs({ allowPositionals: true, options: { paint: { type: 'string' }, holes: { type: 'boolean' } } });
if (!names.length) throw new Error('node tools/look/six.mjs <картинка.jpg> <модель> [модель]');
const files = names.map(name => (existsSync(name) ? resolve(name) : join(ROOT, 'frontend/public/models', `${name}.glb`)));
const site = await serve(join(ROOT, 'tools/look/page'), join(MAIN, 'node_modules/three'), ...new Set(files.map(dirname)));
await open(site.url, async page => {
  while (!(await page.run('!!window.ready'))) await sleep(100);
  const { picture, report } = await page.run(`six(${JSON.stringify(files.map(f => `/${basename(f)}`))}, ${JSON.stringify({ paint: values.paint, holes: values.holes })})`);
  writeFileSync(out, Buffer.from(picture.split(',')[1], 'base64'));
  report.forEach((r, i) => console.log(`${r.file}: ${r.size.join(' × ')} м (вместе с зеркалами и антенной), ${r.triangles} треугольников, ${Math.round(statSync(files[i]).size / 1024)} КБ, видно изнанку: ${r.inside.join(', ')} %`));
}, { size: [1800, 900] });
site.close();
process.exit(0);
