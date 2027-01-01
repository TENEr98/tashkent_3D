import { readFileSync, statSync } from 'node:fs';
import type { Place } from '../../engine/ground/landmark.ts';

const LICENSES = ['CC0 1.0', 'CC BY 4.0', 'CC BY 3.0', 'MIT'];
export const LIMIT = { bytes: 1_500_000, triangles: 30_000 };

/** What is wrong with a place, in words its author can act upon. */
export function problems(p: Partial<Place>): string[] {
  const list: string[] = [];
  const say = (bad: unknown, text: string) => bad && list.push(text);
  const text = (v: unknown, min: number, max: number) => typeof v === 'string' && v.trim().length >= min && v.length <= max;
  const number = (v: unknown, min: number, max: number) => typeof v === 'number' && v >= min && v <= max;
  say(!text(p.name, 2, 80), 'name: название от 2 до 80 знаков');
  say(!text(p.about, 20, 300), 'about: описание от 20 до 300 знаков');
  say(!Array.isArray(p.sources) || !p.sources.length || !p.sources.every(s => /^https:\/\/[^\s]+$/.test(s)), 'sources: хотя бы одна ссылка https:// на источник фактов');
  say(!text(p.author, 2, 60), 'author: кто сделал модель');
  say(!LICENSES.includes(p.license ?? ''), `license: одна из ${LICENSES.join(', ')}`);
  say(!number(p.lat, 41.15, 41.45) || !number(p.lon, 69.08, 69.45), 'lat, lon: место должно быть в Ташкенте');
  say(!number(p.facing, 0, 360), 'facing: куда смотрит фасад, градусы от севера по часовой стрелке, 0–360');
  say(!Array.isArray(p.size) || p.size.length !== 3 || !p.size.every(v => number(v, 0.5, 400)), 'size: [ширина фасада, высота, глубина] в метрах');
  say(!number(p.clear, 0, 200), 'clear: радиус в метрах, где убрать старое здание, 0–200');
  say(p.since !== undefined && !number(p.since, 1000, 2100), 'since: год постройки числом');
  return list;
}

/** Triangles of a GLB, from its table of contents. */
export function triangles(glb: Buffer) {
  if (glb.toString('latin1', 0, 4) !== 'glTF') throw new Error('model.glb: это не файл GLB');
  const { meshes = [], accessors = [] } = JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)));
  return meshes.flatMap((m: { primitives: { indices?: number; attributes: { POSITION: number } }[] }) => m.primitives).reduce((sum: number, p: { indices?: number; attributes: { POSITION: number } }) => sum + accessors[p.indices ?? p.attributes.POSITION].count / 3, 0);
}

export function modelProblems(file: string): string[] {
  const list: string[] = [];
  const { size } = statSync(file);
  if (size > LIMIT.bytes) list.push(`model.glb: ${(size / 1e6).toFixed(1)} МБ, нужно не больше ${LIMIT.bytes / 1e6}`);
  const count = triangles(readFileSync(file));
  if (count > LIMIT.triangles) list.push(`model.glb: ${Math.round(count)} треугольников, нужно не больше ${LIMIT.triangles}`);
  return list;
}
