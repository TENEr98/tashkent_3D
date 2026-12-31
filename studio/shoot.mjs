// npm run shoot -- -3613,-1646 --time 21:30
// One picture of the city. All the options: order.ts, examples: README.md.
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { studio } from '../tools/studio.mjs';
import { ask } from './keeper.mjs';
import { read } from './order.ts';
import { trial } from './trial.mjs';

try {
  const { order, town } = read(process.argv.slice(2));
  const { page, ...job } = trial();
  const picture = await ask({ ...job, page: town ? `${page}?town` : page, order });
  // The same order always lands in the same file.
  const mark = createHash('sha256').update(JSON.stringify([order, town])).digest('hex').slice(0, 4);
  const out = order.out ? resolve(order.out) : studio('shots', 'studio', `${town ? 'town-' : ''}${order.at.join(',')}-${mark}.jpg`);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, Buffer.from(picture.split(',')[1], 'base64'));
  console.log(out);
  console.error(`готово за ${process.uptime().toFixed(1).replace('.', ',')} с`);
  process.exit(0);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
