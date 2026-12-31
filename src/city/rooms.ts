/**
 * What is behind the windows of homes near the viewer: a reveal, a frame, curtains, and a room with a lamp, all found by
 * following the look of every pixel, without a single triangle more. From afar the painted window takes over.
 * It works on the facade of textures.ts: 8 windows to a picture, each in a cell of 3.2 by 3.1 metres.
 */

/** Metres from the lower left corner of a cell to the opening, and its size: the same rectangle textures.ts paints. */
export const OPENING = { x: 0.85, y: 0.823, width: 1.5, height: 1.6 };
/** Where the rooms begin and where only the painted window is left, metres from the eye. */
export const ROOMS = { near: 45, far: 95 };

const f = (n: number) => n.toFixed(4);

export const ROOM_FUNCTIONS = /* glsl */ `
  const vec4 OPENING = vec4(${f(OPENING.x)}, ${f(OPENING.y)}, ${f(OPENING.x + OPENING.width)}, ${f(OPENING.y + OPENING.height)});
  const vec3 ROOM = vec3(3.2, 2.7, 3.7);
  const vec3 LAMP = vec3(1.6, 2.28, 1.85);

  // A carpet: a border, a field and medallions.
  vec3 rug(vec2 p, vec3 field) {
    vec2 e = min(p, 1.0 - p);
    float edge = min(e.x, e.y);
    float rhomb = abs(fract(p.x * 3.0) - 0.5) + abs(fract(p.y * 2.0) - 0.5);
    vec3 c = mix(field, vec3(0.72, 0.6, 0.38), smoothstep(0.3, 0.26, rhomb));
    c = mix(c, vec3(0.1, 0.11, 0.2), smoothstep(0.15, 0.12, rhomb));
    return edge < 0.05 ? field * 0.45 : edge < 0.1 ? vec3(0.7, 0.58, 0.38) : c;
  }

  struct Room { vec3 day; vec3 night; float glass; };

  /** at: metres from the corner of the cell; ray: along the wall, up and inwards. */
  Room roomBehind(vec2 at, vec3 ray, vec2 pane, vec2 home) {
    Room r;
    r.night = vec3(0.0);
    r.glass = 0.0;
    // The wall is thick: at an angle one sees the side of the opening first.
    vec2 q = at + ray.xy / ray.z * 0.16;
    if (q.x < OPENING.x || q.x > OPENING.z || q.y < OPENING.y || q.y > OPENING.w) {
      r.day = vec3(0.74, 0.72, 0.68) * (q.y > OPENING.w ? 0.42 : q.y < OPENING.y ? 0.95 : 0.66);
      return r;
    }
    vec2 e = min(q - OPENING.xy, OPENING.zw - q);
    bool wood = luck(home + 41.0) < 0.3;
    float middle = wood ? 1.6 : 1.38; // new windows have one narrow part, old ones two halves
    if (min(e.x, e.y) < 0.055 || abs(q.x - middle) < 0.035) {
      r.day = (wood ? vec3(0.62, 0.6, 0.55) : vec3(0.86)) * (min(e.x, e.y) < 0.012 ? 0.6 : 1.0);
      return r;
    }
    r.glass = 1.0;

    // Through the glass into a box as wide as the wall between two neighbours.
    vec3 from = vec3(q, 0.0);
    vec3 way = (mix(-from, ROOM - from, step(0.0, ray))) / ray;
    float far = min(way.x, min(way.y, way.z));
    vec3 hit = from + ray * far;
    vec3 paper = luck(home + 2.0) < 0.5 ? mix(vec3(0.8, 0.73, 0.6), vec3(0.84, 0.8, 0.72), luck(home + 4.0)) : mix(vec3(0.62, 0.72, 0.64), vec3(0.75, 0.62, 0.55), luck(home + 5.0));
    vec3 cloth = luck(home + 6.0) < 0.5 ? vec3(0.46, 0.1, 0.09) : vec3(0.35, 0.16, 0.12);
    vec3 paint = paper * (0.94 + 0.06 * step(0.5, fract(hit.x * 6.0 + hit.z * 6.0)));
    if (far == way.y) {
      if (ray.y > 0.0) paint = vec3(0.88);
      else paint = abs(hit.x - 1.6) < 1.1 && hit.z > 0.7 && hit.z < 3.0 ? rug(vec2((hit.x - 0.5) / 2.2, (hit.z - 0.7) / 2.3), cloth) : vec3(0.42, 0.28, 0.17);
    } else if (far == way.z) {
      // At the back a wardrobe or a door, now and then a picture.
      float left = 0.25 + luck(pane + 12.0) * 1.2;
      if (hit.x > left && hit.x < left + 1.35 && hit.y < 2.05) paint = mix(vec3(0.3, 0.19, 0.11), vec3(0.55, 0.42, 0.28), luck(home + 7.0)) * (0.7 + 0.3 * smoothstep(0.0, 0.03, abs(fract((hit.x - left) / 0.45) - 0.5)));
      else if (abs(hit.x - left - 1.9) < 0.3 && abs(hit.y - 1.55) < 0.22) paint = mix(vec3(0.2, 0.3, 0.4), vec3(0.6, 0.5, 0.3), luck(pane + 13.0));
    } else if (luck(home + 8.0) < 0.4 && hit.z > 0.7 && hit.z < 2.9 && hit.y > 0.85 && hit.y < 2.25) {
      paint = rug(vec2((hit.z - 0.7) / 2.2, (hit.y - 0.85) / 1.4), cloth); // a carpet on the wall, as grandmothers have it
    }
    // By day light comes from the window, at night from the lamp.
    r.day = paint * mix(0.42, 0.1, clamp(hit.z / ROOM.z, 0.0, 1.0));
    vec3 toLamp = hit - LAMP;
    r.night = paint * vec3(1.0, 0.8, 0.55) * (1.15 / (0.55 + dot(toLamp, toLamp)));

    // The lamp under the ceiling with its three shades.
    vec2 g = (from + ray * (LAMP.z / ray.z)).xy - LAMP.xy;
    if (LAMP.z < hit.z) {
      float shade = min(length((g - vec2(0.17, 0.0)) * vec2(1.0, 1.3)), min(length((g + vec2(0.17, 0.0)) * vec2(1.0, 1.3)), length((g + vec2(0.0, 0.05)) * vec2(1.0, 1.3))));
      if (shade < 0.09) { r.day = vec3(0.3); r.night = vec3(3.2, 2.7, 1.9); }
      else if (abs(g.x) < 0.012 && g.y > 0.0) { r.day *= 0.3; r.night *= 0.4; }
    }
    // Now and then somebody stands there.
    vec2 b = (from + ray * (1.0 / ray.z)).xy;
    b.x -= 1.05 + 1.1 * luck(pane + 21.0) + 0.12 * sin(now * 0.25 + luck(pane) * 6.0);
    if (hit.z > 1.0 && luck(pane + 20.0) < 0.07) {
      float body = min(length((b - vec2(0.0, 1.6)) * vec2(1.0, 0.78)) - 0.1, max(abs(b.x) - 0.23 * smoothstep(1.52, 1.34, b.y) - 0.05, b.y - 1.5));
      if (body < 0.0) { r.day = mix(vec3(0.12, 0.1, 0.1), vec3(0.2, 0.12, 0.12), luck(pane + 22.0)); r.night = r.day * 2.2; }
    }
    // Curtains hang a hand behind the glass: heavy ones at the sides, and tulle nearly everywhere.
    vec2 c = q + ray.xy / ray.z * 0.1;
    float fold = 0.78 + 0.22 * sin(c.x * 52.0 + sin(c.y * 1.7 + luck(pane) * 9.0) * 1.4);
    float open = luck(pane + 14.0) < 0.14 ? 0.03 : 0.32 + 0.4 * luck(pane + 15.0);
    vec3 drape = mix(mix(vec3(0.72, 0.6, 0.42), vec3(0.45, 0.2, 0.2), luck(home + 16.0)), vec3(0.4, 0.5, 0.42), step(0.7, luck(home + 17.0)));
    if (luck(home + 18.0) < 0.62) {
      float veil = 0.34 + 0.22 * fold;
      r.day = mix(r.day, vec3(0.8, 0.8, 0.78) * fold * 0.62, veil);
      r.night = mix(r.night, vec3(1.0, 0.86, 0.66) * fold * 0.75, veil * 0.8);
    }
    if (abs(c.x - 1.6) > open && luck(home + 19.0) < 0.85) {
      r.day = drape * fold * 0.5;
      r.night = drape * vec3(1.0, 0.8, 0.55) * fold * 0.5;
    }
    return r;
  }`;

/** After the normal is known: paints the rooms over the painted panes. `paneOn`: how brightly this room is lit; `screen`: the colour a television gives it. */
export const ROOM_PIXEL = /* glsl */ `
  float glazed = 0.0;
  #ifdef USE_NORMALMAP_TANGENTSPACE
  {
    float close = 1.0 - smoothstep(${f(ROOMS.near)}, ${f(ROOMS.far)}, length(vViewPosition));
    vec2 cell = vMapUv * 8.0, pane = floor(cell), at = fract(cell) * vec2(3.2, 3.1);
    float column = mod(pane.x, 8.0);
    bool plain = column == 2.0 || column == 5.0 || (mod(pane.x, 7.0) == 3.0 && pane.y > 0.0);
    if (homes > 0.5 && close > 0.0 && !plain && vMapUv.y > 0.001 && at.x > OPENING.x && at.x < OPENING.z && at.y > OPENING.y && at.y < OPENING.w) {
      vec3 look = -normalize(vViewPosition);
      vec3 up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
      vec3 along = normalize(cross(up, nonPerturbedNormal));
      along *= sign(dot(along, tbn[0]));
      vec3 ray = vec3(dot(look, along), dot(look, up), max(0.02, -dot(look, nonPerturbedNormal)));
      ray += vec3(equal(ray, vec3(0.0))) * 1e-4;
      Room room = roomBehind(at, ray, pane, flat_);
      diffuseColor.rgb = mix(diffuseColor.rgb, room.day, close);
      totalEmissiveRadiance = mix(totalEmissiveRadiance, emissive * room.night * paneOn * screen, close);
      normal = normalize(mix(normal, nonPerturbedNormal, close));
      glazed = room.glass * close;
      roughnessFactor = mix(roughnessFactor, 0.08, glazed);
    }
  }
  #endif`;
