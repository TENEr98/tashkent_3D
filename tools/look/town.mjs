// node tools/look/town.mjs
// The made-up town of engine/example, from above and from the street, by day and by night: the engine has to work without Tashkent.
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { ROOT, studio } from '../studio.mjs';
import { open, serve, sleep } from './browser.mjs';
import { fly, settle, sheet, stand } from './city.mjs';

const out = studio('builds', 'town');
execFileSync('nice', ['npx', 'vite', 'build', 'engine/example', '-c', 'tools/look/build.config.ts', '--base', './', '--outDir', out, '--emptyOutDir'], { cwd: ROOT, stdio: 'inherit' });
const site = await serve(out, join(ROOT, 'frontend/public'));
const files = [];
const labels = [];
await open(site.url, async page => {
  await settle(page, 40);
  for (const hour of [13, 21.6]) {
    await page.run(`(() => { const h = document.getElementById('hour'); h.value = ${hour}; h.dispatchEvent(new Event('input')); })()`);
    for (const [title, look] of [['сверху', () => fly(page, '0,0,420,330,560')], ['парк', () => fly(page, '125,125,190,24,215')], ['улица', () => stand(page, 0, 0)]]) {
      await look();
      await settle(page);
      await sleep(4000);
      files.push(await page.shot(studio('shots', 'town', `${files.length + 1}.jpg`)));
      labels.push(`${title}, ${Math.floor(hour)}:${String(Math.round((hour % 1) * 60)).padStart(2, '0')}`);
    }
  }
  console.log(await page.run(`JSON.stringify({ машин: __s.actors.cars.agents.filter(a => a.path).length, людей: __s.actors.people.agents.length })`));
  console.log(await sheet(page, files, studio('shots', 'town', 'sheet.jpg'), { columns: 2, width: 900, labels }));
});
site.close();
process.exit(0);
