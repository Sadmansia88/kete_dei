'use client';

import { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { formatNumber } from '@ketedei/business-logic';
import { useI18n } from '@/components/i18n-provider';
import { cn } from '@/lib/utils';

const YOURS = 7;
const FIRST = 3;

/** Shows the idea of the whole product: the line moves while you are somewhere else. Plays once, then waits to be asked. */
export function SerialDemo() {
  const { t, locale } = useI18n();
  const [now, setNow] = useState(FIRST);
  const turn = now === YOURS;
  useEffect(() => {
    if (turn) return;
    const timer = setTimeout(() => setNow((n) => n + 1), 1700);
    return () => clearTimeout(timer);
  }, [now, turn]);
  const n = (v: number) => formatNumber(v, locale);
  const people = Array.from({ length: YOURS - FIRST }, (_, i) => FIRST + i);
  return (
    <figure className="w-full max-w-sm justify-self-center lg:justify-self-end">
      <figcaption className="mb-3 flex items-baseline justify-between gap-3 text-sm text-muted"><span>{t('demo.title')}</span><span>{t('demo.example')}</span></figcaption>
      <div aria-hidden className="torn rounded-t-lg bg-[#f5f1e9] pb-8 text-[#171717]">
        <div className="pole h-3 rounded-t-lg" />
        <div className="grid justify-items-center px-6 pt-6 text-center">
          <span className="text-base">{t('demo.yours')}</span>
          <span className="font-heading text-8xl leading-none font-extrabold tabular-nums">{n(YOURS)}</span>
        </div>
        <div className="mx-6 mt-5 grid grid-cols-2 border-y-2 border-dashed border-[#8c867c] py-4 text-center">
          <div><p className="text-sm">{t('bk.now')}</p><p className="font-heading text-3xl font-bold tabular-nums"><span key={now} className="roll">{n(now)}</span></p></div>
          <div><p className="text-sm">{t('bk.ahead')}</p><p className="font-heading text-3xl font-bold tabular-nums"><span key={now} className="roll">{n(YOURS - now)}</span></p></div>
        </div>
        <div className="mt-5 flex justify-center gap-2">
          {people.map((p) => <span key={p} className={cn('size-4 rounded-full border-2 border-[#171717] transition-all duration-500', p < now && '-translate-x-3 scale-50 opacity-20', p === now && 'bg-[#171717]')} />)}
          <span className={cn('size-4 rounded-full border-2 border-[#171717] bg-gold transition-transform duration-500', turn && 'scale-150')} />
        </div>
        <p key={turn ? 'turn' : now >= YOURS - 2 ? 'go' : 'stay'} className="enter mt-4 px-6 text-center font-heading text-xl font-bold">{t(turn ? 'demo.turn' : now >= YOURS - 2 ? 'demo.go' : 'demo.stay')}</p>
      </div>
      <p className="mt-2 h-9 text-center">
        {turn && <button type="button" onClick={() => setNow(FIRST)} className="inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-sm hover:bg-sunken"><RotateCcw className="size-4" aria-hidden /> {t('demo.again')}</button>}
      </p>
    </figure>
  );
}
