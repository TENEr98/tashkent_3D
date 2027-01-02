// node tools/look/stations.mjs [Космонавтов Пахтакор ...]
// Metro stations from the platform: along it and across to the wall, two pictures each, all on one sheet. Without names: all fifty.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { HERE, ROOT, studio } from '../studio.mjs';
import { open, serve, sleep } from './browser.mjs';
import { sheet } from './city.mjs';

const { metro } = JSON.parse(readFileSync(join(ROOT, 'frontend/public/city/transport.json'), 'utf8'));
const all = metro.flatMap(line => line.stops.map(([name]) => [name, line.name, line.colour]));
const wanted = process.argv.slice(2);
for (const name of wanted) if (!all.some(([n]) => n === name)) throw new Error(`Нет станции ${name}. Есть: ${all.map(([n]) => n).join(', ')}`);
const list = wanted.length ? all.filter(([name]) => wanted.includes(name)) : all;
const out = studio('builds', `station-${HERE}`);
execFileSync('npx', ['vite', 'build', '-c', 'tools/look/station/build.config.ts', '--outDir', out], { cwd: ROOT, stdio: 'inherit' });
const folder = studio('shots', 'stations');
const site = await serve(out, join(ROOT, 'frontend/public'));
const [files, labels] = [[], []];
await open(site.url, async page => {
  await sleep(500);
  for (const [i, [name, line, colour]] of list.entries()) {
    await page.run(`enter(${[name, line, colour].map(v => JSON.stringify(v)).join()})`);
    await sleep(i ? 1300 : 3000);
    const key = `${line}-${name}`.replaceAll(' ', '-');
    files.push(await page.shot(join(folder, `${key}-1.jpg`)));
    const mouse = (type, x) => page.send('Input.dispatchMouseEvent', { type, x, y: 300, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
    await mouse('mousePressed', 250);
    for (const x of [430, 560]) await mouse('mouseMoved', x);
    await mouse('mouseReleased', 560);
    await sleep(250);
    files.push(await page.shot(join(folder, `${key}-2.jpg`)));
    labels.push(name, '');
  }
  console.log(await sheet(page, files, join(folder, 'sheet.jpg'), { columns: 4, width: 460, labels }));
}, { size: [900, 600] });
site.close();
process.exit(0);
