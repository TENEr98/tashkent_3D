// node tools/look/shots.mjs <build> [--view "x,z,cx,cy,cz"]... [--hour 13,21.6] [--date 2026-06-15] [--year 1985] [--phone] [--places tsentr,stary] [--out name]
// Without --view: five places, from a bird's height and from the pavement, by day and by night, all on one sheet. This is the look after every stage.
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { studio } from '../studio.mjs';
import { open, serve, sleep } from './browser.mjs';
import { enter, fly, moment, settle, sheet, stand } from './city.mjs';

const PLACES = { prospekt: ['Проспект Амира Темура', 104, -611], tsentr: ['Сквер', 4, 25], stary: ['Старый город', -3613, -1646], spalny: ['Чиланзар', -7200, 3500], razvyazka: ['Развязка', -1500, 4700] };
// A place west or north of the centre begins with a minus, which would look like another option.
const args = process.argv.slice(2).join('\0').replaceAll('--view\0', '--view=').split('\0');
const { values, positionals: [build] } = parseArgs({ args, allowPositionals: true, options: { view: { type: 'string', multiple: true }, hour: { type: 'string', default: '13,21.6' }, date: { type: 'string', default: '2026-06-15' }, year: { type: 'string' }, phone: { type: 'boolean' }, places: { type: 'string' }, out: { type: 'string' } } });
if (!build) throw new Error('node tools/look/shots.mjs <сборка> [--view "x,z,cx,cy,cz"] [--hour 13,21.6] [--phone]');
const hours = values.hour.split(',').map(Number);
const chosen = Object.entries(PLACES).filter(([key]) => !values.places || values.places.split(',').includes(key));
const looks = values.view ? values.view.map((view, i) => [`${i + 1}`, view]) : chosen.flatMap(([, [title, x, z]]) => [[`${title}, сверху`, `${x},${z},${x + 260},230,${z + 330}`], [`${title}, с улицы`, [x, z]]]);
const folder = studio('shots', values.out ?? build);
const site = await serve(studio('builds', build));
const [files, labels] = [[], []];
await open(site.url, async page => {
  await enter(page, site.url, typeof looks[0][1] === 'string' ? looks[0][1] : `${looks[0][1]},300,260,-300`, { date: values.date, hour: hours[0] });
  if (values.year) await page.run(`__s.showYear(${Number(values.year)})`);
  for (const hour of hours) {
    await moment(page, values.date, hour);
    for (const [title, view] of looks) {
      if (typeof view === 'string') await fly(page, view); else await stand(page, ...view);
      await settle(page);
      await sleep(1500);
      const file = join(folder, `${files.length + 1}.jpg`);
      await page.shot(file);
      const { calls, triangles } = await page.run('({ calls: __s.renderer.info.render.calls, triangles: __s.renderer.info.render.triangles })');
      files.push(file);
      labels.push(`${title}, ${Math.floor(hour)}:${String(Math.round((hour % 1) * 60)).padStart(2, '0')}`);
      console.log(`${labels.at(-1)}: ${calls} вызовов, ${(triangles / 1e6).toFixed(1)} млн треугольников`);
    }
  }
  console.log(await sheet(page, files, join(folder, 'sheet.jpg'), { columns: values.phone ? 4 : 2, width: values.phone ? 390 : 900, labels }));
}, { phone: values.phone });
site.close();
process.exit(0);
