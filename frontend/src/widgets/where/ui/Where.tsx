import { type RefObject, useEffect, useRef, useState } from 'react';
import type { CityScene } from '../../../../../engine/scene.ts';
import { type Here, Whereabouts } from '../../../../../engine/ground/where.ts';

async function load() {
  const [districts, quarters] = await Promise.all(['districts', 'quarters'].map(async file => {
    const res = await fetch(`${import.meta.env.BASE_URL}city/${file}.json`);
    if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
    return res.json();
  }));
  return new Whereabouts(districts, quarters);
}

/** The name of the district for three seconds after coming into a new place. `quiet`: something else has the visitor's attention. */
export function Where({ scene, quiet }: { scene: RefObject<CityScene | null>; quiet: boolean }) {
  const [here, setHere] = useState<Here | null>(null);
  const memory = useRef<Promise<Whereabouts>>(null);

  useEffect(() => {
    if (quiet) return;
    let stale = false;
    let poll: ReturnType<typeof setInterval> | undefined;
    let hide: ReturnType<typeof setTimeout> | undefined;
    (memory.current ??= load()).then(where => {
      if (stale) return;
      poll = setInterval(() => {
        const at = scene.current?.whereAmI();
        const found = at && where.at(at.x, at.z, performance.now() / 1000);
        if (!found) return;
        setHere(found);
        clearTimeout(hide);
        hide = setTimeout(() => setHere(null), 3000);
      }, 1000);
    }, error => {
      memory.current = null;
      console.error(error);
    });
    return () => {
      stale = true;
      clearInterval(poll);
      clearTimeout(hide);
      setHere(null);
    };
  }, [quiet]);

  // The live region stays in the page, or a screen reader would miss what appears in it.
  return (
    <div className="where" role="status">
      {here && (
        <p>
          <b>{here.district} район</b>{' '}
          {here.quarter && <span>{here.quarter}</span>}{' '}
          <span lang="uz">{here.uz} tumani</span>
        </p>
      )}
    </div>
  );
}
