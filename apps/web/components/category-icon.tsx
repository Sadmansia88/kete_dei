import type { ServiceCategory } from '@ketedei/types';

/** `m` marks the part that moves; `--tool` says how. Gold is the material: soap, dye, thread, polish. */
const move = (name: string) => ({ '--tool': name }) as React.CSSProperties;
const gold = { fill: 'var(--gold)', stroke: 'none' };

const DRAWINGS: Record<ServiceCategory, React.ReactNode> = {
  haircut: <>
    <g className="m" style={{ ...move('snip-a'), transformOrigin: '50% 45%' }}><circle cx="15" cy="37" r="5" /><path d="M18 33 32 8" /></g>
    <g className="m" style={{ ...move('snip-b'), transformOrigin: '50% 45%' }}><circle cx="33" cy="37" r="5" /><path d="M30 33 16 8" /></g>
    <circle cx="24" cy="22.5" r="2" style={gold} />
  </>,
  shave: <>
    <path d="M9 40c6-3 12-3 18 0" style={{ stroke: 'var(--gold)', strokeWidth: 5 }} />
    <g className="m" style={move('swipe')}><path d="M20 8h21v9H20z" /><path d="M20 12.500 9 27" /><path d="M24 17v3h13v-3" /></g>
  </>,
  beard: <>
    <path d="M10 14c0 18 5 27 14 27s14-9 14-27c-2 6-5 9-8 9-2.500 0-4-1.500-6-1.500S20.500 23 18 23c-3 0-6-3-8-9Z" style={{ fill: 'var(--gold)' }} />
    <g className="m" style={move('grow')}><path d="M20 28.500h8" /></g><path d="M15 9h4M29 9h4" />
  </>,
  kids: <>
    <circle cx="24" cy="26" r="14" /><path d="M19 27v1M29 27v1M19.500 33c3 2.500 6 2.500 9 0" />
    <g className="m" style={{ ...move('tilt'), transformOrigin: '50% 100%' }}><path d="M24 12c-5-1-5-8 0-7 4 1 3 5 0 5" style={{ stroke: 'var(--gold)', strokeWidth: 3.5 }} /></g>
  </>,
  styling: <>
    <path d="M22 11h-3a9 9 0 0 0 0 18h3l12-3V14Z" /><path d="M17 29l2 12h6l-2-12" /><circle cx="19" cy="20" r="3" style={gold} />
    <g className="m" style={move('puff')}><path d="M38 15h5M38 20h6M38 25h5" style={{ stroke: 'var(--gold)' }} /></g>
  </>,
  hair_color: <>
    <path d="M7 27h26a13 13 0 0 1-26 0Z" /><path d="M12 32h16" style={{ stroke: 'var(--gold)', strokeWidth: 5 }} />
    <g className="m" style={move('swipe')}><path d="M40 6 28 20" /><path d="m30 15 4 4-6 8-5-5Z" style={{ fill: 'var(--gold)' }} /></g>
  </>,
  hair_treatment: <>
    <path d="M14 20h16v22H14z" /><path d="M18 20v-5h8v5M22 15v-5h9" /><path d="M14 29h16v8H14z" style={{ fill: 'var(--gold)' }} />
    <g className="m" style={move('lift')}><circle cx="37" cy="19" r="2.500" /><circle cx="41" cy="28" r="1.500" /></g>
  </>,
  massage: <>
    <circle cx="24" cy="29" r="12" /><path d="M20 33c2.500 2 5.500 2 8 0M19 27h2M27 27h2" />
    <g className="m" style={move('grow')}><path d="M9 20c1-7 6-12 11-13M39 20c-1-7-6-12-11-13" style={{ stroke: 'var(--gold)', strokeWidth: 3.5 }} /></g>
  </>,
  facial: <>
    <path d="M12 18c0-14 24-14 24 0 0 12-5 24-12 24S12 30 12 18Z" /><path d="M14 27c6-3 14-3 20 0-1.500 8-5.500 14-10 14S15.500 35 14 27Z" style={{ ...gold }} /><path d="M20 34c2.500 1.500 5.500 1.500 8 0M18 20h3M27 20h3" />
    <g className="m" style={move('grow')}><path d="M41 7v6M38 10h6" /></g>
  </>,
  threading: <>
    <path d="M8 34c8-7 22-7 32 0-10-4-22-4-32 0Z" style={{ fill: 'currentColor' }} />
    <g className="m" style={move('lift')}><path d="M10 10 34 24M38 10 14 24" style={{ stroke: 'var(--gold)' }} /><circle cx="24" cy="18" r="1.500" /></g>
  </>,
  nails: <>
    <path d="M13 24h16v17a2 2 0 0 1-2 2H15a2 2 0 0 1-2-2Z" style={{ fill: 'var(--gold)' }} /><path d="M17 24v-4h8v4" />
    <g className="m" style={move('lift')}><path d="M17.500 20 19 6h4l1.500 14Z" /></g><path d="M36 20c4 0 6 3 6 7v8h-6" />
  </>,
  makeup: <>
    <path d="M15 27h18v15H15z" /><path d="M18 20h12v7H18z" />
    <g className="m" style={move('lift')}><path d="M20 20v-9l8-5v14Z" style={{ fill: 'var(--gold)' }} /></g>
  </>,
  other: <>
    <g className="m" style={move('slide')}><path d="M7 14h34v8H7z" style={{ fill: 'var(--gold)' }} /><path d="M11 22v12M17 22v12M23 22v12M29 22v12M35 22v12" /></g>
  </>,
};

export function CategoryIcon({ category, className = 'size-10' }: { category: ServiceCategory; className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden className={`tool shrink-0 overflow-visible ${className}`} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      {DRAWINGS[category]}
    </svg>
  );
}
