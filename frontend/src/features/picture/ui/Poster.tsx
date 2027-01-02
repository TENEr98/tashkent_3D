import { useEffect, useMemo, useState } from 'react';
import type { CityScene } from '../../../../../engine/scene.ts';
import { type District, districtOf } from '../../../../../engine/ground/where.ts';
import { CREDIT, recolour, STYLES } from '../model/photo.ts';
import { type Format, layout, pdfOf, pointsOf } from '../model/poster.ts';
import '../../../shared/ui/panel.css';

const base = import.meta.env.BASE_URL;
const json = (file: string) => fetch(`${base}city/${file}.json`).then(res => (res.ok ? res.json() : Promise.reject(new Error(`${file}: HTTP ${res.status}`))));
const TITLE = 40;

const canvasOf = (width: number, height: number) => {
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  return [canvas, canvas.getContext('2d')!] as const;
};
const save = (blob: Blob, name: string) => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
};

/** The sheet: the photograph on top in the chosen colours, then the names of the district and the words of the visitor, then the sources. */
function compose(photo: HTMLCanvasElement, format: Format, style: string, district: District, title: string) {
  const L = layout(format, style);
  const [canvas, c] = canvasOf(L.width, L.height);
  c.fillStyle = L.paper;
  c.fillRect(0, 0, L.width, L.height);
  c.drawImage(photo, 0, 0, L.width, L.photo);
  const colours = STYLES.find(s => s[0] === style)![2];
  if (colours) {
    const dots = c.getImageData(0, 0, L.width, L.photo);
    recolour(dots.data, colours);
    c.putImageData(dots, 0, 0);
  }
  c.fillStyle = L.ink;
  c.textAlign = 'left';
  c.textBaseline = 'top';
  let y = L.photo + L.margin;
  c.font = `700 ${L.district}px system-ui, sans-serif`;
  c.fillText(district.name, L.margin, y, L.width - L.margin * 2);
  y += L.district * 1.3;
  c.font = `500 ${L.second}px system-ui, sans-serif`;
  c.fillText(district.uz, L.margin, y, L.width - L.margin * 2);
  y += L.second * 1.8;
  if (title.trim()) {
    c.font = `600 ${L.second}px system-ui, sans-serif`;
    c.fillText(title.trim().slice(0, TITLE), L.margin, y, L.width - L.margin * 2);
  }
  c.font = `400 ${L.small}px system-ui, sans-serif`;
  c.fillText(CREDIT, L.margin, L.height - L.margin - L.small, L.width - L.margin * 2);
  return canvas;
}

/** The district poster: the view the visitor has chosen, in one of the four styles, as PNG or as a PDF sheet. */
export default function Poster({ scene, onClose }: { scene: CityScene; onClose(): void }) {
  const [districts, setDistricts] = useState<District[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [format, setFormat] = useState<Format>('A4');
  const [style, setStyle] = useState('plain');
  const [id, setId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [made, setMade] = useState<{ canvas: HTMLCanvasElement; jpeg: Blob; url: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    json('districts').then(list => {
      setDistricts(list);
      // The district the view looks at is the one offered first.
      const [x, z] = scene.view().split(',').map(Number);
      setId(districtOf(list, x, z)?.id ?? list[0].id);
    }, error => {
      console.error(error);
      setFailed(true);
    });
  }, [scene]);
  useEffect(() => () => { if (made) URL.revokeObjectURL(made.url); }, [made]);

  const district = useMemo(() => districts?.find(d => d.id === id) ?? null, [districts, id]);

  async function make() {
    if (!district) return;
    setBusy(true);
    // Pictures in a browser are made one at a time: a few hundred megabytes is the most a phone can spare.
    await new Promise(done => setTimeout(done, 30));
    const L = layout(format, style);
    const { whole } = scene.photograph(L.width, L.photo, false);
    const canvas = compose(whole, format, style, district, title);
    const jpeg = await new Promise<Blob>((done, fail) => canvas.toBlob(b => (b ? done(b) : fail(new Error('no picture'))), 'image/jpeg', 0.92));
    setMade({ canvas, jpeg, url: URL.createObjectURL(jpeg) });
    setBusy(false);
  }
  async function pdf() {
    if (!made || !district) return;
    const [w, h] = pointsOf(format);
    const bytes = pdfOf(new Uint8Array(await made.jpeg.arrayBuffer()), w, h);
    save(new Blob([bytes], { type: 'application/pdf' }), `rayon-${district.id}-${format}.pdf`);
  }
  function png() {
    if (!made || !district) return;
    made.canvas.toBlob(b => b && save(b, `rayon-${district.id}-${format}.png`), 'image/png');
  }

  return (
    <section className="history tool poster" aria-label="Плакат района">
      <button className="close" onClick={onClose} aria-label="Закрыть плакат">×</button>
      <h2>Плакат района</h2>
      {failed && <p role="alert">Районы не загрузились. Откройте плакат ещё раз позже.</p>}
      {!districts && !failed && <p role="status">Загружаем районы…</p>}
      {districts && (
        <>
          <p>Поставьте город так, как хотите, и нажмите «Снять». Ниже — лист, который можно сохранить.</p>
          <label>
            Район
            <select value={id ?? ''} onChange={e => setId(e.target.value)}>
              {districts.map(d => <option key={d.id} value={d.id}>{d.name} · {d.uz}</option>)}
            </select>
          </label>
          <label>
            Своё название (до {TITLE} знаков)
            <input value={title} maxLength={TITLE} onChange={e => setTitle(e.target.value)} />
          </label>
          <div className="row" role="group" aria-label="Стиль">
            {STYLES.map(([key, name]) => <button key={key} aria-pressed={style === key} onClick={() => setStyle(key)}>{name}</button>)}
          </div>
          <div className="row" role="group" aria-label="Формат листа">
            {(['A4', 'A3'] as const).map(f => <button key={f} aria-pressed={format === f} onClick={() => setFormat(f)}>{f}</button>)}
          </div>
          <button onClick={make} disabled={busy}>{busy ? 'Снимаем…' : 'Снять'}</button>
          {made && (
            <>
              <img className="poster-preview" src={made.url} alt={`Плакат района ${district?.name}, ${format}`} />
              <div className="row">
                <button onClick={png}>Сохранить PNG</button>
                <button onClick={pdf}>Сохранить PDF</button>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
