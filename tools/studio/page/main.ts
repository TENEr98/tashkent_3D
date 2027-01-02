// The city without buttons. It stands still until keeper.mjs calls shoot(order); with ?town it is the town of engine/example.
import { follow } from './clock.ts';
import type { Order } from '../order.ts';
import { angle, boxed, type Camera, covered, type Shot, Sorry, type Subject } from '../angles.ts';
import { compare, label } from './compare.ts';

// Loaded only now, when the page has the clock and the luck of the studio.
const { CityScene, open, Stage } = await import('../../../engine/index.ts');
if (location.search === '?town') open((await import('../../../engine/example/town.ts')).town);
else {
  await import('../../../frontend/tashkent/community.ts');
  open((await import('../../../frontend/tashkent/index.ts')).tashkent);
}

const box = document.getElementById('city')!;
const scene = new CityScene(box);
const stage = new Stage(scene);
follow(() => stage.now);

/** An order with all that shoot.mjs knows about it: the subject the words mean, or the very camera of an earlier picture together with that picture. */
interface Job extends Order { subject?: Subject & { x: number; z: number; landmark?: boolean }; camera?: Camera; was?: string }
const canvas = box.querySelector('canvas')!;

/** The subject as it stands in the city now. The city round it has to be there first, or nothing would be in the way. */
async function look({ subject }: Job) {
  const { x, z, name, landmark } = subject!;
  stage.camera({ from: { x, y: 300, z: z + 300 }, to: { x, y: 0, z } });
  await stage.ready();
  if (!landmark) return { subject: subject!, between: stage.between.bind(stage) };
  const found = stage.find('landmark', { x, y: 0, z }).find(f => f.name === name);
  if (!found) throw new Sorry(`«${name}»: в этом году здесь этого ещё нет`);
  return { subject: { ...subject!, ...boxed(found) }, between: (from: Camera['from'], to: Camera['to']) => stage.between(from, to, name) };
}
/** Lets those who are right before the lens go by, for so many seconds at most. Gives how long it has waited, and says so. */
function pass(camera: Camera, size: Order['size'], most: number) {
  const free = () => covered(camera, size, ['car', 'bus', 'person'].flatMap(kind => stage.find(kind, camera.from).slice(0, 20))) < 0.12;
  let waited = 0;
  while (waited < most && !free()) {
    stage.step(0.5);
    waited += 0.5;
  }
  const seconds = `${waited}`.replace('.', ',');
  return { waited, said: !waited ? [] : [free() ? `подождал ${seconds} с, пока перед камерой пройдут` : `перед камерой кто-то стоит и за ${seconds} с не ушёл`] };
}
async function draw(camera: Omit<Camera, 'lens'> & { lens?: number }) {
  stage.camera(camera);
  await stage.ready();
  stage.draw();
}

/** Eight small pictures from all sides with their numbers. */
async function sheet(job: Job) {
  const { subject, between } = await look(job);
  const [width, height] = job.size;
  const [w, columns] = width > height ? [480, 4] : [270, 8];
  const h = Math.round((w * height) / width);
  const pen = Object.assign(document.createElement('canvas'), { width: w * columns, height: (h * 8) / columns }).getContext('2d')!;
  scene.resize(w, h);
  const shots: Shot[] = [];
  for (let i = 0; i < 8; i++) {
    const shot = angle({ ...job, view: `${job.view ?? ''} ${i + 1}` }, subject, between);
    shots.push(shot);
    if (!i) {
      stage.camera(shot);
      await stage.ready();
      stage.step(job.after);
    }
    pass(shot, job.size, 3);
    await draw(shot);
    const [x, y] = [(i % columns) * w, Math.floor(i / columns) * h];
    pen.drawImage(canvas, x, y, w, h);
    label(pen, String(i + 1), x, y);
  }
  return { picture: pen.canvas.toDataURL('image/jpeg', 0.85), said: shots.flatMap(({ said }, i) => said.map(text => `${i + 1}: ${text}`)) };
}

/** Takes the picture and gives it back as a data: address, with the camera it was taken by and what had to be changed for a clear view. `sorry` is why there is no such picture: the city itself is all right. */
async function shoot(job: Job) {
  const { at, lens, date, hour, weather, year, after, size, out = '' } = job;
  scene.resize(...size);
  stage.moment({ date, hour, weather, year });
  let shot: Partial<Shot> & Omit<Camera, 'lens'>;
  try {
    if (job.around) return await sheet(job);
    const seen = job.camera || !job.subject ? null : await look(job);
    const [x, z, cx, cy, cz] = typeof at === 'string' ? [] : at;
    shot = job.camera ?? (seen ? angle(job, seen.subject, seen.between) : { from: { x: cx, y: cy, z: cz }, to: { x, y: 0, z }, lens });
  } catch (error) {
    if (error instanceof Sorry) return { sorry: error.message };
    throw error;
  }
  const camera = { from: shot.from, to: shot.to, lens: shot.lens };
  stage.camera(camera);
  await stage.ready();
  stage.step(after);
  // A camera that was given as numbers, or used before, is not to wait: it has to give the same picture.
  const { waited, said } = shot.said ? pass(camera as Camera, size, 10) : { waited: 0, said: [] };
  // Those who have come into the streets bring models of their own.
  await draw(camera);
  // At once: the browser keeps the picture only until this turn is over.
  const picture = canvas.toDataURL(out.endsWith('.png') ? 'image/png' : 'image/jpeg', 0.88);
  return { picture, camera, after: after + waited, said: [...(shot.said ?? []), ...said], ...(job.was ? await compare(job.was, picture) : {}) };
}
Object.assign(window, { shoot, stage });
