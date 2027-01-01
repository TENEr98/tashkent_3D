import { Walkways } from '../../engine/traffic/route.ts';

let loaded: Promise<Walkways> | null = null;
/** Nine megabytes, so they are kept when the panel is closed, and shared by those who walk them. */
export const loadWalkways = () => (loaded ??= fetch(`${import.meta.env.BASE_URL}city/walk.json`)
  .then(r => {
    if (!r.ok) throw new Error(`walk.json: HTTP ${r.status}`);
    return r.json();
  })
  .then(edges => new Walkways(edges))
  .catch(error => {
    loaded = null;
    throw error;
  }));
