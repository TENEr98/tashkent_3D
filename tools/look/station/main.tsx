import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { Station } from '../../../frontend/src/widgets/station/ui/Station.tsx';
import { open } from '../../../engine/city.ts';
import { tashkent } from '../../../frontend/tashkent/index.ts';

open(tashkent);

const root = createRoot(document.getElementById('root')!);
/** The same screen that the site opens, without the city around it. */
Object.assign(window, { enter: (name: string, line: string, colour: string, walked = false) => root.render(createElement(Station, { key: name, name, line, colour, walked, date: '2026-06-15', onClose() {} })) });
