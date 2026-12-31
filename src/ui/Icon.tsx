const SHAPES = {
  walk: <><circle cx="13" cy="4" r="1.8" /><path d="M12.5 8 9 10.5V14M12.5 8l-1 6.5L8 21M11.5 14.5l3.5 2.5 1 4M12.5 8l2.5 3.5 3.5 1" /></>,
  car: <path d="M4 16v-3.5l2-5.5h12l2 5.5V16zM4 12.5h16M6 16v2.5M18 16v2.5M7.2 14.3h1M15.8 14.3h1" />,
  metro: <path d="M4 18 8.5 6 12 13.5 15.5 6 20 18M2.5 18h4M17.5 18h4" />,
  site: <path d="M7 21V3M7 5h13M7 3 3 7h4M7 3l9 2M17 5v6M15 11h4v3h-4zM4 21h6" />,
  tea: <path d="M7.5 9.5h9a4.5 4.5 0 0 1 0 9h-9a4.5 4.5 0 0 1 0-9zM9 9.5c.5-2 5.5-2 6 0M12 7.800V6.5M4 12.5 2 9.5M20.5 11.5c2.300 0 2.300 4 0 4" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
};

export const Icon = ({ name }: { name: keyof typeof SHAPES }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{SHAPES[name]}</svg>
);
