// node tools/look/cars.mjs <build> <hour> onix:f tracker:b spark:s [--drive]
// Finds these cars in the city and looks at them: f front, b back, s side. --drive catches moving ones: only they have their lamps on.
// Rare cars are met at once in a build made with --only onix,tracker,spark.
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { studio } from '../studio.mjs';
import { open, serve, sleep } from './browser.mjs';
import { enter, fly, settle, sheet } from './city.mjs';

const { values, positionals: [build, hour, ...kinds] } = parseArgs({ allowPositionals: true, options: { drive: { type: 'boolean' } } });
if (!kinds.length) throw new Error('node tools/look/cars.mjs <сборка> <час> onix:f tracker:b [--drive]');
const STARTS = ['-460,-740,-470,30,-700', '-812,980,-790,24,1010', '1095,191,1120,22,225', '-6872,3853,-6900,24,3890'];
const folder = studio('shots', `${build}-cars-${hour}${values.drive ? '-drive' : ''}`);
const site = await serve(studio('builds', build));
/** Looks for a car of this kind that stands, or drives, close by; returns its place and heading. */
const find = (model, drive) => `(async () => {
  const read = () => { const c = __s.actors.garage.get('${model}'); if (!c) return []; const a = c.instanceMatrix.array;
    return Array.from({ length: c.count }, (_, i) => [a[i * 16 + 12], a[i * 16 + 14], Math.atan2(a[i * 16 + 2], a[i * 16]), a[i * 16 + 13]]); };
  for (let turn = 0; turn < 14; turn++) {
    const before = read(); await new Promise(done => setTimeout(done, ${drive ? 120 : 400}));
    for (const now of read()) {
      const was = before.find(b => Math.hypot(now[0] - b[0], now[1] - b[1]) < 4 && Math.abs(now[2] - b[2]) < 0.1);
      if (!was || now[3] > 0.3) continue;
      const step = Math.hypot(now[0] - was[0], now[1] - was[1]);
      if (${drive} ? step > 0.5 : step < 0.05) return [...now.slice(0, 3), ${drive} ? step / 0.12 : 0];
    }
    await new Promise(done => setTimeout(done, 250));
  }
  return null;
})()`;
const [files, labels] = [[], []];
await open(site.url, async page => {
  await enter(page, site.url, STARTS[0], { hour: Number(hour) });
  for (const kind of kinds) {
    const [model, side = 'f'] = kind.split(':');
    let car = null;
    for (const start of STARTS) {
      await fly(page, start);
      await settle(page);
      await sleep(1200);
      if ((car = await page.run(find(model, !!values.drive)))) break;
    }
    if (!car) { console.log(`${model}: не встретилась`); continue; }
    const [x, z, turn, speed] = car;
    const [fx, fz, lead] = [Math.cos(turn), Math.sin(turn), speed * 0.4];
    const [ahead, aside] = { f: [values.drive ? 7.5 : 4.4, 2.4], b: [values.drive ? -7 : -4.4, 2.4], s: [0.3, 5] }[side];
    const at = [x + fx * lead, z + fz * lead];
    await page.run(`(() => { const s = __s; s.controls.minDistance = 2; s.restore('${[...at, at[0] + fx * ahead - fz * aside, 1.7, at[1] + fz * ahead + fx * aside].map(v => v.toFixed(2))}');
      s.controls.target.set(${at[0]}, 0.6, ${at[1]}); s.camera.position.set(${at[0] + fx * ahead - fz * aside}, 1.6, ${at[1] + fz * ahead + fx * aside}); s.controls.update(); })()`);
    await sleep(values.drive ? 160 : 1500);
    files.push(await page.shot(join(folder, `${model}-${side}.jpg`)));
    labels.push(`${model}${speed ? `, ${Math.round(speed * 3.6)} км/ч` : ''}`);
    console.log(labels.at(-1), files.at(-1));
  }
  if (files.length) console.log(await sheet(page, files, join(folder, 'sheet.jpg'), { labels }));
});
site.close();
process.exit(0);
