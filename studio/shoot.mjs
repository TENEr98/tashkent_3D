// npm run shoot -- Чорсу --view улица --time 21:30
// One picture of the city. All the options: order.ts, examples: README.md.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, resolve } from 'node:path';
import { studio } from '../tools/studio.mjs';
import { ask } from './keeper.mjs';
import { read } from './order.ts';
import { trial } from './trial.mjs';

const draft = name => studio('shots', 'studio', name);
const bare = file => basename(file, extname(file));
const save = (file, picture) => { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, Buffer.from(picture.split(',')[1], 'base64')); console.log(file); };
async function take(order, town) {
  const { page, ...job } = trial();
  const answer = await ask({ ...job, page: town ? `${page}?town` : page, order });
  if (answer.sorry) throw new Error(answer.sorry);
  return answer;
}

/** The same picture once more, by the same camera, beside what it was. */
async function again(name) {
  const file = draft(`${bare(name)}.json`);
  if (!existsSync(file)) throw new Error(`Не знаю снимка «${name}»: рядом с черновиками нет его заказа ${file}`);
  const { order, camera, town, picture } = JSON.parse(readFileSync(file, 'utf8'));
  if (!existsSync(picture)) throw new Error(`Снимок удалён, сравнивать не с чем: ${picture}`);
  const was = `data:image/${picture.endsWith('.png') ? 'png' : 'jpeg'};base64,${readFileSync(picture).toString('base64')}`;
  const { picture: now, sheet, share } = await take({ ...order, camera, was }, town);
  save(draft(`${bare(name)}-стало${extname(picture)}`), now);
  save(draft(`${bare(name)}-отличия.jpg`), sheet);
  console.error(share ? `изменилось ${(share * 100).toFixed(share < 0.001 ? 2 : 1).replace('.', ',')}% снимка` : 'ничего не изменилось');
}

async function shoot(args) {
  const { order, town } = read(args);
  const { at, view, side, around } = order;
  let subject;
  // Five numbers are a camera already, unless another view of the same place is asked for.
  if (typeof at === 'string' || at.length === 2 || view || side || around) {
    const { place, spot, square } = await import('./places.mjs');
    const { others = [], ...found } = typeof at === 'string' ? place(at) : town ? square(at[0], at[1]) : spot(at[0], at[1]);
    subject = found;
    if (order.year < found.since) console.error(`в ${order.year} году этого дома ещё нет, снимаю его место`);
    if (typeof at === 'string') console.error(`${found.name}${others.length ? `\nпохожие места: ${others.slice(0, 4).join('; ')}` : ''}`);
  }
  const { picture, camera, after, said } = await take({ ...order, subject }, town);
  for (const text of said) console.error(text);
  // The same order always lands in the same file.
  const mark = createHash('sha256').update(JSON.stringify([order, town])).digest('hex').slice(0, 4);
  const plain = text => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replaceAll(' ', '-');
  const { out = [town && 'town', typeof at === 'string' ? plain(subject.name) : at.join(','), view && plain(view), around && 'around', mark].filter(Boolean).join('-') } = order;
  const file = out.includes('/') ? resolve(out) : draft(out);
  save(extname(file) ? file : `${file}.jpg`, picture);
  if (camera) writeFileSync(draft(`${bare(file)}.json`), JSON.stringify({ order: { ...order, after }, camera, town, picture: extname(file) ? file : `${file}.jpg` }, null, 2));
  if (around) console.error(`понравился пятый: --view "${view ? `${view} ` : ''}5" вместо --around`);
}

try {
  const [first, ...rest] = process.argv.slice(2);
  await (first === 'again' ? again(rest.join(' ')) : shoot(process.argv.slice(2)));
  console.error(`готово за ${process.uptime().toFixed(1).replace('.', ',')} с`);
  process.exit(0);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
