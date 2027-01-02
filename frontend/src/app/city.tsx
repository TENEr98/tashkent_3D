import { createRoot } from 'react-dom/client';
import { open } from '../../../engine/city.ts';
import '../../tashkent/community.ts';
import { tashkent } from '../../tashkent/index.ts';
import { CityPage } from '../pages/city/index.ts';
import { register } from '../features/offline/index.ts';

open(tashkent);
if (import.meta.env.PROD) register();
createRoot(document.getElementById('root')!).render(
  // No StrictMode: it mounts everything twice in development, and here that is a whole city.
  <CityPage />,
);
