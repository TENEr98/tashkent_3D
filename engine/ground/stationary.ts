import { Box3, Group, type Object3D } from 'three';

/** Call after placing an object that will not move locally. Keep world updates enabled
 *  so the first frame, a moving parent and any moving children still work as usual. */
export function stationary<T extends Object3D>(object: T): T {
  object.updateMatrix();
  object.matrixAutoUpdate = false;
  return object;
}

/**
 * A group whose members stand still and know it. three.js asks every thing of a scene before every frame whether it has moved, and a city has
 * thousands of them: here the whole group answers at once. `bounds`: all of it, in the city; what nobody sees is passed over at once too.
 */
export class StillGroup extends Group {
  readonly bounds = new Box3();
  private told = false;

  override add(...things: Object3D[]) {
    this.stir();
    return super.add(...things);
  }
  /** Something in it has moved after all, or has come deeper down than add() can see. */
  stir() {
    for (let group: Object3D | null = this; group; group = group.parent) if (group instanceof StillGroup) group.told = false;
  }
  override updateMatrixWorld(force?: boolean) {
    if (this.told && !force && !this.matrixWorldNeedsUpdate) return;
    super.updateMatrixWorld(force);
    this.told = true;
  }
}
