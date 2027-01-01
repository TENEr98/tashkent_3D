/** "3 ч 10 мин" */
export function duration(minutes: number) {
  const total = Math.round(minutes);
  const [h, m] = [Math.floor(total / 60), total % 60];
  return [h && `${h} ч`, (m || !h) && `${m} мин`].filter(Boolean).join(' ');
}

/** "350 м", "1,2 км" */
export const metres = (m: number) => (m < 995 ? `${Math.round(m / 10) * 10} м` : `${(m / 1000).toLocaleString('ru', { maximumFractionDigits: 1 })} км`);
