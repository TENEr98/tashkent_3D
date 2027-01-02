import type { MeshStandardMaterial, Texture } from 'three';

/**
 * Wear on the asphalt, reckoned from the place and not from a picture, so that it never repeats: two scales of tone, two turned
 * copies of the photo mixed by them, wheel tracks in every lane, patches, joints across and `cracks`. None of it is flat: tracks are
 * pressed in, patches stand out, and a low sun shows it. `lane` comes from roadGeometry: lanes from the middle, metres along the road, and 1
 * where these two mean something. `age`: 0 for a road just laid, 1 for one nobody has mended for years.
 */
export function worn<T extends MeshStandardMaterial>(material: T, cracks: Texture, age: number): T {
  material.customProgramCacheKey = () => 'worn';
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { cracks: { value: cracks }, age: { value: age } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 lane; varying vec3 vLane; varying vec2 vGround;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLane = lane; vGround = (modelMatrix * vec4(position, 1.0)).xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vLane; varying vec2 vGround;
        uniform sampler2D cracks; uniform float age;
        float chance(vec2 p) { p = fract(p * vec2(0.1031, 0.103)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
        float drift(vec2 p) {
          vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x), mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y);
        }`)
      .replace('#include <map_fragment>', `
        float wide = drift(vGround / 23.0), close = drift(vGround / 4.7 + 71.0);
        diffuseColor *= mix(texture2D(map, vMapUv), texture2D(map, vec2(vMapUv.y, -vMapUv.x) * 0.61 + 0.37), smoothstep(0.3, 0.7, close));
        float tone = 0.84 + 0.26 * wide + 0.08 * close;
        // How much higher or lower it is here, metres.
        float high = (close - 0.5) * 0.02 * age;
        float split = texture2D(cracks, vGround / 11.0).a * smoothstep(0.75 - 0.45 * age, 1.0 - 0.4 * age, drift(vGround / 17.0 + 9.0));
        tone *= 1.0 - 0.6 * split;
        high -= 0.006 * split;
        // Too far to tell the lanes apart: leave them out instead of letting them flicker.
        float seen = vLane.z * (1.0 - smoothstep(0.12, 0.35, fwidth(vLane.x)));
        if (seen > 0.01) {
          float side = abs(fract(vLane.x) - 0.5);
          float track = 1.0 - smoothstep(0.03, 0.12, abs(side - 0.23));
          tone -= seen * (0.5 + 0.5 * close) * (0.13 * track + 0.05 * (1.0 - smoothstep(0.0, 0.08, side)));
          high -= seen * track * 0.014 * (0.4 + 0.6 * age);
          vec2 plot = floor(vec2(vLane.x, vLane.y / 13.0));
          float luck = chance(plot + floor(vGround / 400.0) * 7.0);
          if (luck > 0.93 - 0.11 * age) {
            vec2 in_ = vec2(fract(vLane.x), fract(vLane.y / 13.0) * 13.0), size = vec2(0.42, 1.0 + 4.0 * chance(plot + 5.0));
            vec2 out_ = abs(in_ - vec2(0.5, 6.0)) / size;
            float edge = max(out_.x, out_.y);
            tone *= 1.0 - seen * (edge < 1.0 ? (edge > 0.95 ? 0.32 : (luck > 0.94 ? 0.2 : -0.1)) : 0.0);
            high += seen * 0.012 * (1.0 - smoothstep(0.93, 1.0, edge));
          }
          float joint = abs(fract(vLane.y / 41.0 + 0.3) - 0.5) * 41.0;
          tone *= 1.0 - seen * 0.25 * (1.0 - smoothstep(0.02, 0.08, joint));
        }
        diffuseColor.rgb *= tone;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), across = cross(sy, normal), along = cross(normal, sx);
          float area = dot(sx, across), fades = 1.0 - smoothstep(0.02, 0.09, fwidth(vGround.x) + fwidth(vGround.y));
          normal = normalize(abs(area) * normal - sign(area) * fades * (dFdx(high) * across + dFdy(high) * along));
        }`);
  };
  return material;
}
