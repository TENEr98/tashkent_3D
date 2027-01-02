/** One district in city/district-facts.json, which tools/map/district-facts.ts writes. */
export interface DistrictFacts {
  id: string;
  name: string;
  /** km² */
  area: number;
  /** Share of the ground that the map paints green, per cent. */
  green: number;
  /** Building sites of the register at work now, bus stops and schools of the map, in the district. */
  sites: number;
  stops: number;
  schools: number;
  /** Mean height of the houses whose floors the map knows, metres, weighted by the ground they take; and their share, per cent. */
  height: number;
  known: number;
}
