// node tools/checks/models-list.ts
// Counts the bytes and triangles of every model anew in public/models/about.json. Names, authors and licences are written there by hand.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

export const ROOT = new URL('../../public/models/', import.meta.url);
export const ABOUT = new URL('about.json', ROOT);

export interface About { title: string; author: string; licence: string; url?: string; changes?: string; /** Why a file is heavier than usual. */ why?: string; bytes: number; triangles: number }

/** Keys of about.json: the path of every model without ".glb". */
export const models = () => readdirSync(ROOT, { recursive: true, encoding: 'utf8' }).filter(f => f.endsWith('.glb')).map(f => f.slice(0, -4).replaceAll('\\', '/')).sort();

/** The size of the file and the triangles it draws: a mesh used by two nodes is drawn twice. */
export function measure(key: string) {
  const file = readFileSync(new URL(`${key}.glb`, ROOT));
  const { nodes = [], meshes = [], accessors } = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString()) as {
    nodes?: { mesh?: number }[];
    meshes?: { primitives: { indices?: number; mode?: number; attributes: { POSITION: number } }[] }[];
    accessors: { count: number }[];
  };
  const triangles = nodes.flatMap(n => (n.mesh === undefined ? [] : meshes[n.mesh].primitives))
    .reduce((sum, p) => sum + ((p.mode ?? 4) === 4 ? accessors[p.indices ?? p.attributes.POSITION].count / 3 : 0), 0);
  return { bytes: file.length, triangles };
}

if (process.argv[1] === import.meta.filename) {
  const about: Record<string, About> = JSON.parse(readFileSync(ABOUT, 'utf8'));
  for (const key of models()) if (about[key]) Object.assign(about[key], measure(key));
    else console.error(`${key}: нет в about.json, впишите название, автора и лицензию`);
  writeFileSync(ABOUT, `${JSON.stringify(about, null, 1)}\n`);
}
