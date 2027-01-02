import type { Greenery } from '../../engine/ground/planting.ts';

/** What grows in Tashkent. Shares are a guess after photographs: planes, maples and poplars along the streets, elms and apricots in the yards, poplars along the canals. */
export const TREES: Greenery = {
  where: {
    avenue: { plane: 0.5, maple: 0.32, poplar: 0.18 },
    street: { maple: 0.34, plane: 0.24, poplar: 0.24, elm: 0.18 },
    bank: { poplar: 0.52, elm: 0.24, plane: 0.14, maple: 0.1 },
    park: { plane: 0.26, spruce: 0.22, maple: 0.2, elm: 0.14, poplar: 0.1, apricot: 0.08 },
    houses: { apricot: 0.56, elm: 0.24, poplar: 0.1, maple: 0.06, plane: 0.02, spruce: 0.02 },
    blocks: { elm: 0.44, apricot: 0.22, maple: 0.14, poplar: 0.08, plane: 0.07, spruce: 0.05 },
  },
  // Guessed for an ordinary year; warm springs come two weeks earlier.
  year: {
    plane: [3.55, 4.5, 10, 11.3, 10.8, 12.1],
    poplar: [3.3, 4.1, 9.9, 10.9, 10.4, 11.6],
    elm: [3.3, 4.1, 10.2, 11.2, 10.7, 11.8],
    apricot: [3.95, 4.6, 9.9, 10.9, 10.4, 11.5],
    maple: [3.5, 4.3, 9.7, 10.7, 10.3, 11.5],
  },
  blossom: { apricot: [3.3, 3.6, 3.95, 4.25] },
  // Green after the rains of spring; from June it does not rain, and what nobody waters turns to straw.
  grass: [
    [1.5, '#b2ac86', '#b3b192'],
    [3, '#adb784', '#b0b892'],
    [4, '#9fce78', '#a6c489'],
    [5.3, '#a3c981', '#afc08a'],
    [6.5, '#b0c78a', '#c3c292'],
    [7.5, '#c2c78c', '#d6cb98'],
    [9, '#bdc489', '#d2c896'],
    [10.5, '#b3c084', '#c0be92'],
    [12, '#b2af86', '#b4b292'],
  ],
};
