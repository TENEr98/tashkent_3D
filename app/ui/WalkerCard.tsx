import type { WalkerView } from '../../engine/scene.ts';
import { metres } from './tools.ts';

export function WalkerCard({ walker: { role, text, left, name }, onClose }: { walker: WalkerView; onClose(): void }) {
  return (
    <aside className="card" aria-label="Выбранный прохожий">
      <button className="close" onClick={onClose} aria-label="Закрыть">×</button>
      <h2>{role}</h2>
      <dl>
        <dt>Сейчас</dt><dd>{text}{left >= 10 && `, осталось ${metres(left)}`}</dd>
        {name && <><dt>{left ? 'Куда' : 'Где'}</dt><dd>{name}</dd></>}
      </dl>
      <p>Прохожий придуман, его путь идёт по настоящим улицам.</p>
    </aside>
  );
}
