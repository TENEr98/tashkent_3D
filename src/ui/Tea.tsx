import { useEffect } from 'react';
import './tea.css';

/** A cotton boll, the pattern of every teapot in Tashkent. */
const Cotton = ({ x, y, boll, leaf }: { x: number; y: number; boll: string; leaf: string }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d="M0 9V0M0 5-6-1M0 5l6-6" stroke={leaf} strokeWidth="1.8" fill="none" />
    <g fill={boll}>
      {[[-6.5, -2], [-4, -7], [0, -9], [4, -7], [6.5, -2], [0, -3]].map(([cx, cy]) => <circle key={`${cx} ${cy}`} cx={cx} cy={cy} r="3.2" />)}
    </g>
  </g>
);

/**
 * While the city is being built the guest is poured some tea. `share`: from 0 to 1.
 * The bowl ends up half full: a full one is a polite hint that it is time to go home.
 */
export function Tea({ share, onServed }: { share: number; onServed(): void }) {
  const ready = share >= 1;
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(onServed, 3000);
    return () => clearTimeout(timer);
  }, [ready]);
  return (
    <div className={`tea${ready ? ' ready' : ''}`} aria-hidden="true">
      <svg viewBox="20 0 222 150" width="148" height="100">
        <defs><clipPath id="cup"><path d="M51 97C53 121 67 134 77 136h22c10-2 24-15 26-39z" /></clipPath></defs>
        <path d="M48 96c2 26 18 40 28 42v5h24v-5c10-2 26-16 28-42z" fill="#f4f6f8" />
        <path className="stream" d="M88 68V136" />
        <g clipPath="url(#cup)">
          <g className="level" style={{ transform: `translateY(${(1 - share / 2) * 37}px)` }}>
            <path className="wave" d="M28 101q10-3 20 0t20 0 20 0 20 0 20 0 20 0 20 0V160H28z" />
          </g>
        </g>
        <g stroke="#17409a" fill="none" strokeWidth="1.6"><path d="M50 104c25 7 51 7 76 0M78 137h20" /></g>
        <Cotton x={88} y={122} boll="#17409a" leaf="#c98a24" />
        <ellipse cx="88" cy="96.5" rx="40" ry="3.5" fill="none" stroke="#d9a441" strokeWidth="1.8" />
        <g className="steam"><path d="M74 86q-6-8 0-16t0-16" /><path d="M88 82q-6-8 0-16t0-16" /><path d="M102 86q-6-8 0-16t0-16" /></g>
        <g transform="translate(160 57)">
          <g className="pot">
            <path d="M33-13c34-17 34 36-1 29" fill="none" stroke="#17409a" strokeWidth="7" />
            <path d="M-32 13c-20 0-20-27-38-39l5-6c21 7 24 24 36 26z" fill="#17409a" />
            <path d="M-20 31h40l-4 6h-32z" fill="#0f2f78" />
            <ellipse rx="40" ry="33" fill="#17409a" />
            <path d="M-21-28C-14-42 14-42 21-28z" fill="#1d4db4" />
            <circle cy="-42" r="5" fill="#d9a441" />
            <path d="M-23-27c15 5 31 5 46 0M-31 21c20 8 42 8 62 0" fill="none" stroke="#d9a441" strokeWidth="1.8" />
            <Cotton x={-15} y={3} boll="#f4f6f8" leaf="#d9a441" />
            <Cotton x={13} y={3} boll="#f4f6f8" leaf="#d9a441" />
          </g>
        </g>
      </svg>
      <p><b>{ready ? 'Чай готов' : 'Xush kelibsiz!'}</b>{ready ? 'Налили немного: так уважают гостя' : 'Наливаем чай, пока строится город'}</p>
    </div>
  );
}
