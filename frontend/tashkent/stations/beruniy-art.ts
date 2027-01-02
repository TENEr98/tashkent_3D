import { relief } from '../../../engine/metro/relief.ts';

// Beruniy: his name on the wall upstairs as the sculptor A. Khatamov set it in brass, in Arabic writing; drawing our own.

export const NAME = { wide: 3.6, high: 1.2 };
/** The name in Arabic letters as heights: white stands out. */
export const name = () => relief((c, wide, high) => {
  c.fillStyle = '#000000';
  c.fillRect(0, 0, wide, high);
  c.fillStyle = '#ffffff';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.direction = 'rtl';
  c.font = `500 ${Math.round(high * 0.62)}px "Geeza Pro", "Noto Naskh Arabic", "Traditional Arabic", "Times New Roman", serif`;
  const real = c.measureText('ابو ريحان بيروني').width;
  c.translate(wide / 2, high * 0.46);
  c.scale(Math.min(1, (wide * 0.94) / real), 1);
  c.fillText('ابو ريحان بيروني', 0, 0);
}, [1024, Math.round((1024 * NAME.high) / NAME.wide)], { depth: 0.03, span: NAME.wide, soft: 2 });
