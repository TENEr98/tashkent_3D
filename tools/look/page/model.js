// Draws a GLB from given sides, looks for holes, or puts it beside a photograph taken from the same place.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.append(renderer.domElement);
const around = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

async function stage(file, paint) {
  const { scene: model } = await new GLTFLoader().loadAsync(file);
  if (paint) model.traverse(o => { if (o.isMesh && o.material.name === 'Body') o.material.color.set(paint); });
  const scene = new THREE.Scene();
  scene.environment = around;
  scene.environmentIntensity = 0.75;
  const sun = new THREE.DirectionalLight('#fff4e0', 1.6);
  sun.position.set(3, 6, 4);
  scene.add(model, sun);
  const box = new THREE.Box3().setFromObject(model, true);
  return { model, scene, size: box.getSize(new THREE.Vector3()), middle: box.getCenter(new THREE.Vector3()) };
}

// From the front, the left, the back, the right, above, and half from the front.
const SIDES = [[1, 0.12, 0], [0, 0.12, -1], [-1, 0.12, 0], [0, 0.12, 1], [0.001, 1, 0], [0.75, 0.32, 0.62]];
/** Faces seen from behind come out pink: through a hole or a turned triangle one sees the inside. Glass counts as a wall. */
const inside = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'void main() { gl_FragColor = gl_FrontFacing ? vec4(0.5, 0.5, 0.5, 1.0) : vec4(1.0, 0.0, 1.0, 1.0); }' });

/** Every file is a row of six sides; returns the picture and, for each file, its size, triangles and share of pixels that show an inside. */
window.six = async (files, { paint, holes = false } = {}) => {
  const [w, h] = [300, 210];
  renderer.setPixelRatio(1);
  renderer.setSize(w * 6, h * files.length);
  renderer.setScissorTest(true);
  const report = [];
  for (const [row, file] of files.entries()) {
    const { model, scene, size, middle } = await stage(file, paint);
    let triangles = 0;
    model.traverse(o => { if (o.isMesh) triangles += (o.geometry.index ?? o.geometry.attributes.position).count / 3; });
    const radius = size.length() / 2;
    const shares = [];
    for (const [i, side] of SIDES.entries()) {
      const camera = new THREE.PerspectiveCamera(20, w / h, radius / 50, radius * 20);
      const across = i === 0 || i === 2 ? Math.max(size.z, size.y * 1.4) : Math.max(size.x, size.y * 1.4);
      if (i === 4) camera.up.set(0, 0, -1);
      camera.position.copy(new THREE.Vector3(...side).normalize().multiplyScalar(across * 2.35 + (i === 0 || i === 2 ? size.x / 2 : size.z / 2)).add(middle));
      camera.lookAt(middle);
      const place = [i * w, (files.length - 1 - row) * h, w, h];
      renderer.setViewport(...place);
      renderer.setScissor(...place);
      renderer.setClearColor('#9aa1a8', 1);
      renderer.render(scene, camera);
      const target = new THREE.WebGLRenderTarget(w * 2, h * 2);
      scene.overrideMaterial = inside;
      renderer.setRenderTarget(target);
      renderer.setScissorTest(false);
      renderer.setClearColor('#000', 0);
      renderer.clear();
      renderer.render(scene, camera);
      const pixels = new Uint8Array(w * h * 16);
      renderer.readRenderTargetPixels(target, 0, 0, w * 2, h * 2, pixels);
      let [seen, bad] = [0, 0];
      for (let k = 0; k < pixels.length; k += 4) if (pixels[k + 3]) { seen++; if (pixels[k] > 200 && pixels[k + 1] < 60) bad++; }
      shares.push(+((bad / Math.max(1, seen)) * 100).toFixed(2));
      renderer.setRenderTarget(null);
      renderer.setScissorTest(true);
      if (holes) { renderer.setClearColor('#222', 1); renderer.render(scene, camera); }
      scene.overrideMaterial = null;
      target.dispose();
    }
    report.push({ file: file.split('/').pop(), size: size.toArray().map(v => +v.toFixed(3)), triangles: Math.round(triangles), inside: shares });
  }
  return { picture: renderer.domElement.toDataURL('image/jpeg', 0.87), report };
};

/**
 * The model beside a photograph, from where the photographer stood. `camera` is a row of tools/measure.py: place x, y, z, then turn, tilt,
 * roll, log of the focal length in pixels, and how far the middle is shifted. There y is to the left and z up; here y is up and z to the right.
 */
window.beside = async (file, photo, camera, { paint, crop, width = 900 } = {}) => {
  const image = new Image();
  image.src = photo;
  await image.decode();
  const [W, H] = [image.naturalWidth, image.naturalHeight];
  const [x, y, z, turn, tilt, roll, focal, cx = 0, cy = 0] = camera;
  const scale = Math.min(1, 1600 / W);
  renderer.setPixelRatio(1);
  renderer.setScissorTest(false);
  renderer.setSize(Math.round(W * scale), Math.round(H * scale));
  renderer.setViewport(0, 0, Math.round(W * scale), Math.round(H * scale));
  const { scene } = await stage(file, paint);
  const eye = new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(2 * Math.atan(H / 2 / Math.exp(focal))), W / H, 0.05, 500);
  const ahead = new THREE.Vector3(Math.cos(turn) * Math.cos(tilt), Math.sin(tilt), -Math.sin(turn) * Math.cos(tilt));
  eye.position.set(x, z, -y);
  eye.lookAt(eye.position.clone().add(ahead));
  eye.rotateZ(roll);
  eye.setViewOffset(W, H, -cx * W, -cy * W, W, H);
  renderer.setClearColor('#b4b8bc', 1);
  renderer.render(scene, eye);
  const [left, top, w, h] = crop ?? [0, 0, W, H];
  const canvas = document.createElement('canvas');
  const height = Math.round((width * h) / w);
  canvas.width = width * 2 + 6;
  canvas.height = height;
  const c = canvas.getContext('2d');
  c.fillStyle = '#111';
  c.fillRect(0, 0, canvas.width, height);
  c.drawImage(image, left, top, w, h, 0, 0, width, height);
  c.drawImage(renderer.domElement, left * scale, top * scale, w * scale, h * scale, width + 6, 0, width, height);
  return canvas.toDataURL('image/jpeg', 0.87);
};
window.ready = true;
