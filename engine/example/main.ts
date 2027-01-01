// The smallest city: describe it, open it, give it a place on the page. Run `npm run dev` and look at /engine/example/.
import { CityScene, open } from '../index.ts';
import { town } from './town.ts';

open(town);
const scene = new CityScene(document.getElementById('city')!, { onError: () => alert('Городок не открылся, причина в консоли браузера.') });

const on = (id: string, act: () => void) => document.getElementById(id)!.addEventListener('click', act);
on('walk', () => scene.enter('walk'));
on('drive', () => scene.enter('drive', { model: 'nexia', colour: '#f4f4f2' }));
on('fly', () => scene.leave());
const hour = document.getElementById('hour') as HTMLInputElement;
const show = () => scene.setMoment('2026-06-15', Number(hour.value), null);
hour.addEventListener('input', show);
show();
