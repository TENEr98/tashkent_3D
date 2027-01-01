// node tools/look/cost.mjs before now
// What a frame really costs in milliseconds, not rounded to the refresh of the screen. Give the build of the state before and the new one:
// they are measured in turns, twice, so a warm or busy computer does not favour either.
import { studio } from '../studio.mjs';
import { open, serve, sleep } from './browser.mjs';
import { enter, fly, moment, settle } from './city.mjs';

const builds = process.argv.slice(2);
if (!builds.length) throw new Error('node tools/look/cost.mjs <сборка до> <сборка после>');
const PLACES = [['сквер с высоты', '0,0,260,190,420', 13], ['улица ночью', '330,-760,372,2.2,-742', 21.5]];
const probe = `(async () => {
  const s = __s, gl = s.renderer.getContext(), pixel = new Uint8Array(4), [script, whole] = [[], []];
  s.renderer.setAnimationLoop(null);
  for (let i = 0, now = performance.now(); i < 46; i++) {
    now += 16.7; s.dirty = true; s.touched = now; // as if somebody steered: a city left alone draws less often
    const start = performance.now(); s.frame(now);
    const drawn = performance.now(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); // waits for the picture
    if (i > 5) { script.push(drawn - start); whole.push(performance.now() - start); }
    if (i % 8 === 0) await new Promise(done => setTimeout(done, 0));
  }
  s.renderer.setAnimationLoop(now => s.frame(now));
  const middle = list => list.sort((a, b) => a - b)[list.length >> 1];
  return { script: middle(script), whole: middle(whole), calls: s.renderer.info.render.calls, triangles: s.renderer.info.render.triangles };
})()`;
const sites = await Promise.all(builds.map(name => serve(studio('builds', name))));
const got = Object.fromEntries(PLACES.map(([place]) => [place, builds.map(() => [])]));
await open(sites[0].url, async page => {
  for (const turn of [0, 1]) for (const i of turn ? [...builds.keys()].reverse() : builds.keys()) {
    await enter(page, sites[i].url, PLACES[0][1]);
    for (const [place, view, hour] of PLACES) {
      await fly(page, view);
      await moment(page, '2026-06-15', hour);
      await settle(page);
      await sleep(1000);
      got[place][i].push(await page.run(probe));
    }
  }
});
for (const [place, lists] of Object.entries(got)) {
  const mean = lists.map(list => list.reduce((sum, r) => sum + r.whole, 0) / list.length);
  lists.forEach((list, i) => console.log(`${place}: ${builds[i]} ${mean[i].toFixed(1)} мс на кадр, ${list[0].calls} вызовов, ${(list[0].triangles / 1e6).toFixed(1)} млн треугольников${i ? `, ${mean[i] > mean[0] ? '+' : ''}${((mean[i] / mean[0] - 1) * 100).toFixed(0)}%` : ''}`));
}
sites.forEach(site => site.close());
process.exit(0);
