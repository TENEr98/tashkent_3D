import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { sourceOf } from '../../../../engine/models/assets.ts';
import type { About } from '../../../../tools/checks/models-list.ts';
import './models.css';

const DEEDS: Record<string, string> = {
  'CC0': 'https://creativecommons.org/publicdomain/zero/1.0/deed.ru',
  'CC BY': 'https://creativecommons.org/licenses/by/4.0/deed.ru',
  'CC BY-NC': 'https://creativecommons.org/licenses/by-nc/4.0/deed.ru',
  'MIT': 'https://github.com/microsoft/Microsoft-Rocketbox/blob/master/LICENSE.md',
};
const metres = (v: number) => v.toLocaleString('ru', { maximumFractionDigits: 2 });

/** One renderer for all the models: shows one at a time, turning, and says how big it is in the city. */
function stage(box: HTMLElement) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  box.append(renderer.domElement);
  const scene = new THREE.Scene();
  const maker = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  scene.environment = maker.fromScene(room, 0.04).texture;
  room.dispose();
  maker.dispose();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.01, 2000);
  const controls = new OrbitControls(camera, renderer.domElement);
  Object.assign(controls, { autoRotate: !matchMedia('(prefers-reduced-motion: reduce)').matches, enableDamping: true });
  const resize = new ResizeObserver(() => {
    renderer.setSize(box.clientWidth, box.clientHeight);
    camera.aspect = box.clientWidth / box.clientHeight || 1;
    camera.updateProjectionMatrix();
  });
  resize.observe(box);
  renderer.setAnimationLoop(() => {
    controls.update();
    renderer.render(scene, camera);
  });
  let shown: THREE.Object3D | null = null;
  let wanted = '';
  function clear() {
    shown?.traverse(o => {
      const { geometry, material } = o as THREE.Mesh;
      geometry?.dispose();
      for (const m of [material ?? []].flat()) {
        for (const value of Object.values(m)) if (value instanceof THREE.Texture) value.dispose();
        m.dispose();
      }
    });
    if (shown) scene.remove(shown);
    shown = null;
  }
  return {
    /** Sizes in metres: long, high, wide. Null when another model was asked for meanwhile. */
    async show(key: string) {
      wanted = key;
      const source = sourceOf(key.split('/').at(-1)!);
      const { scene: model } = await new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}models/${key}.glb`);
      if (wanted !== key) return null;
      clear();
      model.rotation.y = { '+x': 0, '-x': Math.PI, '+z': Math.PI / 2 }[source?.front ?? '+x'];
      model.updateMatrixWorld(true);
      const size = new THREE.Box3().setFromObject(model, true).getSize(new THREE.Vector3());
      // The city stretches a file to the real length; a file without one is already in metres.
      const scale = source?.length ? source.length / size.x : 1;
      model.scale.multiplyScalar(scale);
      model.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(model, true);
      const centre = bounds.getCenter(new THREE.Vector3());
      const radius = bounds.getSize(size).length() / 2;
      model.position.sub(centre);
      scene.add((shown = model));
      camera.near = radius / 100;
      camera.far = radius * 20;
      camera.position.set(radius * 2.2, radius, radius * 2.2);
      controls.target.set(0, 0, 0);
      camera.updateProjectionMatrix();
      return size.toArray();
    },
    dispose() {
      wanted = '';
      renderer.setAnimationLoop(null);
      resize.disconnect();
      controls.dispose();
      clear();
      scene.environment?.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}

/** Every 3D model of the project with its author and licence. To look at, not to take. */
export default function Models() {
  const [about, setAbout] = useState<Record<string, About> | null>(null);
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState('cobalt');
  const [size, setSize] = useState<number[] | null>(null);
  const [problem, setProblem] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const view = useRef<ReturnType<typeof stage> | null>(null);

  useEffect(() => {
    document.title = 'Модели: Живой Ташкент';
    fetch(`${import.meta.env.BASE_URL}models/about.json`).then(res => res.ok ? res.json() : Promise.reject(new Error(`about.json: HTTP ${res.status}`))).then(setAbout, error => {
      console.error(error);
      setProblem('Список не загрузился. Проверьте интернет и обновите страницу.');
    });
    try {
      view.current = stage(box.current!);
    } catch (error) {
      console.error(error);
      setProblem('Браузер не смог включить 3D, модели не показать.');
    }
    return () => view.current?.dispose();
  }, []);

  useEffect(() => {
    setSize(null);
    setProblem('');
    view.current?.show(chosen).then(found => found && setSize(found), error => {
      console.error(error);
      setProblem('Модель не загрузилась.');
    });
  }, [chosen]);

  const found = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return Object.entries(about ?? {}).filter(([key, a]) => words.every(w => `${key} ${a.title} ${a.author}`.toLowerCase().includes(w)));
  }, [about, query]);
  const one = about?.[chosen];

  return (
    <main className="models">
      <header>
        <h1>Модели</h1>
        <a href={import.meta.env.BASE_URL}>В город</a>
        <a href={`${import.meta.env.BASE_URL}credits.html`}>Все авторы</a>
      </header>
      <nav aria-label="Список моделей">
        <input type="search" placeholder="Название, файл или автор" aria-label="Поиск модели" value={query} onChange={e => setQuery(e.target.value)} />
        <ul>
          {found.map(([key, a]) => <li key={key}><button aria-pressed={key === chosen} onClick={() => setChosen(key)}>{a.title} <small>{key}</small></button></li>)}
          {about && !found.length && <li>Ничего не нашлось</li>}
        </ul>
      </nav>
      <section aria-label="Выбранная модель">
        <div ref={box} className="stage" role="img" aria-label={one ? `Модель: ${one.title}. Тяните, чтобы повернуть.` : 'Модель'} />
        {problem && <p role="alert">{problem}</p>}
        {one && (
          <dl>
            <dt>Название</dt><dd>{one.title}</dd>
            <dt>Файл</dt><dd>{chosen}.glb, {(one.bytes / 1024).toLocaleString('ru', { maximumFractionDigits: 0 })} КБ</dd>
            <dt>Размеры</dt><dd>{!size ? '…' : chosen.startsWith('block') ? 'подгоняется под дом' : `длина ${metres(size[0])}, высота ${metres(size[1])}, ширина ${metres(size[2])} м`}</dd>
            <dt>Треугольников</dt><dd>{one.triangles.toLocaleString('ru')}</dd>
            <dt>Автор</dt><dd>{one.url ? <a href={one.url} target="_blank" rel="noreferrer">{one.author}</a> : one.author}</dd>
            <dt>Лицензия</dt><dd><a href={DEEDS[one.licence]} target="_blank" rel="noreferrer">{one.licence}{one.licence.startsWith('CC BY') && ' 4.0'}</a></dd>
            {one.changes && <><dt>Изменения</dt><dd>{one.changes}</dd></>}
            {one.why && <><dt>Почему тяжёлая</dt><dd>{one.why}</dd></>}
          </dl>
        )}
      </section>
    </main>
  );
}
