import type { CityScene } from '../../../../engine/scene.ts';
import type { Fix } from '../../../../tools/site/fixes.ts';
import list from '../model/fixes.json';
import '../../../shared/ui/panel.css';

// The file is written by a script, so it is empty until the first fix: its type is the script's.
const fixes: Fix[] = list;
const NEW_MISTAKE = 'https://github.com/TENEr98/tashkent_3D/issues/new?template=mistake.yml';
const day = (date: string) => new Date(date).toLocaleDateString('ru', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** What was put right after residents wrote in: each fix shows its place and its issue. */
export default function Fixes({ scene, onClose }: { scene: CityScene; onClose(): void }) {
  return (
    <section className="history tool fixes" aria-label="Что исправили благодаря вам">
      <button className="close" onClick={onClose} aria-label="Закрыть">×</button>
      <h2>Что исправили благодаря вам</h2>
      {fixes.length === 0 ? (
        <>
          <p>Пока пусто. Расскажите, что в городе не так, и первая запись будет вашей.</p>
          <p><a className="button" href={NEW_MISTAKE} target="_blank" rel="noreferrer">Сообщить об ошибке</a></p>
        </>
      ) : (
        <ol>
          {fixes.map(fix => (
            <li key={fix.issue}>
              <time dateTime={fix.date}>{day(fix.date)}</time>
              <p>{fix.what}</p>
              <div className="row">
                <button onClick={() => scene.restore(fix.view)}>Показать место</button>
                <a href={fix.issue} target="_blank" rel="noreferrer">Задача на GitHub</a>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
