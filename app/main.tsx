import { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { open } from '../engine/city.ts';
import '../tashkent/community.ts';
import { tashkent } from '../tashkent/index.ts';
import { App } from './App.tsx';
import { register } from './ui/offline.ts';
import './styles.css';

open(tashkent);
if (import.meta.env.PROD) register();
// The list of models is a page of its own: the city under it is not even started.
const Models = lazy(() => import('./ui/Models.tsx'));
createRoot(document.getElementById('root')!).render(
  // No StrictMode: it mounts everything twice in development, and here that is a whole city.
  new URLSearchParams(location.search).has('models') ? <Suspense><Models /></Suspense> : <App />,
);
