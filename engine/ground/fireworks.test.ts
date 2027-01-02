import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BURSTS, bursts, COMETS, KINDS, Salute } from './fireworks.ts';
import { air } from '../sky/air.ts';
import { tashkent } from '../../frontend/tashkent/index.ts';

const sites = tashkent.newYear!.rockets;
const near = (a: number, b: number, by = 1e-6) => Math.abs(a - b) < by;

test('the programme depends on the time alone and comes round with the hour', () => {
  const whole = bursts(sites, 100, 200, 0.5);
  assert.ok(whole.length > 100);
  assert.deepEqual(bursts(sites, 100, 200, 0.5), whole);
  assert.deepEqual([...bursts(sites, 100, 137.3, 0.5), ...bursts(sites, 137.3, 200, 0.5)], whole);
  assert.deepEqual(bursts(sites, 100, 200, () => 0.5), whole);
  // A second break comes half a second after the first, from the same rocket.
  for (const b of whole) assert.ok(b.t >= 100 && b.t < 200 && b.launched < b.t && b.t - b.launched < 2.6);
  const next = bursts(sites, 3700, 3800, 0.5);
  assert.equal(next.length, whole.length);
  next.forEach((b, i) => assert.ok(near(b.t - 3600, whole[i].t) && b.kind === whole[i].kind && b.at[1] === whole[i].at[1]));
});

test('midnight: a second of empty sky, a comet from the first square, a big burst at 2.2 s', () => {
  for (const power of [0, 0.5, 1]) {
    assert.equal(bursts(sites, -15, 2.1, power).length, 0);
    const [first, ...rest] = bursts(sites, 0, 4, power);
    assert.equal(rest.length, 0);
    assert.ok(near(first.t, 2.2) && first.launched > 0.25 && first.launched < 0.4, `${first.launched}`);
    assert.ok(Math.hypot(first.from[0] - sites[0][0], first.from[2] - sites[0][1]) < 25 && first.size > 100);
  }
});

test('more power adds shells and takes none away; every kind is fired, the biggest 180 to 250 m across', () => {
  const key = (b: { t: number; at: number[] }) => `${b.t} ${b.at}`;
  const counts = [0, 0.25, 0.5, 0.75, 1].map(power => {
    const [less, more] = [bursts(sites, 0, 360, power), new Set(bursts(sites, 0, 360, power + 0.25).map(key))];
    for (const b of less) assert.ok(more.has(key(b)));
    return less.length;
  });
  // The usual show: two shells a second over five squares; a finale: three times that.
  assert.ok(counts[0] > 60 && counts[2] > 500 && counts[2] < 1000 && counts[4] > counts[2] * 2.5, `${counts}`);
  const hour = bursts(sites, 0, 3600, 0.5);
  for (const kind of Object.keys(KINDS)) assert.ok(hour.some(b => b.kind === kind), kind);
  assert.ok(hour.some(b => b.crackle) && hour.some(b => b.launched === hour[hour.indexOf(b) - 1]?.launched && b.t > hour[hour.indexOf(b) - 1].t), 'crackle and a double break');
  const sizes = hour.map(b => b.size);
  assert.ok(Math.max(...sizes) > 110 && Math.max(...sizes) <= 125 && Math.min(...sizes) >= 12, `${Math.min(...sizes)} to ${Math.max(...sizes)}`);
  assert.ok(hour.filter(b => b.size >= 90).length > hour.length / 20);
  for (const b of hour) assert.ok(b.at[1] - b.size * 0.3 > 100 && b.at[1] < 340 && b.from[1] === 0, `${b.kind} ${b.size} at ${b.at}`);
});

/** The shells the shader is told to draw: broken ones by place and age, rising ones by where they go. */
function drawn(data: Float32Array) {
  const column = (row: number, i: number) => [...data.subarray((row * BURSTS + i) * 4, (row * BURSTS + i) * 4 + 4)];
  const broken = Array.from({ length: BURSTS }, (_, i) => ({ at: column(0, i).slice(0, 3), age: column(0, i)[3], size: column(1, i)[3], colour: column(1, i).slice(0, 3) })).filter(s => s.age >= 0);
  const rising = Array.from({ length: COMETS }, (_, i) => ({ to: column(6, i).slice(0, 3), up: column(5, i)[3], on: column(7, i)[3] })).filter(s => s.on > 0);
  return { broken, rising };
}
const same = (a: number[], b: number[]) => a.every((v, i) => near(v, b[i], 1e-3));

test('the sky drawn is the sky of bursts(): nothing missing and nothing else, even in a finale', () => {
  for (const power of [0.5, 1]) {
    const salute = new Salute(sites);
    let most = 0;
    for (let time = 0; time < 3600; time += power === 1 ? 0.31 : 1.7) {
      const { broken, rising } = drawn(salute.data.fill(0) && (salute.update(time, power), salute.data));
      most = Math.max(most, broken.length);
      const lately = bursts(sites, time - 14, time + 2.1, power);
      // Whatever broke within the last second and a half is still burning, whatever its kind.
      for (const b of lately) if (b.t <= time && time - b.t < 1.5) assert.ok(broken.some(s => same(s.at, b.at) && near(s.age, time - b.t, 1e-3) && near(s.size, b.size, 1e-3) && same(s.colour, b.colour)), `${b.kind} of ${b.t} at ${time}`);
      for (const s of broken) assert.ok(lately.some(b => same(s.at, b.at) && near(s.age, time - b.t, 1e-3)));
      for (const s of rising) assert.ok(lately.some(b => same(s.to, b.at) && near(s.up, time - b.launched, 1e-3) && b.t > time));
      // Every shell on its way up is drawn as a comet, but for the second breaks, which ride the rocket of the first.
      const rides = (b: (typeof lately)[number]) => lately.some(o => o.launched === b.launched && o.t < b.t && same(o.from, b.from));
      assert.equal(rising.length, lately.filter(b => b.launched <= time && b.t > time && !rides(b)).length);
    }
    assert.ok(most < BURSTS, `${most} shells at once at power ${power}`);
  }
});

test('turning the power leaves what is in the air alone', () => {
  const salute = new Salute(sites);
  for (let time = 20; time < 26; time += 1 / 30) salute.update(time, 1);
  const before = drawn(salute.data).broken.length;
  assert.ok(before > 20);
  salute.update(26, 0);
  assert.equal(drawn(salute.data).broken.length, drawn((new Salute(sites).update(26, 1), salute.data)).broken.length);
  const afresh = new Salute(sites);
  afresh.update(26, 0);
  assert.ok(drawn(afresh.data).broken.length < before / 2);
});

test('a burst lights the city from where it burns: a flash, then the colour of its stars, then nothing', () => {
  const salute = new Salute(sites);
  const [fire, tint] = [air.airFire.value, air.airFireTint.value];
  const [first] = bursts(sites, 0, 4, 0.5);
  salute.update(1.5, 0.5);
  assert.equal(fire[3], 0);
  salute.update(first.t + 0.02, 0.5);
  assert.ok(same([...fire.subarray(0, 3)], first.at) && fire[3] > 0);
  const flash = [...tint.subarray(0, 3)];
  salute.update(first.t + 1, 0.5);
  const steady = [...tint.subarray(0, 3)];
  // Blue stars: the flash is brighter and whiter than their steady light.
  assert.ok(flash[0] + flash[1] + flash[2] > (steady[0] + steady[1] + steady[2]) * 1.5 && flash[0] / flash[2] > steady[0] / steady[2] && steady[2] > steady[0] * 2, `${flash} then ${steady}`);
  // Only the squares nearest to what is looked at light it: the shader has four lamps.
  salute.update(26, 1, false, { x: sites[4][0], z: sites[4][1] });
  assert.ok(Math.hypot(fire[0] - sites[4][0], fire[2] - sites[4][1]) < 200 && fire[15] > 1);
  salute.dark();
  assert.ok(fire[3] === 0 && tint.every(v => v === 0));
});
