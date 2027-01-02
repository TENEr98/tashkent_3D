import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

// The streets are run without a browser: nobody looks at the pictures and models, so anything will do in their place.
const anything: any = new Proxy(() => {}, { get: (_, key) => (key === Symbol.toPrimitive ? () => 1 : anything), set: () => true, apply: () => anything });
Object.assign(globalThis, { document: { createElement: () => anything, createElementNS: () => anything } });
registerHooks({
  load(url, context, next) {
    const file = next(url, context);
    return /\/engine\/.*\.ts$/.test(url) ? { ...file, source: `import.meta.env ??= { BASE_URL: './' };${file.source}` } : file;
  },
});
// The clock stands still, as in the studio: whatever works for a few milliseconds of a frame has to come to its end all the same.
performance.now = () => 0;

const { files } = await import('./example/town.ts');
const { Actors } = await import('./actors.ts');
const { open } = await import('./city.ts');
const { BARE, NO_LINES } = await import('./types.ts');
open({ name: 'Городок', at: { lat: 43, lon: 44, zone: 3 }, load: () => Promise.reject(new Error('nothing is loaded here')) });

const overview = files['overview.json'] as Record<string, object>;
const squares = Object.keys(overview);
type Streets = InstanceType<typeof Actors>;
const come = (streets: Streets, id: string) => streets.addRoads(id, id.replace('o', ''), { ...BARE, ...(id[0] === 'o' ? overview[id.slice(1)] : (files[`${id}.json`] as object)) });
function city(order: string[]) {
  const streets = new Actors(false);
  streets.setTransport({ ...NO_LINES, ...(files['transport.json'] as object) }, []);
  for (const id of order) come(streets, id);
  return streets;
}
function live(streets: Streets, seconds: number, view: { x: number; z: number; distance: number; hour: number }) {
  for (let i = 1; i <= seconds * 30; i++) streets.update(1 / 30, i * 33, { ...view, clock: view.hour * 3600 + i / 30, month: 6, rest: false, day: 0, eye: { x: 0, z: 0 }, air: { temperature: 20, rain: 0, sun: true }, wind: 0, night: 0 }, null);
}
/** Where everybody is, and of people also whether it is a man or a woman: that follows from the face they got. */
const about = (streets: Streets) => [...['car', 'person', 'bus', 'topchan'].map(what => streets.find(what).map(({ name, at, heading }) => [name, at.x, at.y, at.z, heading])), streets.people.agents.map(w => streets.tell(w)?.role)];

// A minute at which a bus is on its way.
const noon = { x: 100, z: 60, distance: 150, hour: 12.42 };
test('the streets are the same every time, whatever was loaded first and wherever one has been', () => {
  const first = city([...squares.map(k => `o${k}`), ...squares]);
  first.restart();
  live(first, 5, noon);
  const [cars, people, buses] = about(first);
  assert.ok(cars.length > 100 && people.length > 10 && buses.length > 0, `${cars.length} cars, ${people.length} people, ${buses.length} buses`);

  const other = city([...squares, ...squares.map(k => `o${k}`)].reverse());
  live(other, 8, { x: -300, z: 200, distance: 400, hour: 18 });
  other.removeRoads(squares[0]);
  come(other, squares[0]);
  other.restart();
  live(other, 5, noon);
  assert.deepEqual(about(other), about(first));

  live(other, 1, noon);
  assert.notDeepEqual(about(other)[0], cars, 'and yet they live');
});

test('in no time nobody comes and nobody moves', () => {
  const streets = city([...squares.map(k => `o${k}`), ...squares]);
  const look = (now: number) => { for (let i = 0; i < 40; i++) streets.update(0, now, { ...noon, clock: noon.hour * 3600 + now / 1000, month: 6, rest: false, day: 0, eye: { x: 0, z: 0 }, air: { temperature: 20, rain: 0, sun: true }, wind: 0, night: 0 }, null); };
  streets.restart();
  look(0);
  const parked = streets.find('car').length;
  assert.deepEqual(streets.find('person'), []);
  live(streets, 3, noon);
  const before = about(streets);
  assert.ok(before[0].length > parked + 100 && before[1].length > 10, 'at first there are only the parked cars');
  look(3000);
  assert.deepEqual(about(streets), before);
});

test('one finds a model of car with its trims, and nothing that is not there', () => {
  const streets = city([...squares.map(k => `o${k}`), ...squares]);
  streets.restart();
  live(streets, 3, noon);
  const [all, nexia] = [streets.find('car'), streets.find('nexia')];
  assert.ok(nexia.length > 0 && nexia.length < all.length && nexia.every(c => c.name === 'nexia' && c.size.x > 4 && c.size.x < 5));
  assert.deepEqual(streets.find('nex'), [], 'a piece of a name is not a name');
  assert.deepEqual(streets.find('topchan'), []);
});

test('building sites are built round the viewer, the nearest first, and forgotten far away', () => {
  const streets = new Actors(false);
  const site = (x: number, floors: number) => ({ p: [x, 0, x + 200, 0, x + 200, 200, x, 200], floors, done: 0.5 });
  streets.setTransport({ ...NO_LINES, ...(files['transport.json'] as object), sites: [site(30_000, 5), site(90_000, 7), site(0, 9)] }, []);
  const built = () => streets.siteGroup.children.map(m => (m.userData as { list: { floors: number }[] }).list[0].floors);
  const look = (x: number) => streets.update(0, 0, { ...noon, x, z: 0, clock: 0, month: 6, rest: false, day: 0, eye: { x: 0, z: 0 }, air: { temperature: 20, rain: 0, sun: true }, wind: 0, night: 0 }, null);
  assert.deepEqual(built(), [], 'nothing is built before somebody looks');
  look(1200);
  assert.deepEqual([built(), streets.grown], [[9], true]);
  streets.grown = false;
  look(1200);
  assert.deepEqual([built(), streets.grown], [[9], false], 'three kilometres away is too far');
  look(1800);
  assert.deepEqual(built(), [9, 5]);
  look(1200);
  assert.equal(streets.siteGroup.children[1].visible, false, 'returning to the previous view hides the newly loaded site');
  look(9000);
  assert.deepEqual(built(), [7], 'those left behind are gone');
});
