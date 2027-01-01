import * as THREE from 'three';
import { city } from '../city.ts';
import type { Line } from './line.ts';
import type { Papers } from './salon.ts';

// What is written and drawn inside a car.

function sheet(width: number, height: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  draw(canvas.getContext('2d')!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  // The shapes come from a file, where pictures begin at the top.
  texture.flipY = false;
  return texture;
}
const FONT = '"Helvetica Neue", Arial, sans-serif';

/** The stations of a line in a row, as over the windows of a car; where one changes the ring is empty. */
function scheme({ stops, colour }: Line) {
  return sheet(2048, 182, c => {
    c.fillStyle = '#f4f4f0';
    c.fillRect(0, 0, 2048, 182);
    const at = (i: number) => 90 + (i * (2048 - 180)) / (stops.length - 1);
    c.strokeStyle = colour;
    c.lineWidth = 12;
    c.beginPath();
    c.moveTo(at(0), 91);
    c.lineTo(at(stops.length - 1), 91);
    c.stroke();
    c.textAlign = 'center';
    stops.forEach(({ name, change }, i) => {
      c.beginPath();
      c.arc(at(i), 91, change.length ? 15 : 11, 0, 7);
      c.fillStyle = change.length ? '#ffffff' : colour;
      c.fill();
      c.lineWidth = 6;
      c.stroke();
      c.fillStyle = '#1b2226';
      const wide = ((2048 - 180) / (stops.length - 1)) * 1.9;
      let size = 32;
      do c.font = `600 ${--size}px ${FONT}`; while (c.measureText(name).width > wide && size > 16);
      c.fillText(name, Math.max(c.measureText(name).width / 2 + 8, Math.min(2040 - c.measureText(name).width / 2, at(i))), i % 2 ? 156 : 48);
    });
  });
}

export function papersOf(line: Line): Papers {
  const { car } = city.metro ?? {};
  const number = sheet(256, 72, c => {
    c.fillStyle = '#e6e4db';
    c.fillRect(0, 0, 256, 72);
    c.fillStyle = '#4a4a48';
    c.font = `500 44px ${FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(car ? `· ${car.number} ·` : '', 128, 38);
  });
  const words = sheet(512, 112, c => {
    c.fillStyle = '#e9c93c';
    c.textAlign = 'center';
    (car?.doors ?? []).forEach((text, i) => {
      let size = 52;
      do c.font = `700 ${--size}px ${FONT}`; while (c.measureText(text).width > 496);
      c.fillText(text, 256, 46 + i * 52);
    });
  });
  const posters = sheet(1024, 1366, c => {
    for (let n = 0; n < 4; n++) {
      c.save();
      c.translate((n % 2) * 512, Math.floor(n / 2) * 683);
      c.beginPath();
      c.rect(0, 0, 512, 683);
      c.clip();
      c.fillStyle = '#f2f1ec';
      c.fillRect(0, 0, 512, 683);
      car?.poster?.(c, 512, 683, n);
      c.restore();
    }
  });
  return { posters, scheme: scheme(line), number, words };
}
