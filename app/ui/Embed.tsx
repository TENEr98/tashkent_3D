import { lazy, Suspense, useState } from 'react';
import './embed.css';

// The city itself comes only after the visitor asks for it: until then this page is a picture and a button.
const Live = lazy(() => import('./EmbedCity.tsx'));
const base = import.meta.env.BASE_URL;

/** The page inside someone else's frame: a cover first, then the city of one view. */
export default function Embed() {
  const [live, setLive] = useState(false);
  const view = decodeURIComponent(location.hash.slice(1));
  if (live) {
    return (
      <Suspense fallback={<p className="embed-status" role="status">Строим город…</p>}>
        <Live view={view} />
      </Suspense>
    );
  }
  return (
    <main className="embed-cover">
      <img src={`${base}cover.jpg`} alt="" />
      <div>
        <h1>Живой Ташкент</h1>
        <p>Трёхмерная модель города: дома, улицы, метро.</p>
        <button onClick={() => setLive(true)}>Показать город</button>
      </div>
    </main>
  );
}
