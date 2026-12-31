import { CanvasTexture, NoColorSpace, RepeatWrapping, SRGBColorSpace } from 'three';
import { LOGGIAS, TEXTURE_WINDOWS as N } from './geometry.ts';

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
  return texture;
}

/** Fixed pseudo-random pattern, so a wall looks the same by day, by night and on every visit. */
const value = (x: number, y: number, salt: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + salt * 74.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Day and night image of the same wall. Cell corners stay plain wall: roofs sample them. */
export function facade(glass: boolean) {
  const [left, top, width, height] = glass ? [5, 6, STEP - 10, STEP - 20] : [34, 28, 60, 66];
  const each = (paint: (x: number, y: number, px: number, py: number) => void) => {
    for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) paint(x, y, x * STEP + left, y * STEP + top);
  };
  const loggia = (x: number) => !glass && LOGGIAS.includes(x);
  const map = canvas(c => {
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
  const light = canvas(c => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, SIZE, SIZE);
    each((x, y, px, py) => {
      if (value(x, y, 2) > 0.36) return;
      c.fillStyle = `hsl(${30 + value(x, y, 3) * 18} 85% ${38 + value(x, y, 4) * 30}%)`;
      if (loggia(x)) c.fillRect(px - 24, py - 12, width + 49, 45);
      else c.fillRect(px, py, width, height);
    });
  });
  const relief = normals(c => {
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
    const height = c.getImageData(0, 0, SIZE, SIZE).data;
    const out = c.createImageData(SIZE, SIZE);
    const at = (x: number, y: number) => height[(((y + SIZE) % SIZE) * SIZE + ((x + SIZE) % SIZE)) * 4] / 255;
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const dx = (at(x - 2, y) - at(x + 2, y)) * 1.6;
        const dy = (at(x, y + 2) - at(x, y - 2)) * 1.6;
        const length = Math.hypot(dx, dy, 1);
        out.data.set([(dx / length) * 127 + 128, (dy / length) * 127 + 128, 127 / length + 128, 255], (y * SIZE + x) * 4);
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

/** Lane arrows side by side: left, straight on, right. Up is the way the traffic goes. */
export const arrows = () =>
  canvas(c => {
    c.clearRect(0, 0, 768, 768);
    c.fillStyle = '#f1efe8';
    for (const [i, turn] of [-1, 0, 1].entries()) {
      const x = i * 256 + 128;
      if (!turn) {
        c.fillRect(x - 14, 230, 28, 500);
        c.beginPath();
        c.moveTo(x, 30);
        c.lineTo(x + 62, 260);
        c.lineTo(x - 62, 260);
        c.fill();
        continue;
      }
      c.fillRect(x - turn * 34 - 14, 230, 28, 500);
      c.fillRect(Math.min(x - turn * 34, x + turn * 40) - (turn < 0 ? 0 : 14), 205, 86, 52);
      c.beginPath();
      c.moveTo(x + turn * 116, 231);
      c.lineTo(x + turn * 34, 80);
      c.lineTo(x + turn * 34, 382);
      c.fill();
    }
  }, 768);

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

/** Invented posters: no real brands. */
export const posters = () =>
  ([['Живой Ташкент', '#0d6b78', '#ffffff'], ['Место для рекламы', '#f2c230', '#1d1d1d'], ['Toshkent, seni sevaman!', '#c8323c', '#ffffff'], ['Берегите деревья', '#2f7d46', '#f6ffe9'], ['Плов по пятницам', '#e8e0cf', '#7a2d18']] as const).map(([text, back, ink]) => {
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
export const serviceBoards = () => ({ hospital: board('SHIFOXONA/Больница', '#c8202a'), police: board('MILITSIYA/Милиция', '#123f8f'), fire: board('101/Пожарная часть', '#c8202a') });

/** Soft round spot for street lamps. */
export const spot = () =>
  canvas(c => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.35, '#888888');
    g.addColorStop(1, '#000000');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  }, 128);
