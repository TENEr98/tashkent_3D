import { useEffect, useRef, useState } from 'react';
import { open } from '../../../../../engine/city.ts';
import { CityScene } from '../../../../../engine/scene.ts';
import '../../../../tashkent/community.ts';
import { tashkent } from '../../../../tashkent/index.ts';

const base = import.meta.env.BASE_URL;

/** One view of the city inside a page of someone else. The page keeps its scrolling until the visitor takes the city. */
export default function EmbedCity({ view }: { view: string }) {
  const box = useRef<HTMLDivElement>(null);
  const grab = useRef<HTMLButtonElement>(null);
  const [active, setActive] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    open(tashkent);
    let scene: CityScene | undefined;
    try {
      scene = new CityScene(box.current!, { onError: () => setFailed(true) });
      if (view) scene.restore(view);
    } catch (error) {
      console.error(error);
      setFailed(true);
    }
    return () => scene?.dispose();
    // The view is read once: the city follows the visitor from here on.
  }, []);

  // A click or a touch outside the city, or Escape, gives the scrolling of the page back.
  useEffect(() => {
    if (!active) return;
    const outside = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setActive(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      grab.current?.focus();
      setActive(false);
    };
    // A click on the page around the frame never reaches this document: the frame loses focus instead.
    const leave = () => setActive(false);
    addEventListener('pointerdown', outside);
    addEventListener('keydown', escape);
    addEventListener('blur', leave);
    return () => {
      removeEventListener('pointerdown', outside);
      removeEventListener('keydown', escape);
      removeEventListener('blur', leave);
    };
  }, [active]);

  return (
    <section className="embed-city" aria-label="Живой Ташкент: город">
      <div ref={box} className={active ? 'embed-canvas on' : 'embed-canvas'} />
      {!active && !failed && (
        <button ref={grab} className="embed-grab" onClick={() => setActive(true)}>Нажмите, чтобы двигать</button>
      )}
      {active && <p className="embed-hint">Esc или нажатие вне города вернёт прокрутку страницы</p>}
      {failed && <p className="embed-status" role="alert">Город не загрузился. Попробуйте открыть его полностью.</p>}
      <p className="embed-bar">
        <a href={`${base}#${view}`} target="_blank" rel="noreferrer">Открыть полностью</a>
        <span>
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a>{' '}
          <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>{' '}
          <a href={`${base}credits.html`} target="_blank" rel="noreferrer">Авторы моделей</a>
        </span>
      </p>
    </section>
  );
}
