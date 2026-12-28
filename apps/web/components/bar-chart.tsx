'use client';

import { useState } from 'react';
import { cn } from '@/lib/utils';

type Point = { label: string; value: number; text: string };
type Props = { title: string; points: Point[]; top: number; formatted: { top: string; middle: string; zero: string }; table: { summary: string; first: string; second: string } };

/** One measure over days. The same numbers are in the table underneath, so nothing depends on hovering. */
export function BarChart({ title, points, top, formatted, table }: Props) {
  const [active, setActive] = useState<number | null>(null);
  const shown = active === null ? null : points[active];
  const move = (by: number) => setActive((i) => Math.min(Math.max((i ?? (by > 0 ? -1 : points.length)) + by, 0), points.length - 1));
  return (
    <figure className="grid gap-3">
      <figcaption className="text-xl font-bold">{title}</figcaption>
      <div className="grid grid-cols-[auto_1fr] gap-x-3">
        <div aria-hidden className="flex h-48 flex-col justify-between text-right text-sm text-muted tabular-nums [&>*]:leading-none"><span>{formatted.top}</span><span>{formatted.middle}</span><span>{formatted.zero}</span></div>
        <div role="group" aria-label={title} tabIndex={0} className="relative h-48" onPointerLeave={() => setActive(null)} onBlur={() => setActive(null)}
          onKeyDown={(e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); move(e.key === 'ArrowRight' ? 1 : -1); } }}>
          {[0, 50, 100].map((y) => <span key={y} aria-hidden className="absolute inset-x-0 border-t border-line" style={{ bottom: `${y}%` }} />)}
          <div aria-hidden className="absolute inset-0 flex items-stretch">
            {points.map((p, i) => (
              <span key={p.label} onPointerEnter={() => setActive(i)} onPointerDown={() => setActive(i)} className="flex min-w-0 flex-1 items-end justify-center px-px">
                <span className={cn('w-full max-w-6 rounded-t-[4px] bg-gold-ink transition-opacity', active !== null && active !== i && 'opacity-50')} style={{ height: `${(p.value / top) * 100}%`, minHeight: p.value > 0 ? 2 : 0 }} />
              </span>
            ))}
          </div>
          {shown && (
            <div role="status" className="pointer-events-none absolute top-0 z-10 rounded-md border border-line bg-surface px-3 py-2 text-sm whitespace-nowrap shadow-md"
              style={active! < points.length / 2 ? { left: `${((active! + 1) / points.length) * 100}%` } : { right: `${(1 - active! / points.length) * 100}%` }}>
              <strong className="block tabular-nums">{shown.text}</strong><span className="text-muted">{shown.label}</span>
            </div>
          )}
        </div>
        <span />
        <p aria-hidden className="flex justify-between pt-2 text-sm text-muted"><span>{points[0]?.label}</span>{points.length > 1 && <span>{points.at(-1)?.label}</span>}</p>
      </div>
      <details>
        <summary className="cursor-pointer text-sm underline">{table.summary}</summary>
        <table className="mt-3 w-full max-w-md text-sm">
          <thead><tr className="border-b border-line text-left"><th className="py-2 font-semibold">{table.first}</th><th className="py-2 text-right font-semibold">{table.second}</th></tr></thead>
          <tbody>{points.map((p) => <tr key={p.label} className="border-b border-line"><td className="py-2">{p.label}</td><td className="py-2 text-right tabular-nums">{p.text}</td></tr>)}</tbody>
        </table>
      </details>
    </figure>
  );
}
