import { useEffect, useMemo, useRef, useState } from 'react';
import type { CityScene } from '../../../../../engine/scene.ts';
import { cityNow } from '../../../../../engine/sky/sun.ts';
import { answers, type Riddle, riddleOf, riddles, shareText, streak } from '../model/riddle.ts';
import '../../../shared/ui/panel.css';

const KEY = 'riddle';
const TRIES = 3;
/** What is kept for each day: the place that was asked, how many tries it took, and whether it was guessed. */
type Played = { name: string; tries: number; won: boolean };
const json = (file: string) => fetch(`${import.meta.env.BASE_URL}city/${file}.json`).then(res => (res.ok ? res.json() : Promise.reject(new Error(`${file}: HTTP ${res.status}`))));

/** The riddle of the city's day: one place to guess from four names, three tries, then the streak and a way to share. */
export default function Riddle({ scene, onClose }: { scene: CityScene; onClose(): void }) {
  const today = cityNow().date;
  const [all, setAll] = useState<Riddle[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [played, setPlayed] = useState<Record<string, Played>>(() => JSON.parse(localStorage.getItem(KEY) ?? '{}'));
  const [wrong, setWrong] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let stale = false;
    Promise.all([json('search'), json('parks'), json('transport')]).then(([names, parks, transport]) => {
      if (!stale) setAll(riddles(names, parks, transport));
    }, error => {
      console.error(error);
      if (!stale) setFailed(true);
    });
    return () => {
      stale = true;
    };
  }, []);

  const riddle = useMemo(() => (all ? riddleOf(today, all) : null), [all, today]);
  const options = useMemo(() => (all && riddle ? answers(all, riddle, today) : []), [all, riddle, today]);
  const done = played[today];
  useEffect(() => {
    if (riddle) scene.restore(riddle.view);
  }, [scene, riddle]);
  useEffect(() => heading.current?.focus(), [riddle]);

  function finish(result: Played) {
    const next = { ...played, [today]: result };
    localStorage.setItem(KEY, JSON.stringify(next));
    setPlayed(next);
  }
  function guess(name: string) {
    if (!riddle || done) return;
    if (name === riddle.name) return finish({ name: riddle.name, tries: wrong.length + 1, won: true });
    const more = [...wrong, name];
    setWrong(more);
    if (more.length === TRIES) finish({ name: riddle.name, tries: TRIES, won: false });
  }
  async function share() {
    const text = shareText(today, done.won ? done.tries : 0, streak(Object.keys(played), today));
    try {
      if (navigator.share) return await navigator.share({ title: 'Живой Ташкент', text });
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      // Closing the share sheet is not a failure.
      if (!(error instanceof DOMException && error.name === 'AbortError')) console.error(error);
    }
  }

  return (
    <section className="history tool riddle" aria-label="Загадка дня">
      <button className="close" onClick={onClose} aria-label="Закрыть загадку">×</button>
      <h2 ref={heading} tabIndex={-1}>Загадка дня</h2>
      {failed && <p role="alert">Данные не загрузились. Откройте загадку ещё раз позже.</p>}
      {!all && !failed && <p role="status">Выбираем место…</p>}
      {riddle && !done && (
        <>
          <p>Камера показала место. Какое это?</p>
          <p role="status">Попытка {wrong.length + 1} из {TRIES}</p>
          <div className="riddle-options" role="group" aria-label="Варианты ответа">
            {options.map(name => (
              <button key={name} disabled={wrong.includes(name)} onClick={() => guess(name)}>{name}</button>
            ))}
          </div>
        </>
      )}
      {riddle && done && (
        <>
          <p role="status">{done.won ? `Угадали с ${done.tries}-й попытки.` : 'В этот раз не угадали.'} Это «{done.name}».</p>
          <p>Серия дней: {streak(Object.keys(played), today)}. Новая загадка завтра.</p>
          <button onClick={share}>{copied ? 'Ссылка скопирована' : 'Поделиться'}</button>
        </>
      )}
    </section>
  );
}
