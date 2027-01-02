import { useEffect, useState } from 'react';
import type { CityScene } from '../../../../../engine/scene.ts';
import type { CityIndex } from '../../../../../engine/types.ts';
import { ask, LIMITS, loaded, type Stored, toKeep } from '../model/offline.ts';
import '../../../shared/ui/panel.css';

const mb = (bytes: number) => Math.round(bytes / 2 ** 20);

/** Keeping a district for a time without the network. */
export default function Offline({ scene, onClose }: { scene: CityScene; onClose(): void }) {
  const [stored, setStored] = useState<Stored | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const there = !!navigator.serviceWorker?.controller;
  useEffect(() => {
    if (there) void ask({ type: 'state' }).then(setStored);
  }, [there]);

  async function save() {
    setBusy(true);
    setNote('Сохраняем…');
    try {
      const base = new URL(import.meta.env.BASE_URL, location.href).href;
      const index = (await (await fetch(`${base}city/index.json`)).json()) as CityIndex;
      const [x, z] = scene.view().split(',').map(Number);
      const result = await ask({ type: 'keep', urls: toKeep(base, index, x, z, loaded()) });
      setStored(result);
      setNote(result.failed ? 'Часть файлов не пришла: проверьте интернет и сохраните ещё раз.' : 'Район сохранён: километр вокруг середины экрана.');
    } catch (error) {
      console.error(error);
      setNote('Не получилось: проверьте интернет.');
    }
    setBusy(false);
  }

  return (
    <section className="history tool" aria-label="Без интернета">
      <button className="close" onClick={onClose} aria-label="Закрыть">×</button>
      <h2>Без интернета</h2>
      {!there ? <p>Сохранять можно на опубликованном сайте, после повторного открытия страницы.</p> : (
        <>
          <p>Места, где вы были, сохраняются сами. Самые давние уступают место новым.</p>
          <div className="row"><button onClick={save} disabled={busy}>Сохранить район</button></div>
          <p role="status">{note}</p>
          {stored && <p>Занято {mb(stored.used)} из {stored.limit} МБ.</p>}
          <label>Предел
            <select value={stored?.limit ?? 300} onChange={e => void ask({ type: 'limit', mb: Number(e.target.value) }).then(setStored)}>
              {LIMITS.map(v => <option key={v} value={v}>{v} МБ</option>)}
            </select>
          </label>
          <div className="row"><button onClick={() => void ask({ type: 'clear' }).then(s => { setStored(s); setNote('Сохранённое удалено.'); })}>Очистить</button></div>
          <p><small>Погода, стройки и маршруты, которые вы не открывали, без сети не появятся.</small></p>
        </>
      )}
    </section>
  );
}
