import type { Park } from '../../../../../engine/ground/parks-layout.ts';
import type { Handlers } from '../../../shared/lib/actions.ts';
import { Card } from '../../../shared/ui/Card.tsx';
import { Mistake } from '../../../shared/ui/Mistake.tsx';

const KIND = { park: 'Парк', fun: 'Парк с аттракционами', water: 'Аквапарк', zoo: 'Зоопарк', beach: 'Пляж' };

export function ParkCard({ park, at, on, onClose }: { park: Park; at: { x: number; z: number }; on: Handlers; onClose(): void }) {
  return (
    <Card label="Выбранный парк" title={park.n} kind="park" on={on} onClose={onClose} facts={[['Что это', KIND[park.k]]]}>
      {park.f?.map(f => <p key={f}>{f}</p>)}
      <Mistake name={park.n} at={at} />
    </Card>
  );
}
