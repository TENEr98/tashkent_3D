import { useState } from 'react';
import { report, type TroubleKind } from '../model/trouble.ts';

const TEXTS: Record<TroubleKind, [what: string, todo: string]> = {
  network: ['Часть города не загрузилась.', 'Проверьте интернет и нажмите «Повторить».'],
  graphics: ['Видеокарта отключилась или браузеру не хватило памяти.', 'Закройте лишние вкладки и программы, потом нажмите «Повторить».'],
  webgl: ['Браузер не смог включить 3D.', 'Включите аппаратное ускорение в настройках браузера или откройте сайт в другом браузере.'],
};

function videoCard() {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return '';
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return name;
}

/** `keep` puts away the view and the hour before the page is loaded anew. */
export function Trouble({ kind, error, keep, onClose }: { kind: TroubleKind; error: unknown; keep(): void; onClose(): void }) {
  const [note, setNote] = useState('');
  const [text, setText] = useState('');

  async function again() {
    // Loading the page anew without a connection would leave the browser's own blank page in place of the city.
    const there = await fetch(`${import.meta.env.BASE_URL}city/index.json`, { cache: 'no-store' }).then(res => res.ok, () => false);
    if (!there) return setNote('Связи с сайтом всё ещё нет.');
    keep();
    location.reload();
  }
  async function copy() {
    const said = report({ kind, error, browser: navigator.userAgent, screen: [innerWidth, innerHeight, devicePixelRatio], card: videoCard(), time: new Date() });
    try {
      await navigator.clipboard.writeText(said);
      setNote('Отчёт скопирован. Он никуда не отправлен: вставьте его в письмо или задачу сами.');
    } catch {
      setText(said);
      setNote('Скопируйте текст отчёта сами.');
    }
  }
  const [what, todo] = TEXTS[kind];
  return (
    <div className="problem trouble" role="alert">
      <p><b>{what}</b> {todo}</p>
      <button autoFocus onClick={again}>Повторить</button>
      <button onClick={copy}>Скопировать отчёт</button>
      {kind !== 'webgl' && <button onClick={onClose}>Закрыть</button>}
      {note && <p>{note}</p>}
      {text && <textarea readOnly rows={7} value={text} aria-label="Отчёт о сбое" onFocus={e => e.target.select()} />}
    </div>
  );
}
