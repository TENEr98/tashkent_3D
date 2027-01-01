import { useEffect, useRef, useState } from 'react';
import { type Stop, TOURS } from '../../../entities/tour/index.ts';
import './guide.css';

/** Tours for visitors and lessons for schools: a list, then one stop after another. */
export function Guide({ kind, onStop, onView, onClose }: { kind: 'tour' | 'lesson'; onStop(stop: Stop | null): void; onView(view: string): void; onClose(): void }) {
  const [id, setId] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [speaking, setSpeaking] = useState(false);
  const [close, setClose] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const verdict = useRef<HTMLParagraphElement>(null);

  const tour = TOURS.find(t => t.id === id && t.kind === kind);
  const stop = tour?.stops[index];
  const question = stop?.question;
  const answer = answers[index];

  useEffect(() => {
    if (tour) return () => onStop(null);
  }, [tour]);
  useEffect(() => {
    if (answer !== undefined) verdict.current?.scrollIntoView({ block: 'nearest' });
  }, [answer]);
  useEffect(() => {
    setClose(false);
    if (stop) onStop(stop);
    // The buttons change under the reader, so focus goes to the new heading.
    heading.current?.focus();
    return () => {
      setSpeaking(false);
      window.speechSynthesis?.cancel();
    };
  }, [tour, stop]);

  function start(next: string | null) {
    setId(next);
    setIndex(0);
    setAnswers({});
  }
  function look() {
    if (close) onStop(stop!);
    else onView(stop!.detail!.view);
    setClose(!close);
    setSpeaking(false);
    window.speechSynthesis?.cancel();
  }
  function speak() {
    speechSynthesis.cancel();
    if (speaking) return setSpeaking(false);
    setSpeaking(true);
    // Chrome cuts long texts off, so every sentence is its own utterance.
    const parts = (close ? stop!.detail!.text : stop!.text).split(/(?<=[.!?]) /).map(sentence => new SpeechSynthesisUtterance(sentence));
    for (const part of parts) {
      part.lang = 'ru-RU';
      speechSynthesis.speak(part);
    }
    parts.at(-1)!.onend = parts.at(-1)!.onerror = () => setSpeaking(false);
  }

  const name = kind === 'tour' ? 'Прогулки' : 'Уроки';
  const questions = tour?.stops.filter(s => s.question).length ?? 0;
  const score = tour?.stops.filter((s, i) => s.question && s.question.right === answers[i]).length ?? 0;
  const last = tour && index === tour.stops.length - 1;
  return (
    <section className="guide" aria-label={name}>
      <button className="close" onClick={onClose} aria-label={kind === 'tour' ? 'Закрыть прогулки' : 'Закрыть уроки'}>×</button>
      {!tour ? (
        <>
          <h2 ref={heading} tabIndex={-1}>{name}</h2>
          <ul>
            {TOURS.filter(t => t.kind === kind).map(t => (
              <li key={t.id}>
                <button onClick={() => start(t.id)}><b>{t.title}</b><br /><small>{t.about} Остановок: {t.stops.length}</small></button>
              </li>
            ))}
          </ul>
        </>
      ) : !stop ? (
        <>
          <h2 ref={heading} tabIndex={-1}>Верных ответов: {score} из {questions}</h2>
          <p>{score === questions ? 'Отлично, всё верно!' : 'Можно вернуться и посмотреть объяснения или пройти урок ещё раз.'}</p>
          <div className="guide-nav">
            <button onClick={() => setIndex(index - 1)}>Назад</button>
            <button onClick={() => start(tour.id)}>Ещё раз</button>
            <button onClick={() => start(null)}>К списку</button>
          </div>
        </>
      ) : (
        <>
          <p><small>{tour.title} · {index + 1} из {tour.stops.length}</small></p>
          <h2 ref={heading} tabIndex={-1}>{stop.title}</h2>
          <p>{stop.text}</p>
          {stop.detail && (
            <>
              <button className="guide-speak" onClick={look}>{close ? 'Вернуться к общему виду' : stop.detail.button ?? 'Рассмотреть вблизи'}</button>
              <p role="status">{close && stop.detail.text}</p>
            </>
          )}
          {'speechSynthesis' in window && <button className="guide-speak" onClick={speak}>{speaking ? 'Остановить чтение' : 'Прочитать вслух'}</button>}
          {question && (
            <div className="guide-question" role="group" aria-label="Вопрос">
              <p><b>{question.ask}</b></p>
              {question.options.map((option, i) => (
                // aria-disabled, not disabled: a disabled button would lose the keyboard focus.
                <button
                  key={option}
                  aria-pressed={answer === i}
                  aria-disabled={answer !== undefined}
                  className={answer === undefined ? undefined : i === question.right ? 'right' : answer === i ? 'wrong' : undefined}
                  onClick={() => answer === undefined && setAnswers({ ...answers, [index]: i })}
                >
                  {option}
                </button>
              ))}
              <p role="status" ref={verdict}>
                {answer !== undefined && <><b>{answer === question.right ? 'Верно.' : `Нет. Правильный ответ: ${question.options[question.right]}.`}</b> {question.why}</>}
              </p>
            </div>
          )}
          <div className="guide-nav">
            <button onClick={() => (index ? setIndex(index - 1) : start(null))}>{index ? 'Назад' : 'К списку'}</button>
            <button className="guide-next" onClick={() => (last && !questions ? start(null) : setIndex(index + 1))}>{!last ? 'Дальше' : questions ? 'Результат' : 'Закончить'}</button>
          </div>
        </>
      )}
    </section>
  );
}
