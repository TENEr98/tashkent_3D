import { type PointerEvent, useRef, useState } from 'react';
import './stick.css';

/** In radii of the handle: nearer to its middle a thumb rests, and this far over its rim one runs. */
const [REST, RUN] = [0.15, 1.7];

/**
 * A round handle for the left thumb: it is pushed to where one wants to go, and the further the faster. The same on the street, at the wheel, in the
 * metro and in rooms, so that it has to be learnt once. Only on touch screens; `hint` stands over it until it is touched.
 */
export function Stick({ name, hint, onLead }: { name: string; hint: string; /** Forward and to the right, -1 to 1. */ onLead(ahead: number, aside: number, fast: boolean): void }) {
  const knob = useRef<HTMLElement>(null);
  const [told, setTold] = useState(false);
  const push = (e: PointerEvent<HTMLDivElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const { left, top, width } = e.currentTarget.getBoundingClientRect(), r = width / 2, x = (e.clientX - left) / r - 1, y = (e.clientY - top) / r - 1;
    const far = Math.hypot(x, y), strong = Math.min(1, Math.max(0, far - REST) / (1 - REST)) / (far || 1), shown = Math.min(1, 0.62 / (far || 1)) * r;
    knob.current!.style.translate = `${x * shown}px ${y * shown}px`;
    onLead(-y * strong, x * strong, far > RUN);
  };
  return (
    <>
      <div
        className="stick" role="group" aria-label={name}
        onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); setTold(true); push(e); }}
        onPointerMove={push}
        onLostPointerCapture={() => { knob.current!.style.translate = ''; onLead(0, 0, false); }}
        onContextMenu={e => e.preventDefault()}
      >
        <svg viewBox="-10 -10 20 20" aria-hidden="true"><path d="M-1.300-7.300 0-8.600 1.300-7.300M-1.300 7.300 0 8.600 1.300 7.300M-7.300-1.300-8.600 0-7.300 1.300M7.300-1.300 8.600 0 7.300 1.300" /></svg>
        <i ref={knob} />
      </div>
      {!told && <p className="stick-hint">{hint}</p>}
    </>
  );
}
