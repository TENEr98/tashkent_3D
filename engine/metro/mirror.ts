import * as THREE from 'three';

/**
 * Makes a level floor shine like polished stone: it shows what stands on it, more at a low angle than underfoot, and blurred as stone does.
 * Everything else about the material stays: its picture, its light.
 */
export function polish(floor: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>, strength = 1, size = 1024) {
  const target = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const [eye, matrix, plane, clip, q] = [new THREE.PerspectiveCamera(), new THREE.Matrix4(), new THREE.Plane(), new THREE.Vector4(), new THREE.Vector4()];
  const [at, from, up, look, view, aim, turn] = [...Array.from({ length: 6 }, () => new THREE.Vector3()), new THREE.Matrix4()] as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Matrix4];
  let busy = false;
  floor.onBeforeRender = (renderer, scene, camera) => {
    if (busy || !(camera instanceof THREE.PerspectiveCamera)) return;
    at.setFromMatrixPosition(floor.matrixWorld);
    from.setFromMatrixPosition(camera.matrixWorld);
    if (from.y <= at.y) return;
    // The eye as it would be under the floor.
    up.set(0, 1, 0);
    view.subVectors(at, from).reflect(up).negate().add(at);
    turn.extractRotation(camera.matrixWorld);
    look.set(0, 0, -1).applyMatrix4(turn).add(from);
    aim.subVectors(at, look).reflect(up).negate().add(at);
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
    const [was, shadows] = [renderer.getRenderTarget(), renderer.shadowMap.autoUpdate];
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, eye);
    renderer.setRenderTarget(was);
    renderer.shadowMap.autoUpdate = shadows;
    floor.visible = true;
    busy = false;
  };
  const { material } = floor;
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { mirror: { value: target.texture }, mirrorMatrix: { value: matrix }, shine: { value: strength } });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 mirrorMatrix;\nvarying vec4 vMirror;').replace('#include <project_vertex>', '#include <project_vertex>\nvMirror = mirrorMatrix * modelMatrix * vec4(transformed, 1.0);');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D mirror;\nuniform float shine;\nvarying vec4 vMirror;').replace(
      '#include <opaque_fragment>',
      `{
        // Further from what is mirrored the picture is more and more blurred.
        float low = 1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
        vec2 spot = vMirror.xy / vMirror.w;
        vec3 seen = textureLod(mirror, spot, 1.2).rgb * 0.5 + textureLod(mirror, spot, 3.2).rgb * 0.5;
        outgoingLight += seen * shine * (0.07 + 0.55 * low * low * low);
      }
      #include <opaque_fragment>`,
    );
  };
  // Leaves the memory together with the material.
  material.addEventListener('dispose', () => target.dispose());
  return floor;
}
