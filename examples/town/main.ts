// The smallest city: describe it, open it, give it a place on the page. Run `npm run dev` and look at /examples/town/.
import { CityScene, open } from '../../engine/index.ts';
import { files, tower } from './town.ts';

open({
  name: 'Городок',
  at: { lat: 43, lon: 44, zone: 3 },
  // Any source will do: files made from a map, a server, or, as here, a few objects made on the spot.
  load: async <T>(file: string) => files[file] as T,
  landmarks: [tower],
});

const scene = new CityScene(document.getElementById('city')!, { onError: () => alert('Городок не открылся, причина в консоли браузера.') });

const on = (id: string, act: () => void) => document.getElementById(id)!.addEventListener('click', act);
on('walk', () => scene.enter('walk'));
on('drive', () => scene.enter('drive', '#f4f4f2'));
on('fly', () => scene.leave());
const hour = document.getElementById('hour') as HTMLInputElement;
const show = () => scene.setMoment('2026-06-15', Number(hour.value), null);
hour.addEventListener('input', show);
show();
