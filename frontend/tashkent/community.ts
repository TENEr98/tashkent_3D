import { fromFile, type Place } from '../../engine/ground/landmark.ts';
import { LANDMARKS } from './landmarks/index.ts';
import type { SearchEntry } from '../../engine/types.ts';

// Folders that begin with _ are examples.
const places = import.meta.glob<Place>('./community/[!_]*/place.json', { eager: true, import: 'default' });
const models = import.meta.glob<string>('./community/[!_]*/model.glb', { eager: true, query: '?url', import: 'default' });
const added = Object.entries(places).map(([file, place]) => fromFile(place, models[file.replace('place.json', 'model.glb')]));
LANDMARKS.push(...added);
export const communityPlaces = added.map(({ name, clear: [[x, z]] }): SearchEntry => [name, x, z]);
