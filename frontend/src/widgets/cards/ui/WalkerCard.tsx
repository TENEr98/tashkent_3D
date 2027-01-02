import type { WalkerView } from '../../../../../engine/scene.ts';
import type { Handlers } from '../../../shared/lib/actions.ts';
import { Card } from '../../../shared/ui/Card.tsx';
import { metres } from '../../../shared/lib/measures.ts';

export function WalkerCard({ walker: { role, text, left, name }, on, onClose }: { walker: WalkerView; on: Handlers; onClose(): void }) {
  return (
    <Card
      label="Выбранный прохожий" title={role} kind="walker" on={on} onClose={onClose}
      facts={[['Сейчас', `${text}${left >= 10 ? `, осталось ${metres(left)}` : ''}`], name && [left ? 'Куда' : 'Где', name]]}
    >
      <p>Прохожий придуман, его путь идёт по настоящим улицам.</p>
    </Card>
  );
}
