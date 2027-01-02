// node tools/map/regions.ts: cuts frontend/public/city/overview.json and marks.json into the regions of frontend/public/city/far and writes their names into index.json.
// build-city.ts does the same at its end; this is for data that are there already.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { cut } from '../../engine/ground/regions.ts';
import type { Cell, CityIndex, Mark } from '../../engine/types.ts';

export function writeRegions(folder: URL) {
  const read = <T>(file: string) => JSON.parse(readFileSync(new URL(file, folder), 'utf8')) as T, far = new URL('far/', folder);
  const regions = cut(read<Record<string, Cell>>('overview.json'), read<Record<string, Mark[]>>('marks.json'));
  rmSync(far, { recursive: true, force: true });
  mkdirSync(far, { recursive: true });
  for (const [name, region] of regions) writeFileSync(new URL(`${name}.json`, far), JSON.stringify(region));
  writeFileSync(new URL('index.json', folder), JSON.stringify({ ...read<CityIndex>('index.json'), regions: [...regions.keys()] }));
  return regions.size;
}
if (import.meta.main) console.log(`${writeRegions(new URL('../../frontend/public/city/', import.meta.url))} кусков общего плана`);
