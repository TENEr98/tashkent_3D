import * as THREE from 'three';

// What the video card of the visitor can do, found out by trying, and what is asked of it once per city.

/**
 * How far away a pixel is can be kept in two ways. Written out by every pixel (`logarithmicDepthBuffer`) it is exact everywhere, but then the
 * card paints also what is hidden behind a house. Kept the other way round (`reversedDepthBuffer`) it costs nothing and is as exact, provided
 * that the card keeps it as a number with a point, as those of Apple do. Others keep whole numbers, and there far walls would flicker.
 * So a speck is drawn almost at the end of the world: only where numbers have a point is it nearer than the end.
 */
export function keepsFineDepth(): boolean {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 2;
  // The same wishes as for the city itself: the answer is about that very kind of picture.
  const gl = canvas.getContext('webgl2', { antialias: true, stencil: true, depth: true }), clip = gl?.getExtension('EXT_clip_control');
  if (!gl) return false;
  let fine = false;
  if (clip) {
    const program = gl.createProgram();
    for (const [kind, text] of [[gl.VERTEX_SHADER, 'void main() { gl_Position = vec4(0.0, 0.0, 1.0e-9, 1.0); gl_PointSize = 8.0; }'], [gl.FRAGMENT_SHADER, 'void main() { gl_FragColor = vec4(1.0); }']] as const) {
      const shader = gl.createShader(kind)!;
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    gl.useProgram(program);
    clip.clipControlEXT(clip.LOWER_LEFT_EXT, clip.ZERO_TO_ONE_EXT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.GREATER);
    gl.clearDepth(0);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.drawArrays(gl.POINTS, 0, 1);
    const pixel = new Uint8Array(4);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    fine = pixel[0] > 128;
  }
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return fine;
}

/** A shadow is only a depth. three.js gives its map a picture of colours as well, which nobody looks at: here that one is as small as it may be. */
export function slimShadow({ shadow }: THREE.DirectionalLight, reversed: boolean) {
  const { x, y } = shadow.mapSize;
  shadow.map = new THREE.WebGLRenderTarget(x, y, { format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const depth = shadow.map.depthTexture = new THREE.DepthTexture(x, y, THREE.UnsignedIntType);
  depth.compareFunction = reversed ? THREE.GreaterEqualCompare : THREE.LessEqualCompare;
  depth.minFilter = depth.magFilter = THREE.LinearFilter;
  shadow.camera.updateProjectionMatrix();
}
