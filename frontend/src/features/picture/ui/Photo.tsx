import { useEffect, useRef, useState } from 'react';
import type { CityScene } from '../../../../../engine/scene.ts';
import { cityNow } from '../../../../../engine/sky/sun.ts';
import type { Asked } from '../../../shared/lib/asked.ts';
import { CREDIT, fovOf, mmOf, photoSize, recolour, STYLES, svgColours, transparency, words } from '../model/photo.ts';

const canvasOf = (width: number, height: number) => {
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  return [canvas, canvas.getContext('2d', { willReadFrequently: true })!] as const;
};

/** Halved again and again and stretched back: soft, and needs no ctx.filter, which Safari lacks. */
function soften(source: HTMLCanvasElement, halvings: number) {
  let small = source;
  for (let i = 0; i < halvings; i++) {
    const [next, c] = canvasOf(Math.max(1, small.width >> 1), Math.max(1, small.height >> 1));
    c.drawImage(small, 0, 0, next.width, next.height);
    small = next;
  }
  // Back up the same way, or the squares of the smallest would show.
  while (small.width * 2 < source.width) {
    const [next, c] = canvasOf(small.width * 2, small.height * 2);
    c.drawImage(small, 0, 0, next.width, next.height);
    small = next;
  }
  return small;
}

/** The finished picture: the world behind softened, the colours of the style, the words at the bottom. */
function develop(scene: CityScene, blur: number, style: string, caption: string) {
  const [width, height] = photoSize(innerWidth, innerHeight, matchMedia('(pointer: coarse)').matches);
  const { whole, front } = scene.photograph(width, height, blur > 0);
  const [picture, c] = canvasOf(width, height);
  c.drawImage(front ? soften(whole, blur) : whole, 0, 0, width, height);
  if (front) {
    const [black, white] = front.map(f => f.getContext('2d')!.getImageData(0, 0, width, height));
    transparency(black.data, white.data);
    front[0].getContext('2d')!.putImageData(black, 0, 0);
    c.drawImage(front[0], 0, 0);
  }
  const colours = STYLES.find(s => s[0] === style)![2];
  if (colours) {
    const dots = c.getImageData(0, 0, width, height);
    recolour(dots.data, colours);
    c.putImageData(dots, 0, 0);
  }
  const small = Math.round(Math.min(width, height) / 55);
  const write = (text: string, size: number, y: number) => {
    c.font = `600 ${size}px system-ui, sans-serif`;
    c.fillText(text, width / 2, y, width - size * 2);
  };
  Object.assign(c, { textAlign: 'center', fillStyle: '#fff', shadowColor: '#000c', shadowBlur: small / 2 });
  write(CREDIT, small, height - small);
  if (words(caption)) write(words(caption), small * 3, height - small * 3.4);
  return picture;
}

/** The buttons of the city are gone; a narrow panel makes a photograph of it. Leaving gives back the hour, the view and the lens. */
export default function Photo({ scene, date, hour, onMoment, onClose }: { scene: CityScene; date: string; hour: number; onMoment(asked: Asked | null): void; onClose(): void }) {
  const [before] = useState(() => {
    const now = cityNow();
    return { view: scene.view(), fov: scene.fov, date, hour, live: date === now.date && Math.abs(hour - now.hour) < 0.05 };
  });
  const [lens, setLens] = useState(() => Math.min(135, Math.max(24, mmOf(scene.fov))));
  const [blur, setBlur] = useState(0);
  const [style, setStyle] = useState('plain');
  const [caption, setCaption] = useState('');
  const [shot, setShot] = useState<{ url: string; file: File } | null>(null);
  const [failed, setFailed] = useState(false);
  const timed = useRef(false);

  useEffect(() => {
    scene.fov = fovOf(lens);
  }, [scene, lens]);
  useEffect(() => {
    const colours = STYLES.find(s => s[0] === style)![2];
    const canvas = document.querySelector<HTMLElement>('.city canvas');
    if (canvas) canvas.style.filter = colours ? 'url(#photo-style)' : '';
    return () => void (canvas && (canvas.style.filter = ''));
  }, [style]);
  useEffect(() => () => void (shot && URL.revokeObjectURL(shot.url)), [shot]);

  function exit() {
    scene.fov = before.fov;
    scene.restore(before.view);
    if (timed.current) onMoment(before.live ? null : { date: before.date, hour: before.hour });
    onClose();
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && (shot ? setShot(null) : exit());
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  });

  function take() {
    setFailed(false);
    develop(scene, blur, style, caption).toBlob(blob => {
      if (!blob) return setFailed(true);
      setShot({ url: URL.createObjectURL(blob), file: new File([blob], `tashkent-${date}.png`, { type: 'image/png' }) });
    }, 'image/png');
  }
  // A phone keeps photographs in the gallery, which only its own sheet reaches.
  const sheet = shot && matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [shot.file] });
  const colours = STYLES.find(s => s[0] === style)![2];

  return (
    <section className="photo" aria-label="Фоторежим">
      {colours && (
        <svg width="0" height="0" aria-hidden="true">
          <filter id="photo-style" colorInterpolationFilters="sRGB"><feColorMatrix type="matrix" values={svgColours(colours)} /></filter>
        </svg>
      )}
      {shot ? (
        <>
          <img src={shot.url} alt="Готовый снимок города" />
          <div className="row">
            {sheet
              ? <button autoFocus onClick={() => navigator.share({ files: [shot.file] }).catch(() => {})}>Поделиться или сохранить</button>
              : <a href={shot.url} download={shot.file.name}>Скачать PNG</a>}
            <button onClick={() => setShot(null)}>Ещё снимок</button>
          </div>
        </>
      ) : (
        <>
          <label>Объектив {lens} мм<input type="range" min={24} max={135} value={lens} onChange={e => setLens(e.target.valueAsNumber)} /></label>
          <label>Размытие фона{blur ? `: ${blur} из 4, видно на снимке` : ': нет'}<input type="range" min={0} max={4} value={blur} onChange={e => setBlur(e.target.valueAsNumber)} /></label>
          <label>Время суток<input type="range" min={0} max={23.75} step={0.25} value={hour} onChange={e => { timed.current = true; onMoment({ date, hour: e.target.valueAsNumber }); }} /></label>
          <div className="row" role="group" aria-label="Стиль">
            {STYLES.map(([id, name]) => <button key={id} aria-pressed={id === style} onClick={() => setStyle(id)}>{name}</button>)}
          </div>
          <input type="text" aria-label="Подпись для открытки" placeholder="Подпись для открытки" maxLength={60} value={caption} onChange={e => setCaption(e.target.value)} />
          {failed && <p role="alert">Снимок не получился: браузеру не хватило памяти.</p>}
        </>
      )}
      <div className="row">
        {!shot && <button autoFocus onClick={take}>Снять</button>}
        <button onClick={exit}>Выйти</button>
      </div>
    </section>
  );
}
