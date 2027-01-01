// node tools/look/hall.mjs kosmonavtlar [--views views.json] [--only east] [--out name] [--no-mirrors] [--bright 1] [--cost] [--pictures]
// A metro hall that is built in code, seen from the places where photographs were taken. views.json lies with the photographs:
//   { "east": { "photo": "platform-east.jpg", "eye": [-58, 1.49, 0], "yaw": 0, "f": 2056, "at": [985, 911], "size": [2000, 1333] } }
// Yaw 0 looks along x and grows to the left. Our picture and the photograph lie one under the other; photographs stay in .studio.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { ROOT, studio } from '../studio.mjs';
import { open, serve, sleep } from './browser.mjs';
import { sheet } from './city.mjs';

const { values, positionals: [name] } = parseArgs({ allowPositionals: true, options: { views: { type: 'string' }, only: { type: 'string' }, out: { type: 'string' }, 'no-mirrors': { type: 'boolean' }, bright: { type: 'string', default: '1' }, cost: { type: 'boolean' }, pictures: { type: 'boolean' }, wide: { type: 'string', default: '1000' } } });
if (!name) throw new Error('node tools/look/hall.mjs <станция> [--views views.json]');
const file = resolve(values.views ?? studio('refs', `station-${name}`, 'views.json')), views = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
// Two stations may be looked at from two folders at once.
const out = studio('builds', `hall-${name}`);
execFileSync('npx', ['vite', 'build', '-c', 'tools/look/hall/build.config.ts', '--outDir', out], { cwd: ROOT, stdio: 'inherit' });
const folder = studio('shots', values.out ?? `hall-${name}`), site = await serve(out, join(ROOT, 'public'));
mkdirSync(folder, { recursive: true });
await open(site.url, async page => {
  while (!(await page.run('!!window.ready'))) await sleep(50);
  console.log(JSON.stringify(await page.run(`open(${JSON.stringify(name)}, ${JSON.stringify({ mirrors: !values['no-mirrors'], bright: Number(values.bright) })})`)));
  const [files, labels] = [[], []], wide = Number(values.wide);
  for (const [key, view] of Object.entries(views)) {
    if (values.only && !values.only.split(',').includes(key)) continue;
    const s = wide / view.size[0], scaled = { ...view, f: view.f * s, at: view.at.map(v => v * s), size: view.size.map(v => Math.round(v * s)) };
    // Twice: the second time everything is on the video card.
    await page.run(`shot(${JSON.stringify(scaled)})`);
    writeFileSync(join(folder, `${key}.jpg`), Buffer.from((await page.run(`shot(${JSON.stringify(scaled)})`)).split(',')[1], 'base64'));
    files.push(join(folder, `${key}.jpg`));
    labels.push(key);
    if (view.photo) { files.push(join(dirname(file), view.photo)); labels.push('фото'); }
    if (values.cost) console.log(key, JSON.stringify(await page.run('cost()')));
  }
  if (values.pictures) (await page.run('pictures()')).forEach((p, i) => { writeFileSync(join(folder, `picture-${i + 1}.jpg`), Buffer.from(p.split(',')[1], 'base64')); console.log(join(folder, `picture-${i + 1}.jpg`)); });
  if (files.length) console.log(await sheet(page, files, join(folder, 'sheet.jpg'), { columns: 2, width: wide, labels }));
}, { size: [1300, 900] });
site.close();
process.exit(0);
