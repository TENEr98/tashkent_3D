import type { MetroStop } from '../../../../../engine/scene.ts';
import type { Handlers } from '../../../shared/lib/actions.ts';
import { Card } from '../../../shared/ui/Card.tsx';

/** A station clicked on the map of the metro. */
export function StationCard({ stop, on, onClose }: { stop: MetroStop; on: Handlers; onClose(): void }) {
  return (
    <Card label="Выбранная станция" title={`Станция «${stop.name}»`} kind="station" on={on} onClose={onClose} facts={[['Линия', stop.line]]}>
      <p>Название и место станции взяты из OpenStreetMap.</p>
    </Card>
  );
}
