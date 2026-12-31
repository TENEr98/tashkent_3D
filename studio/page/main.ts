// The city without buttons. It stands still until keeper.mjs calls shoot(order); with ?town it is the town of examples/town.
import { follow } from './clock.ts';
import type { Order } from '../order.ts';

// Loaded only now, when the page has the clock and the luck of the studio.
const { CityScene, open, Stage } = await import('../../engine/index.ts');
if (location.search === '?town') open((await import('../../examples/town/town.ts')).town);
else {
  await import('../../tashkent/community.ts');
  open((await import('../../tashkent/index.ts')).tashkent);
}

const box = document.getElementById('city')!;
const scene = new CityScene(box);
const stage = new Stage(scene);
follow(() => stage.now);

/** Takes the picture and gives it back as a data: address. A place without a camera of its own is seen from above. */
async function shoot({ at: [x, z, cx = x + 260, cy = 230, cz = z + 330], lens, date, hour, weather, year, after, size, out = '' }: Order) {
  scene.resize(...size);
  stage.camera({ from: { x: cx, y: cy, z: cz }, to: { x, y: 0, z }, lens });
  stage.moment({ date, hour, weather, year });
  await stage.ready();
  stage.step(after);
  // Those who have come into the streets bring models of their own.
  await stage.ready();
  stage.draw();
  // At once: the browser keeps the picture only until this turn is over.
  return box.querySelector('canvas')!.toDataURL(out.endsWith('.png') ? 'image/png' : 'image/jpeg', 0.88);
}
Object.assign(window, { shoot, stage });
