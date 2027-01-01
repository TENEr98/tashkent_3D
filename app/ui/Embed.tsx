import { lazy, Suspense, useRef, useState } from 'react';
import { embedCode } from './embed.ts';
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

/** In the menu of the city: the code to paste, and a button that copies it. */
export function EmbedCode({ view, onClose }: { view: string; onClose(): void }) {
  const code = embedCode(location.origin, view, 600, 400);
  const field = useRef<HTMLTextAreaElement>(null);
  const [state, setState] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setState('Код скопирован.');
    } catch {
      // No clipboard access: the code is selected, so it can be copied by hand.
      field.current?.select();
      setState('Выделите код и скопируйте его сами.');
    }
  }
  return (
    <section className="history tool embed-code" aria-label="Вставить на свой сайт">
      <button className="close" onClick={onClose} aria-label="Закрыть">×</button>
      <h2>Вставить на свой сайт</h2>
      <p>Вставьте этот код в страницу своего сайта. Город покажется, когда посетитель нажмёт на него.</p>
      <label>
        Код
        <textarea ref={field} readOnly rows={5} value={code} onFocus={e => e.currentTarget.select()} />
      </label>
      <button onClick={copy}>Скопировать</button>
      <p role="status">{state}</p>
    </section>
  );
}
