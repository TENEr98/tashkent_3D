import * as THREE from 'three';
import { stationary } from './stationary.ts';

/** Something too heavy to keep for the whole city: it is built when the viewer comes near and dropped when they have gone. */
export interface Plot {
  x: number;
  z: number;
  /** From how far it is seen; metres. */
  far: number;
  /** Where its lamps throw light, as LampLight takes them. */
  lamps: number[];
  /** By steps, so that no frame waits for it. */
  build(): Generator<void, THREE.Mesh>;
}

/** Walls of the mahallas with their gates, and car washes. */
export class Plots {
  readonly group = stationary(new THREE.Group());
  private lists = new Map<string, Plot[]>();
  private built = new Map<Plot, THREE.Mesh>();
  private changed: (plot: Plot, stands: boolean) => void;

  /** `changed` is told when one has been built or taken away. */
  constructor(changed: (plot: Plot, stands: boolean) => void) {
    this.changed = changed;
  }

  /** Those of a square, in place of what it had before. */
  set(key: string, list: Plot[]) {
    for (const plot of this.lists.get(key) ?? []) this.drop(plot);
    this.lists.set(key, list);
  }

  /** The nearest to the eye still to be built, if it is nearer than `least`; takes away those left behind. Asked every frame about thousands, so by squares. */
  next(eye: THREE.Vector3, least = Infinity): Plot | null {
    const square = (plot: Plot) => (plot.x - eye.x) ** 2 + (plot.z - eye.z) ** 2 + eye.y ** 2;
    // Leaves later than it comes, so nothing blinks at the border.
    for (const plot of this.built.keys()) if (square(plot) > (plot.far * 1.25) ** 2) this.drop(plot);
    let best: Plot | null = null, room = least ** 2;
    for (const list of this.lists.values()) for (const plot of list) {
      const away = square(plot);
      if (away < room && away < plot.far ** 2 && !this.built.has(plot)) [room, best] = [away, plot];
    }
    return best;
  }

  *build(plot: Plot): Generator<void, void> {
    const thing = yield* plot.build();
    if (![...this.lists.values()].some(list => list.includes(plot))) return; // its square is gone meanwhile
    // What is painted on the ground throws no shadow.
    thing.traverse(o => Object.assign(o, { receiveShadow: true, castShadow: o.renderOrder >= 0 }));
    this.built.set(plot, thing);
    this.group.add(thing);
    this.changed(plot, true);
  }

  private drop(plot: Plot) {
    const thing = this.built.get(plot);
    if (!thing) return;
    this.built.delete(plot);
    this.group.remove(thing);
    thing.traverse(o => o instanceof THREE.Mesh && o.geometry.dispose());
    this.changed(plot, false);
  }

  /** Brushes of the washes turn, each about the axis it names. */
  turn(now: number) {
    for (const thing of this.built.values()) for (const { rotation, userData } of thing.children) if (userData.axis) rotation[userData.axis as 'y' | 'z'] = now / 250;
  }
}
