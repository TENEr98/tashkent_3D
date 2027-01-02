// Writes frontend/public/sky/stars.json from the Yale Bright Star Catalogue, 5th edition.
// Catalogue: http://tdc-www.harvard.edu/catalogs/bsc5.dat.gz, columns: http://tdc-www.harvard.edu/catalogs/ybsc5.readme
// Usage: node tools/map/stars.ts <path to bsc5.dat.gz>
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

const FAINTEST = 4.5;

// Figures as chains of Bayer letters; "Alp And" reaches into a neighbour.
const FIGURES: [string, string, string[]][] = [
  ['Большая Медведица', 'UMa', ['Eta Zet Eps Del Gam Bet Alp Del']],
  ['Малая Медведица', 'UMi', ['Alp Del Eps Zet Bet Gam Eta Zet']],
  ['Кассиопея', 'Cas', ['Bet Alp Gam Del Eps']],
  ['Цефей', 'Cep', ['Alp Bet Gam Iot Zet Alp']],
  ['Лебедь', 'Cyg', ['Alp Gam Eta Bet', 'Del Gam Eps']],
  ['Лира', 'Lyr', ['Alp Zet Bet Gam Del Zet']],
  ['Орёл', 'Aql', ['Gam Alp Bet', 'Zet Del Alp', 'Del Lam']],
  ['Орион', 'Ori', ['Alp Zet Kap', 'Gam Del Bet', 'Alp Gam', 'Zet Eps Del', 'Alp Lam Gam']],
  ['Телец', 'Tau', ['Zet Alp The Gam Del Eps Bet']],
  ['Близнецы', 'Gem', ['Alp Tau Eps Mu', 'Bet Del Zet Gam', 'Alp Bet']],
  ['Возничий', 'Aur', ['Alp Bet The Bet Tau', 'Iot Alp', 'Iot Bet Tau']],
  ['Большой Пёс', 'CMa', ['Bet Alp Del Eta', 'Del Eps']],
  ['Малый Пёс', 'CMi', ['Alp Bet']],
  ['Лев', 'Leo', ['Eps Mu Zet Gam Eta Alp The Bet Del Gam', 'Del The']],
  ['Дева', 'Vir', ['Alp Gam Del Eps', 'Gam Eta Bet']],
  ['Волопас', 'Boo', ['Alp Eps Del Bet Gam Rho Alp Eta']],
  ['Скорпион', 'Sco', ['Bet Del Pi', 'Del Sig Alp Tau Eps Mu Zet Eta The Iot Kap Lam']],
  ['Персей', 'Per', ['Eta Gam Alp Del Eps Zet', 'Alp Bet']],
  ['Пегас', 'Peg', ['Alp Bet Alp_And Gam Alp', 'Alp Zet The Eps']],
  ['Андромеда', 'And', ['Alp Del Bet Gam']],
];

const [file] = process.argv.slice(2);
const rows = gunzipSync(readFileSync(file)).toString('latin1').split('\n').flatMap(line => {
  const at = (from: number, to: number) => line.slice(from - 1, to).trim();
  if (!at(76, 77) || !at(103, 107)) return []; // entries that are not stars
  const ra = 15 * (Number(at(76, 77)) + Number(at(78, 79)) / 60 + Number(at(80, 83)) / 3600);
  const dec = (at(84, 84) === '-' ? -1 : 1) * (Number(at(85, 86)) + Number(at(87, 88)) / 60 + Number(at(89, 90)) / 3600);
  // Bytes 8-10 hold the Greek letter, 11 its number, 12-14 the constellation.
  return [{ ra, dec, mag: Number(at(103, 107)), bv: Number(at(110, 114) || 0.6), letter: at(8, 10), in: at(12, 14) }];
});

const extra = new Set<(typeof rows)[number]>();
function star(name: string, home: string) {
  const [letter, where = home] = name.split('_');
  const found = rows.filter(r => r.letter === letter && r.in === where).sort((a, b) => a.mag - b.mag)[0];
  if (!found) throw new Error(`no ${letter} ${where}`);
  extra.add(found);
  return found;
}
const figures = FIGURES.map(([name, home, chains]) => ({ name, ends: chains.flatMap(chain => chain.split(' ').map(n => star(n, home)).flatMap((s, i, all) => (i ? [all[i - 1], s] : []))) }));
const kept = rows.filter(r => r.mag <= FAINTEST || extra.has(r));
const json = {
  stars: kept.flatMap(r => [Math.round(r.ra * 100), Math.round(r.dec * 100), Math.round(r.mag * 10), Math.round(r.bv * 10)]),
  figures: figures.map(({ name, ends }) => ({ name, lines: ends.map(s => kept.indexOf(s)) })),
};
writeFileSync(new URL('../../frontend/public/sky/stars.json', import.meta.url), JSON.stringify(json));
console.log(`${kept.length} stars, ${figures.length} figures`);
