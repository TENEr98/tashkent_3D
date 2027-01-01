// How the inside of a metro station is described, as data; station.ts builds it.
import type { StationKit } from './kit.ts';

export type Rings = [y: number, radius: number, css: string][];

export type Ceiling =
  /** Flat, carried by beams across the hall with light between them. */
  | { kind: 'beams'; css: string; cornice?: 'gold' | 'lattice' | 'tubes' }
  /** One vault from wall to wall. */
  | { kind: 'vault'; css: string; skin?: 'pyramids' | 'straps' | 'lattice'; ribs?: { step: number; width: number; art: 'ceramic' | 'lattice' | 'relief' | 'plain'; css: string } }
  /** A round vault over the middle, lower ceilings over the tracks. */
  | { kind: 'nave'; css: string }
  /** Flat with sunken openings; `r` is their radius and `count` how many lie across the middle and in one bay. */
  | { kind: 'coffers'; css: string; sides: number; r: number; count: [across: number, along: number]; back: string; glow?: boolean; middle?: 'milkyway' | 'crystal' }
  /** A dome in every bay, resting on arches or on spreading columns. */
  | { kind: 'domes'; css: string; dome: 'flowers' | 'plain' | 'star'; domeCss: string; arches?: string; spring: number; rise: number }
  /** Dark grid with points of light. */
  | { kind: 'grid'; css: string }
  /** Above the ground: a steel arch with glass, or a glass hall. */
  | { kind: 'canopy'; closed: boolean }
  | { kind: 'hall' };

export type Lamp = 'ring' | 'skylight' | 'crystal' | 'brass' | 'gold' | 'torch' | 'tree' | 'cotton' | 'candles' | 'hexagons' | 'ice' | 'fans';

export interface Design {
  /** Name on the walls. */
  latin: string;
  /** File in public/models/metro/stations, when the station has one of its own: everything below only describes it then. A model, see model.ts, or with `build` the light of a station that is built in code. */
  model?: string;
  /** Builds it out of shapes, see kit.ts. */
  build?: () => Promise<{ default: (kit: StationKit) => { step: number; count: number } }>;
  /** Tracks between two platforms instead of one platform between the tracks. */
  side?: true;
  columns?: { sides: number; step: number; rings: Rings; fluted?: true; strip?: string };
  ceiling: Ceiling;
  wall: {
    /** Colours of the stone blocks. */
    stone: string[];
    plinth: string;
    letters: string;
    motif?: 'cosmos' | 'cotton' | 'relief' | 'waves' | 'mosaic' | 'pilasters' | 'band' | 'dado' | 'frieze';
    /** Things that stand out from the wall between the names. */
    panels?: 'cosmos' | 'friendship' | 'poems' | 'blue' | 'gold' | 'majolica';
  };
  floor: { pattern: 'plain' | 'diamonds' | 'stars' | 'zigzag' | 'frames' | 'stripes' | 'cross'; colours: [stone: string, dark: string, accent: string] };
  lamps?: Lamp;
  /** Brightness of the hall, 1 is usual. */
  light?: number;
  source: string;
  /** When it was opened and who made it, in a sentence or two for the visitor; what is drawn after motifs and what is a guess. */
  about?: string;
  /** Made after photographs of this very station; false: only the usual look of its line. */
  sure: boolean;
}
