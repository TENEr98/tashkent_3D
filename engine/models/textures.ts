import { CanvasTexture, NoColorSpace, RepeatWrapping, SRGBColorSpace } from 'three';
import { handOverPictures } from '../ground/handOver.ts';
import { LOGGIAS, TEXTURE_WINDOWS as N } from '../ground/geometry.ts';
import { type Board, SIGNS } from '../types.ts';
import { city } from '../city.ts';

const SIZE = 1024;
const STEP = SIZE / N;

function canvas(draw: (c: CanvasRenderingContext2D) => void, size = SIZE) {
  const element = document.createElement('canvas');
  element.width = element.height = size;
  draw(element.getContext('2d')!);
  const texture = new CanvasTexture(element);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return handOverPictures(texture);
}

/** Fixed pseudo-random pattern, so a wall looks the same by day, by night and on every visit. */
const value = (x: number, y: number, salt: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + salt * 74.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Day and night image of the same wall, and its relief, each painted when it is asked for. Cell corners stay plain wall: roofs sample them. */
export function facade(glass: boolean) {
  const [left, top, width, height] = glass ? [5, 6, STEP - 10, STEP - 20] : [34, 28, 60, 66];
  const each = (paint: (x: number, y: number, px: number, py: number) => void) => {
    for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) paint(x, y, x * STEP + left, y * STEP + top);
  };
  const loggia = (x: number) => !glass && LOGGIAS.includes(x);
  const map = () => canvas(c => {
    c.fillStyle = '#fff';
    c.fillRect(0, 0, SIZE, SIZE);
    if (!glass) {
      // Panel seams and a little weathering.
      for (let i = 0; i < 2600; i++) {
        c.fillStyle = `rgba(${i % 2 ? '70,55,40' : '255,255,255'},${0.02 + value(i, 1, 5) * 0.035})`;
        c.fillRect(value(i, 2, 6) * SIZE, value(i, 3, 7) * SIZE, 2 + value(i, 4, 8) * 26, 1 + value(i, 5, 9) * 9);
      }
      c.fillStyle = '#0000001c';
      for (let y = 0; y < N; y++) c.fillRect(0, y * STEP + 3, SIZE, 2);
    }
    each((x, y, px, py) => {
      const shade = value(x, y, 1);
      const pane = (l: number, t: number, w: number, h: number) => {
        const sky = c.createLinearGradient(0, t, 0, t + h);
        const tone = glass ? 40 + shade * 16 : 22 + shade * 18;
        sky.addColorStop(0, `hsl(206 ${glass ? 42 : 30}% ${tone + 16}%)`);
        sky.addColorStop(1, `hsl(210 ${glass ? 38 : 28}% ${tone}%)`);
        c.fillStyle = sky;
        c.fillRect(l, t, w, h);
      };
      if (glass) {
        pane(px, py, width, height);
        c.fillStyle = '#ffffff40';
        c.fillRect(px + width / 2 - 1, py, 2, height);
        return;
      }
      if (loggia(x)) {
        // Glazed balcony: a solid front below, windows above, and its shadow on the wall.
        c.fillStyle = '#00000038';
        c.fillRect(px - 24, py + 78, width + 52, 12);
        c.fillStyle = ['#ffffff', '#e8efe9', '#f5e3cc', '#dfe8ee'][Math.floor(shade * 4)];
        c.fillRect(px - 26, py + 34, width + 52, 46);
        for (let i = 0; i < 4; i++) pane(px - 24 + i * 28, py - 12, 25, 45);
        return;
      }
      c.fillStyle = '#fffdf7';
      c.fillRect(px - 6, py - 6, width + 12, height + 12);
      pane(px, py, width, height);
      if (value(x, y, 10) > 0.55) {
        c.fillStyle = ['#e9dcc3b0', '#c9a5a0a0', '#b9c9b4a0'][Math.floor(value(x, y, 11) * 3)]; // curtain
        c.fillRect(px, py, width * 0.32, height);
      }
      c.fillStyle = '#00000050';
      c.fillRect(px, py, width, 5);
      c.fillStyle = '#fffdf7';
      c.fillRect(px + width / 2 - 2, py, 4, height);
      c.fillRect(px - 10, py + height + 6, width + 20, 5);
      c.fillStyle = '#0000002e';
      c.fillRect(px - 8, py + height + 11, width + 18, 6);
      if (value(x, y, 12) > 0.72) {
        c.fillStyle = '#f2f3f2'; // air conditioner
        c.fillRect(px + width + 9, py + 44, 20, 16);
        c.fillStyle = '#8b9092';
        c.fillRect(px + width + 12, py + 47, 10, 10);
      }
    });
  });
  const light = () => canvas(c => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, SIZE, SIZE);
    each((x, y, px, py) => {
      // Homes are warm, now and then with a cold lamp or a television; offices are nearly white.
      const cold = value(x, y, 2) > (glass ? 0.25 : 0.86);
      c.fillStyle = cold ? `hsl(${200 + value(x, y, 3) * 20} ${glass ? 22 : 45}% ${62 + value(x, y, 4) * 22}%)` : `hsl(${30 + value(x, y, 3) * 16} ${glass ? 45 : 82}% ${42 + value(x, y, 4) * 28}%)`;
      const [l, t, w, h] = loggia(x) ? [px - 24, py - 12, width + 49, 45] : [px, py, width, height];
      c.fillRect(l, t, w, h);
      // Brighter under the ceiling, darker at the floor: there is a room behind the glass.
      const room = c.createLinearGradient(0, t, 0, t + h);
      room.addColorStop(0, '#ffffff30');
      room.addColorStop(0.35, '#00000000');
      room.addColorStop(1, '#000000a0');
      c.fillStyle = room;
      c.fillRect(l, t, w, h);
      if (glass) {
        c.fillStyle = '#ffffff70'; // rows of office lamps
        for (let i = 0; i < 3; i++) c.fillRect(l + 8, t + 8 + i * 9, w - 16, 2);
        return;
      }
      const style = value(x, y, 13);
      if (style > 0.3) {
        c.fillStyle = style > 0.8 ? '#000000a8' : '#0000004d'; // curtains, now and then drawn
        const wide = w * (style > 0.8 ? 0.42 : 0.2);
        c.fillRect(l, t, wide, h);
        c.fillRect(l + w - wide, t, wide, h);
      }
      if (style < 0.55) {
        c.fillStyle = '#fff6dc'; // the lamp itself, with its wire
        c.fillRect(l + w / 2 - 0.5, t, 1, h * 0.2);
        c.beginPath();
        c.ellipse(l + w / 2, t + h * 0.26, w * 0.13, h * 0.08, 0, 0, 7);
        c.fill();
      }
    });
  });
  const relief = () => normals(c => {
    c.fillStyle = '#b0b0b0';
    c.fillRect(0, 0, SIZE, SIZE);
    c.fillStyle = '#9a9a9a';
    if (!glass) for (let y = 0; y < N; y++) c.fillRect(0, y * STEP + 2, SIZE, 4);
    each((x, y, px, py) => {
      if (loggia(x)) return;
      c.fillStyle = '#e0e0e0'; // frame and sill stand out, the pane lies deep
      if (!glass) {
        c.fillRect(px - 6, py - 6, width + 12, height + 12);
        c.fillRect(px - 10, py + height + 6, width + 20, 6);
      }
      c.fillStyle = '#303030';
      c.fillRect(px, py, width, height);
    });
  });
  return { map, light, relief };
}

/** Turns a drawing where white is high into a normal map. */
function normals(draw: (c: CanvasRenderingContext2D) => void) {
  const texture = canvas(c => {
    draw(c);
    const drawn = c.getImageData(0, 0, SIZE, SIZE).data, height = new Uint8Array(SIZE * SIZE);
    for (let i = 0; i < height.length; i++) height[i] = drawn[i * 4];
    const out = c.createImageData(SIZE, SIZE), { data } = out, last = SIZE - 1;
    // Most of a wall is flat, and looks straight ahead.
    new Uint32Array(data.buffer).fill(0xffff8080);
    for (let y = 0; y < SIZE; y++) {
      const [row, above, below] = [y * SIZE, ((y - 2) & last) * SIZE, ((y + 2) & last) * SIZE];
      for (let x = 0; x < SIZE; x++) {
        const right = height[row + ((x - 2) & last)] - height[row + ((x + 2) & last)], up = height[below + x] - height[above + x];
        if (!right && !up) continue;
        const dx = (right / 255) * 1.6, dy = (up / 255) * 1.6, length = Math.sqrt(dx * dx + dy * dy + 1), at = (row + x) * 4;
        data[at] = (dx / length) * 127 + 128;
        data[at + 1] = (dy / length) * 127 + 128;
        data[at + 2] = 127 / length + 128;
      }
    }
    c.putImageData(out, 0, 0);
  });
  texture.colorSpace = NoColorSpace;
  return texture;
}

/** Gravel with concrete sleepers across; one repeat is 2.4 m of track. */
export const sleepers = () =>
  canvas(c => {
    c.fillStyle = '#7d756a';
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 9000; i++) {
      const tone = 70 + value(i, 1, 61) * 110;
      c.fillStyle = `rgb(${tone},${tone * 0.95},${tone * 0.87})`;
      c.fillRect(value(i, 2, 62) * 256, value(i, 3, 63) * 256, 3 + value(i, 4, 64) * 4, 3 + value(i, 5, 65) * 3);
    }
    for (let i = 0; i < 4; i++) {
      c.fillStyle = '#00000055';
      c.fillRect(28, i * 64 + 20, 200, 30);
      c.fillStyle = i % 2 ? '#b5b0a5' : '#a9a498';
      c.fillRect(28, i * 64 + 18, 200, 27);
    }
  }, 256);

/** Horizontal metal blades of Humo Arena with vertical joints. */
export const louvres = () =>
  canvas(c => {
    for (let y = 0; y < 128; y += 32) {
      const g = c.createLinearGradient(0, y, 0, y + 32);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.55, '#c9ced1');
      g.addColorStop(0.75, '#5f686d');
      g.addColorStop(1, '#8b9499');
      c.fillStyle = g;
      c.fillRect(0, y, 128, 32);
    }
    c.fillStyle = '#4c555a80';
    c.fillRect(0, 0, 3, 128);
  }, 128);

/** A blue whirl on a transparent ground: a plain stand-in for the emblem, not a copy of it. */
export const swirl = () =>
  canvas(c => {
    c.clearRect(0, 0, 256, 256);
    for (let i = 0; i < 7; i++) {
      c.strokeStyle = `hsl(${206 + i * 5} 88% ${66 - i * 6}%)`;
      c.lineWidth = 17 - i;
      c.lineCap = 'round';
      c.beginPath();
      c.arc(128 + i * 4, 128 - i * 3, 108 - i * 14, 0.9 + i * 0.32, 5.5 + i * 0.22);
      c.stroke();
    }
  }, 256);

/** Windows of Nest One: tall dark panes in pairs, a third of them lit at night. */
export function grid() {
  const each = (paint: (x: number, y: number, px: number, py: number) => void) => {
    for (let x = 0; x < 8; x++) for (let y = 0; y < 8; y++) paint(x, y, x * 128, y * 128);
  };
  const map = canvas(c => {
    c.fillStyle = '#d6d1c8';
    c.fillRect(0, 0, 1024, 1024);
    each((x, y, px, py) => {
      const g = c.createLinearGradient(0, py + 14, 0, py + 112);
      const tone = 24 + value(x, y, 71) * 16;
      g.addColorStop(0, `hsl(212 34% ${tone + 20}%)`);
      g.addColorStop(1, `hsl(214 28% ${tone}%)`);
      c.fillStyle = g;
      c.fillRect(px + 12, py + 14, 104, 100);
      c.fillStyle = '#3a4046';
      c.fillRect(px + 62, py + 14, 4, 100);
      c.fillRect(px + 12, py + 82, 104, 4);
      if (value(x, y, 72) > 0.7) {
        c.fillStyle = '#e9e0cf90';
        c.fillRect(px + 14, py + 16, 46, 64);
      }
    });
  });
  const light = canvas(c => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, 1024, 1024);
    each((x, y, px, py) => {
      if (value(x, y, 73) > 0.38) return;
      c.fillStyle = `hsl(${32 + value(x, y, 74) * 14} 80% ${45 + value(x, y, 75) * 25}%)`;
      c.fillRect(px + 12, py + 14, 104, 100);
    });
  });
  return { map, light };
}

/** A metre of net or chain-link fence. */
export const netting = () =>
  canvas(c => {
    c.clearRect(0, 0, 128, 128);
    c.strokeStyle = '#cfd6d4';
    c.lineWidth = 1.7;
    c.beginPath();
    for (let i = -128; i <= 256; i += 16) {
      c.moveTo(i, 0);
      c.lineTo(i + 128, 128);
      c.moveTo(i + 128, 0);
      c.lineTo(i, 128);
    }
    c.stroke();
  }, 128);

/** Pictures painted on lanes, four in a row, as numbered in ARROW of lanes.ts. Up is the way the traffic goes. */
export const arrows = () =>
  canvas(c => {
    c.clearRect(0, 0, 1024, 1024);
    c.fillStyle = c.strokeStyle = '#f1efe8';
    c.lineWidth = 26;
    const head = (x: number, y: number, dx: number, dy: number) => {
      c.beginPath();
      c.moveTo(x + dx * 90, y + dy * 130);
      c.lineTo(x - dy * 52, y + dx * 90);
      c.lineTo(x + dy * 52, y - dx * 90);
      c.fill();
    };
    const picture = (n: number, draw: (x: number, y: number) => void) => draw((n % 4) * 256 + 128, n < 4 ? 0 : 512);
    const shaft = (x: number, y: number, to: number) => c.fillRect(x - 13, y + to, 26, 490 - to);
    const straight = (x: number, y: number) => {
      shaft(x, y, 140);
      head(x, y + 150, 0, -1);
    };
    const turn = (x: number, y: number, side: number) => {
      c.beginPath();
      c.moveTo(x, y + 330);
      c.quadraticCurveTo(x, y + 235, x + side * 45, y + 235);
      c.stroke();
      head(x + side * 30, y + 235, side, 0);
    };
    picture(0, (x, y) => (shaft(x + 40, y, 320), turn(x + 40, y, -1)));
    picture(1, straight);
    picture(2, (x, y) => (shaft(x - 40, y, 320), turn(x - 40, y, 1)));
    picture(3, (x, y) => (straight(x + 40, y), turn(x + 40, y, -1)));
    picture(4, (x, y) => (straight(x - 40, y), turn(x - 40, y, 1)));
    picture(5, (x, y) => (shaft(x, y, 320), turn(x, y, -1), turn(x, y, 1)));
    picture(6, (x, y) => {
      shaft(x + 50, y, 200);
      c.beginPath();
      c.arc(x, y + 200, 50, Math.PI, 0);
      c.stroke();
      head(x - 50, y + 240, 0, 1);
    });
    picture(7, (x, y) => {
      c.textAlign = 'center';
      c.font = '700 300px Arial, sans-serif';
      c.save();
      c.translate(x, y + 430);
      c.scale(0.95, 1.6);
      c.fillText('A', 0, 0);
      c.restore();
    });
  });

/** Hatching between two roads that part. */
export const chevrons = () =>
  canvas(c => {
    c.clearRect(0, 0, 256, 256);
    c.fillStyle = '#f1efe8';
    c.beginPath();
    for (const [x, y] of [[0, 90], [128, 190], [256, 90], [256, 0], [128, 100], [0, 0]]) c.lineTo(x, y);
    c.fill();
  }, 256);

/** Oil and rubber between the wheels, fading away backwards; one lane wide. */
export const stains = () =>
  canvas(c => {
    c.clearRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y++) {
      const fade = (1 - y / 128) ** 1.6;
      for (const [x, w, strength] of [[40, 48, 0.3], [18, 18, 0.16], [92, 18, 0.16]]) {
        const glow = c.createLinearGradient(x, 0, x + w, 0);
        for (const [at, a] of [[0, 0], [0.5, strength * fade], [1, 0]]) glow.addColorStop(at, `rgba(12, 11, 10, ${a})`);
        c.fillStyle = glow;
        c.fillRect(x, y, w, 1);
      }
    }
  }, 128);

/** Four metres of a steel guard rail on posts. */
export const guardRail = () =>
  canvas(c => {
    c.clearRect(0, 0, 256, 256);
    c.fillStyle = '#7c8488';
    c.fillRect(20, 40, 12, 216);
    c.fillRect(148, 40, 12, 216);
    for (const [y, h, css] of [[20, 110, '#b9c0c3'], [58, 26, '#7f888c'], [20, 8, '#dfe4e6'], [94, 8, '#dfe4e6']] as const) {
      c.fillStyle = css;
      c.fillRect(0, y, 256, h);
    }
  }, 256);

/** Faces of all road signs, four in a row, in the order of SIGNS. */
export const signFaces = () =>
  canvas(c => {
    c.clearRect(0, 0, 1024, 1024);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    const shape = (points: number[][], css: string, edge?: string, wide = 0) => {
      c.beginPath();
      for (const [x, y] of points) c.lineTo(x, y);
      c.closePath();
      c.fillStyle = css;
      c.fill();
      if (!edge) return;
      c.strokeStyle = edge;
      c.lineWidth = wide;
      c.stroke();
    };
    const disc = (r: number, css: string) => {
      c.beginPath();
      c.arc(0, 0, r, 0, 7);
      c.fillStyle = css;
      c.fill();
    };
    const [RED, BLUE, WHITE, BLACK] = ['#cc1f1f', '#1450a8', '#f7f8f8', '#17191b'];
    const warning = (up: number) => [[0, -104 * up], [108, 86 * up], [-108, 86 * up]];
    const walker = () => {
      c.lineWidth = 13;
      c.strokeStyle = BLACK;
      c.beginPath();
      for (const [a, b, d, e] of [[2, -14, -4, 26], [-4, 26, -26, 60], [-4, 26, 18, 60], [2, -8, -22, 14], [2, -8, 24, 10]]) {
        c.moveTo(a, b);
        c.lineTo(d, e);
      }
      c.stroke();
      c.beginPath();
      c.arc(4, -34, 11, 0, 7);
      c.fillStyle = BLACK;
      c.fill();
    };
    const draw: Record<string, () => void> = {
      main: () => {
        const diamond = (r: number) => [[0, -r], [r, 0], [0, r], [-r, 0]];
        shape(diamond(118), WHITE, BLACK, 4);
        shape(diamond(82), '#f2b705', BLACK, 4);
      },
      yield: () => shape(warning(-1), WHITE, RED, 26),
      crossing: () => {
        shape([[-112, -112], [112, -112], [112, 112], [-112, 112]], BLUE);
        shape([[0, -88], [92, 76], [-92, 76]], WHITE);
        walker();
      },
      noStopping: () => {
        disc(116, RED);
        disc(92, BLUE);
        c.strokeStyle = RED;
        c.lineWidth = 22;
        c.beginPath();
        c.moveTo(-70, -70);
        c.lineTo(70, 70);
        c.moveTo(70, -70);
        c.lineTo(-70, 70);
        c.stroke();
      },
      roundabout: () => {
        disc(116, BLUE);
        c.strokeStyle = WHITE;
        c.lineWidth = 18;
        for (let i = 0; i < 3; i++) {
          c.rotate((Math.PI * 2) / 3);
          c.beginPath();
          c.arc(0, 0, 58, 0.35, 1.75);
          c.stroke();
          shape([[86, 28], [30, 28], [58, -14]], WHITE);
        }
      },
      noEntry: () => {
        disc(116, RED);
        shape([[-80, -20], [80, -20], [80, 20], [-80, 20]], WHITE);
      },
      railway: () => {
        shape(warning(1), WHITE, RED, 22);
        c.fillStyle = BLACK;
        c.fillRect(-44, 28, 88, 9);
        c.fillRect(-44, 50, 88, 9);
        for (const x of [-40, -20, 0, 20, 32]) c.fillRect(x, 14, 9, 52);
      },
      works: () => {
        shape(warning(1), '#f2b705', RED, 22);
        c.fillStyle = BLACK;
        c.beginPath();
        c.arc(-6, -34, 11, 0, 7);
        c.fill();
        shape([[-12, -20], [6, -16], [14, 26], [26, 58], [12, 58], [-2, 30], [-20, 58], [-34, 58], [-14, 20]], BLACK);
        shape([[24, 58], [44, 36], [64, 58]], BLACK);
      },
    };
    SIGNS.forEach((kind, i) => {
      c.save();
      c.translate((i % 4) * 256 + 128, Math.floor(i / 4) * 256 + 128);
      if (kind.startsWith('speed')) {
        disc(116, RED);
        disc(90, WHITE);
        c.fillStyle = BLACK;
        c.font = `700 ${kind.length > 7 ? 84 : 112}px Arial, sans-serif`;
        c.fillText(kind.slice(5), 0, 8);
      } else draw[kind]();
      c.restore();
    });
  });

/** Direction boards, one below the other: an arrow and the name of the street for every way on. `fine`: 1 to be read from near by, less from afar. */
export function directions(boards: Board[], fine = 1) {
  const element = document.createElement('canvas');
  [element.width, element.height] = [512 * fine, 232 * fine * boards.length];
  const c = element.getContext('2d')!;
  c.scale(fine, fine);
  c.fillStyle = '#1450a8';
  c.fillRect(0, 0, 512, 232 * boards.length);
  boards.forEach(({ l, f, r }, i) => {
    const top = i * 232;
    c.strokeStyle = c.fillStyle = '#f7f8f8';
    c.lineWidth = 5;
    c.strokeRect(8, top + 8, 496, 216);
    const lines = [[f, 0], [l, -1], [r, 1]].filter(([text]) => text) as [string, number][];
    lines.forEach(([text, turn], n) => {
      const y = top + 116 + (n - (lines.length - 1) / 2) * 66;
      const x = turn > 0 ? 466 : 46;
      c.save();
      c.translate(x, y);
      c.rotate((turn * Math.PI) / 2);
      c.fillRect(-5, -12, 10, 36);
      c.beginPath();
      c.moveTo(0, -28);
      c.lineTo(20, -2);
      c.lineTo(-20, -2);
      c.fill();
      c.restore();
      c.font = '600 40px Arial, sans-serif';
      c.textBaseline = 'middle';
      c.textAlign = turn > 0 ? 'right' : 'left';
      c.fillText(text, turn > 0 ? 428 : 84, y + 3, 400);
    });
  });
  const texture = new CanvasTexture(element);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return handOverPictures(texture);
}

/** Two metres of white railing. */
export const railing = () =>
  canvas(c => {
    c.clearRect(0, 0, 256, 256);
    c.fillStyle = '#eef0f0';
    c.fillRect(0, 14, 256, 14);
    c.fillRect(0, 205, 256, 12);
    for (let x = 8; x < 256; x += 21) c.fillRect(x, 20, 6, 192);
    c.fillStyle = '#2f7d9a';
    c.fillRect(0, 0, 16, 256);
  }, 256);

/** Red letters on nothing, eight times as wide as high. */
export const lettering = (text: string) =>
  canvas(c => {
    c.clearRect(0, 0, 1024, 1024);
    c.fillStyle = '#c4242c';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.scale(0.125, 1);
    c.font = '700 760px Georgia, serif';
    c.fillText(text, 4096, 540, 7800);
  }, 1024);

/** Board over an entrance. */
/** A plate on a shut gate, three times as wide as high. */
export const plate = (text: string, below: string) =>
  canvas(c => {
    c.fillStyle = '#f4f1e8';
    c.fillRect(0, 0, 512, 512);
    c.fillStyle = '#b3261e';
    c.fillRect(0, 0, 512, 300);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.scale(1 / 3, 1);
    c.fillStyle = '#ffffff';
    c.font = '700 190px system-ui, sans-serif';
    c.fillText(text, 768, 155, 1420);
    c.fillStyle = '#26241f';
    c.font = '600 130px system-ui, sans-serif';
    c.fillText(below, 768, 408, 1420);
  }, 512);

export const nameBoard = (text: string) =>
  canvas(c => {
    c.fillStyle = '#17345c';
    c.fillRect(0, 0, 1024, 1024);
    c.fillStyle = '#f3e6bf';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    // Ten times as wide as high.
    c.scale(0.16, 1);
    const words = text.split(' ');
    const half = text.length > 34 ? Math.ceil(words.length / 2) : words.length;
    const lines = [words.slice(0, half).join(' '), words.slice(half).join(' ')].filter(Boolean);
    c.font = `600 ${lines.length > 1 ? 400 : 560}px Georgia, serif`;
    lines.forEach((l, i) => c.fillText(l, 3200, 512 + (i - (lines.length - 1) / 2) * 440, 6100));
  }, 1024);

/** Paint for a third of the length, gap for the rest. */
export const dashes = () =>
  canvas(c => {
    c.clearRect(0, 0, 64, 64);
    c.fillStyle = '#fff';
    c.fillRect(0, 0, 64, 24);
  }, 64);
function asphalt(c: CanvasRenderingContext2D, css: string) {
  c.fillStyle = css;
  c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 26_000; i++) {
    c.fillStyle = i % 2 ? '#ffffff14' : '#0000001c';
    c.fillRect(value(i, 1, 1) * 512, value(i, 2, 2) * 512, 2, 2);
  }
  // Patches and cracks.
  for (let i = 0; i < 5; i++) {
    c.fillStyle = i % 2 ? '#00000014' : '#ffffff0a';
    c.fillRect(value(i, 3, 3) * 400, value(i, 4, 4) * 400, 40 + value(i, 5, 5) * 70, 30 + value(i, 6, 6) * 80);
  }
  c.strokeStyle = '#00000040';
  for (let i = 0; i < 5; i++) {
    let [x, y] = [60 + value(i, 7, 7) * 390, 60 + value(i, 8, 8) * 200];
    c.beginPath();
    c.moveTo(x, y);
    for (let k = 0; k < 14; k++) c.lineTo((x += (value(i, k, 9) - 0.5) * 22), (y += value(i, k, 10) * 16));
    c.stroke();
  }
}

/** Paving slabs; one repeat is as long as the pavement is wide. */
export const paving = () =>
  canvas(c => {
    c.fillStyle = '#77716a';
    c.fillRect(0, 0, 512, 512);
    for (let x = 0; x < 8; x++) {
      for (let y = 0; y < 8; y++) {
        const red = (x + y) % 4 === 0;
        c.fillStyle = `hsl(${red ? 14 : 34} ${red ? 26 : 9}% ${(red ? 52 : 64) + value(x, y, 1) * 9}%)`;
        c.fillRect(x * 64 + 1, y * 64 + 1, 62, 62);
        c.fillStyle = '#ffffff20';
        c.fillRect(x * 64 + 1, y * 64 + 1, 62, 3);
      }
    }
  }, 512);

/** Cracks in old asphalt, black on nothing, for a piece of eleven metres: long ones that wander and fork, and places where they close into a net. */
export const cracks = () =>
  canvas(c => {
    const size = 1024;
    c.clearRect(0, 0, size, size);
    c.lineCap = c.lineJoin = 'round';
    /** Drawn once more beyond every edge, so that the pieces fit together. */
    const stroke = (points: [number, number][], wide: number, css: string) => {
      c.strokeStyle = css;
      c.lineWidth = wide;
      for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {
        c.beginPath();
        points.forEach(([x, y]) => c.lineTo(x + ox, y + oy));
        c.stroke();
      }
    };
    const crack = (x: number, y: number, angle: number, steps: number, salt: number, forks: number) => {
      const points: [number, number][] = [[x, y]];
      for (let i = 0; i < steps; i++) {
        // It keeps its way and goes by short straight pieces, as stone breaks.
        angle += (value(i, salt, 61) - 0.5) * 0.24;
        const jag = angle + (value(i, salt, 60) - 0.5) * 1.9, far = 6 + value(i, salt, 59) * 15;
        x += Math.cos(jag) * far;
        y += Math.sin(jag) * far;
        points.push([x, y]);
        if (forks && value(i, salt, 62) > 0.93) crack(x, y, angle + (value(i, salt, 63) > 0.5 ? 0.9 : -0.9), steps >> 1, salt * 31 + i, forks - 1);
      }
      stroke(points, 4, '#00000028');
      stroke(points, 1.5, '#000000d8');
    };
    for (let i = 0; i < 9; i++) crack(value(i, 1, 64) * size, value(i, 2, 64) * size, (i % 2 ? 0 : Math.PI / 2) + value(i, 3, 64) * 0.7, 46, i + 1, 2);
    // Where lorries stand the cracks close into cells as big as a hand.
    for (let n = 0; n < 4; n++) {
      const [cx, cy, wide] = [value(n, 4, 65) * size, value(n, 5, 65) * size, 70 + value(n, 6, 65) * 70];
      const knot = (i: number, j: number): [number, number] => [cx + (i + value(i + 20, j + 20 * n, 66) * 0.8) * 17, cy + (j + value(i + 20, j + 20 * n, 67) * 0.8) * 17];
      for (let i = -8; i < 8; i++) for (let j = -8; j < 8; j++) if (Math.hypot(i, j) * 17 < wide * (0.7 + value(i, j, 68) * 0.4)) {
        if (value(i, j, 69) > 0.15) stroke([knot(i, j), knot(i + 1, j)], 1.5, '#000000d0');
        if (value(i, j, 70) > 0.15) stroke([knot(i, j), knot(i, j + 1)], 1.5, '#000000d0');
      }
    }
  }, 1024);

/** A broken patch of asphalt with gravel inside. */
export const pothole = () =>
  canvas(c => {
    c.clearRect(0, 0, 256, 256);
    const blob = (scale: number, css: string) => {
      c.fillStyle = css;
      c.beginPath();
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2;
        const r = 104 * scale * (0.72 + value(i, 1, 41) * 0.28);
        c.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r);
      }
      c.fill();
    };
    blob(1.15, '#3a3a3a66');
    blob(1, '#85807a');
    blob(0.9, '#231f1b');
    blob(0.72, '#3d3529');
    for (let i = 0; i < 160; i++) {
      const [a, d] = [value(i, 2, 42) * 7, value(i, 3, 43) * 66];
      c.fillStyle = `hsl(32 14% ${26 + value(i, 4, 44) * 34}%)`;
      c.fillRect(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 3 + value(i, 5, 45) * 5, 3 + value(i, 6, 46) * 4);
    }
  }, 256);
export const manhole = () =>
  canvas(c => {
    c.clearRect(0, 0, 128, 128);
    for (const [radius, css] of [[62, '#2b2c2d'], [56, '#67686a'], [50, '#4a4b4d']] as const) {
      c.fillStyle = css;
      c.beginPath();
      c.arc(64, 64, radius, 0, 7);
      c.fill();
    }
    c.fillStyle = '#707274';
    for (let x = 0; x < 7; x++) for (let y = 0; y < 7; y++) if (Math.hypot(x - 3, y - 3) < 3.4) c.fillRect(24 + x * 12, 24 + y * 12, 7, 7);
  }, 128);

/** Posters on the billboards, as the city wants them. */
export const posters = () =>
  (city.signs?.posters ?? []).map(([text, back, ink]) => {
    const texture = canvas(c => {
      c.fillStyle = back;
      c.fillRect(0, 0, 512, 512);
      c.fillStyle = `${ink}22`;
      for (let i = 0; i < 6; i++) {
        c.beginPath();
        c.arc(70 + i * 90, 470, 90 + (i % 3) * 30, 0, 7);
        c.fill();
      }
      c.fillStyle = ink;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      // The poster is twice as wide as high.
      c.scale(0.5, 1);
      c.font = '700 108px system-ui, sans-serif';
      const words = text.split(' ');
      const lines = words.length > 2 ? [words.slice(0, 2).join(' '), words.slice(2).join(' ')] : [text];
      lines.forEach((l, i) => c.fillText(l, 512, 256 + (i - (lines.length - 1) / 2) * 130, 960));
    }, 512);
    return texture;
  });

const board = (text: string, css: string) =>
  canvas(c => {
    c.fillStyle = css;
    c.fillRect(0, 0, 512, 512);
    c.fillStyle = '#fff';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    // The board is three times as wide as high.
    c.scale(1 / 3, 1);
    text.split('/').forEach((line, i, all) => {
      c.font = `700 ${i ? 130 : 210}px system-ui, sans-serif`;
      c.fillText(line, 768, 256 + (i - (all.length - 1) / 2) * 230, 1440);
    });
  }, 512);
export const serviceBoards = () => ({ hospital: board(city.signs?.hospital ?? 'Больница', '#c8202a'), police: board(city.signs?.police ?? 'Полиция', '#123f8f'), fire: board(city.signs?.fire ?? 'Пожарная часть', '#c8202a') });

/** What little light gets under a car: dark as far as its body reaches, gone half a metre beyond it. Stretched over 5.4 by 2.7 metres. */
export const contact = () =>
  canvas(c => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, 128, 128);
    // Laid one over another, each a little smaller than the one before.
    const steps = 24;
    for (let i = 1; i <= steps; i++) {
      const [x, z] = [(12 * i) / steps, (24 * i) / steps];
      const light = Math.round(255 * (i / steps) ** 1.7);
      c.fillStyle = `rgb(${light}, ${light}, ${light})`;
      c.beginPath();
      c.roundRect(x, z, 128 - x * 2, 128 - z * 2, 26 - (12 * i) / steps);
      c.fill();
    }
  }, 128);
/** Soft round spot for street lamps. */
/** Fades from opaque at the top to nothing at the bottom. */
export const fade = () =>
  canvas(c => {
    const g = c.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.4, '#6a6a6a');
    g.addColorStop(1, '#000000');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
  }, 64);

export const spot = () =>
  canvas(c => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.35, '#888888');
    g.addColorStop(1, '#000000');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  }, 128);
