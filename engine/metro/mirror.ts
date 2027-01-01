import * as THREE from 'three';
import { SkinMaterial } from './skin.ts';

// One mirror does not show what another one shows.
let busy = false;
/**
 * Lets a level floor show what stands on it, as polished stone does: the same is drawn once more, from an eye as deep under the floor as
 * ours is over it. Does nothing with anything else.
 */
export function still(floor: THREE.Mesh, size = 1024) {
  const { material } = floor;
  if (!(floor instanceof THREE.Mesh) || !(material instanceof SkinMaterial) || !material.skin.mirror) return;
  const target = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const eye = new THREE.PerspectiveCamera(), matrix = material.uniforms.mirrorMatrix.value as THREE.Matrix4, [plane, clip, q, turn] = [new THREE.Plane(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Matrix4()];
  const [from, up, look, view, aim] = Array.from({ length: 5 }, () => new THREE.Vector3()), at = new THREE.Vector3(0, floor.geometry.getAttribute('position').getY(0), 0);
  floor.onBeforeRender = (renderer, scene, camera) => {
    material.uniforms.mirrored.value = 0;
    if (busy || !(camera instanceof THREE.PerspectiveCamera) || renderer.getRenderTarget()) return;
    from.setFromMatrixPosition(camera.matrixWorld);
    if (from.y <= at.y) return;
    up.set(0, 1, 0);
    view.copy(from).setY(2 * at.y - from.y);
    turn.extractRotation(camera.matrixWorld);
    look.set(0, 0, -1).applyMatrix4(turn).add(from);
    aim.copy(look).setY(2 * at.y - look.y);
    eye.position.copy(view);
    eye.up.set(0, 1, 0).applyMatrix4(turn).reflect(up);
    eye.lookAt(aim);
    eye.updateMatrixWorld();
    eye.projectionMatrix.copy(camera.projectionMatrix);
    matrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
    // Nothing from under the floor gets into the picture: its near plane is the floor itself.
    plane.setFromNormalAndCoplanarPoint(up, at).applyMatrix4(eye.matrixWorldInverse);
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const p = eye.projectionMatrix.elements;
    q.set((Math.sign(clip.x) + p[8]) / p[0], (Math.sign(clip.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]);
    clip.multiplyScalar(2 / clip.dot(q));
    [p[2], p[6], p[10], p[14]] = [clip.x, clip.y, clip.z + 1 - 0.003, clip.w];
    busy = true;
    floor.visible = false;
    const shadows = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, eye);
    renderer.setRenderTarget(null);
    renderer.shadowMap.autoUpdate = shadows;
    floor.visible = true;
    busy = false;
    material.uniforms.mirror.value = target.texture;
    // How much of the height of the picture an angle of one radian takes.
    material.uniforms.mirrored.value = camera.projectionMatrix.elements[5] / 2;
  };
  // Leaves the memory together with the material.
  material.addEventListener('dispose', () => target.dispose());
}
