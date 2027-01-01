import { createRoot } from 'react-dom/client';
import { open } from '../engine/city.ts';
import '../tashkent/community.ts';
import { tashkent } from '../tashkent/index.ts';
import { App } from './App.tsx';
import { register } from './ui/offline.ts';

open(tashkent);
if (import.meta.env.PROD) register();
createRoot(document.getElementById('root')!).render(
  // No StrictMode: it mounts everything twice in development, and here that is a whole city.
  <App />,
);
