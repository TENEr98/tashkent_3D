import { useEffect, useRef, useState } from 'react';
import './seat.css';

/** What a host might tell over tea. All of it is in docs/customs.md with sources. */
const TALK = [
  'Рука у сердца: так здесь встречают гостя.',
  'Чай налили до половины. Это уважение: хозяин хочет подливать вам чаще.',
  'Вас посадили на почётное место: оно дальше всех от входа.',
  'Обувь осталась внизу, у топчана: на курпачу в ней не садятся.',
  'Кайтарма: первый чай три раза возвращают в чайник, чтобы он заварился.',
  'Лепёшку не режут, а ломают руками. И не кладут узором вниз.',
  'Пиалу подают правой рукой, а левую прикладывают к сердцу.',
  'В Ташкенте любят чёрный чай, хотя по стране чаще пьют зелёный.',
];

/** The guest sits on a topchan. There is nothing to do here but to look, so everything on the screen but the way out fades. */
export function Seat({ place, invited, onSip, onInvite, onRise }: { place?: string; invited: boolean; onSip(): void; onInvite(): Promise<'shared' | 'copied' | 'failed'>; onRise(): void }) {
  const [quiet, setQuiet] = useState(false);
  const [told, setTold] = useState(0);
  const [asked, setAsked] = useState('');
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const wake = () => {
      setQuiet(false);
      clearTimeout(timer);
      // Whoever goes by the keyboard must not lose the button they are on.
      timer = setTimeout(() => setQuiet(!box.current?.querySelector('.rest :focus-visible')), 3000);
    };
    wake();
    const signs = ['pointermove', 'pointerdown', 'keydown'] as const;
    for (const s of signs) addEventListener(s, wake);
    return () => {
      clearTimeout(timer);
      for (const s of signs) removeEventListener(s, wake);
    };
  }, []);
  useEffect(() => {
    document.body.classList.toggle('dreaming', quiet);
    return () => document.body.classList.remove('dreaming');
  }, [quiet]);
  useEffect(() => {
    const timer = setInterval(() => setTold(n => n + 1), 14_000);
    return () => clearInterval(timer);
  }, []);

  async function invite() {
    const how = await onInvite();
    setAsked(how === 'copied' ? 'Ссылка скопирована: отправьте её другу' : how === 'failed' ? 'Ссылка в адресной строке' : '');
    setTimeout(() => setAsked(''), 5000);
  }
  const line = Math.floor(told / 2);
  return (
    <div className={`seat${quiet ? ' quiet' : ''}`} ref={box}>
      {/* A story, then as long a silence. */}
      <p className="talk" role="status">{asked || (told % 2 === 0 && line < TALK.length ? <span key={line}>{line === 0 && invited ? `Вас ждали на чай${place ? `: ${place}` : ''}. ` : ''}{TALK[line]}</span> : '')}</p>
      <div className="seat-buttons">
        <div className="rest">
          <button onClick={onSip}>Глоток чая</button>
          <button onClick={invite}>Позвать на чай</button>
        </div>
        <button onClick={onRise}>Встать</button>
      </div>
    </div>
  );
}
