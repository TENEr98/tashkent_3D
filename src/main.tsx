import { createRoot } from 'react-dom/client';
import '../tashkent/community.ts';
import { App } from './App.tsx';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  // No StrictMode: it mounts everything twice in development, and here that is a whole city.
  <App />,
);
