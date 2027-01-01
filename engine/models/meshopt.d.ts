// @types/three knows only the decoder of this library. This is what lighten.ts takes of it.
declare module 'three/addons/libs/meshopt_simplifier.module.js' {
  type Flag = 'ErrorAbsolute' | 'Prune' | 'Permissive';
  export const MeshoptSimplifier: {
    ready: Promise<void>;
    /** For every point the first one that stands in the same place. */
    generatePositionRemap(places: Float32Array, stride: number): Uint32Array;
    /** The longest side, metres. */
    getScale(places: Float32Array, stride: number): number;
    /** Gives the triangles that are left and how far they have strayed. */
    simplifyWithAttributes(index: Uint32Array, places: Float32Array, stride: number, numbers: Float32Array, numbersStride: number, weights: number[], lock: Uint8Array | null, target: number, error: number, flags: Flag[]): [Uint32Array, number];
  };
}
