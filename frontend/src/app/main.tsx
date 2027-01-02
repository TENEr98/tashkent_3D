import { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';

// Each address loads only its own page: the embed and the list of models do not start the city, and the city does not load them.
const query = new URLSearchParams(location.search);
const page = query.has('embed') ? lazy(() => import('../pages/embed/ui/Embed.tsx')) : query.has('models') ? lazy(() => import('../pages/models/ui/Models.tsx')) : null;
if (page) {
  const Page = page;
  createRoot(document.getElementById('root')!).render(<Suspense><Page /></Suspense>);
} else {
  import('./city.tsx');
}
