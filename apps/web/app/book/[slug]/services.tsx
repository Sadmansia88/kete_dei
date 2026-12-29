'use client';

import { useState } from 'react';
import { Check } from 'lucide-react';
import { byCategory, formatBdt, formatDuration, formatNumber, localName } from '@ketedei/business-logic';
import type { Service } from '@ketedei/types';
import { CategoryIcon } from '@/components/category-icon';
import { useI18n } from '@/components/i18n-provider';
import { Button } from '@/components/ui/button';

const MAX = 5;

/** A plain form, so it also works before the script has loaded. The bar keeps the total in reach of the thumb. */
export function ServicePicker({ services }: { services: Service[] }) {
  const { t, locale } = useI18n();
  const [chosen, setChosen] = useState<string[]>([]);
  const picked = services.filter((s) => chosen.includes(s.id));
  const sum = (key: 'price_bdt' | 'duration_minutes') => picked.reduce((n, s) => n + s[key], 0);
  return (
    <form className="grid gap-8">
      {byCategory(services).map((g) => (
        <fieldset key={g.category}>
          <legend className="mb-2 flex items-center gap-3 font-heading text-xl font-bold"><CategoryIcon category={g.category} className="size-8" />{t(`cat.${g.category}`)}</legend>
          <div className="border-t border-line">
            {g.services.map((s) => (
              <label key={s.id} className="flex items-center gap-4 border-b border-line px-2 py-4 transition-colors hover:bg-sunken has-checked:bg-sunken has-disabled:opacity-50 has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-gold-ink">
                <span className="relative grid shrink-0 place-items-center">
                  <input type="checkbox" name="s" value={s.id} checked={chosen.includes(s.id)} disabled={chosen.length >= MAX && !chosen.includes(s.id)}
                    onChange={(e) => setChosen((all) => (e.target.checked ? [...all, s.id] : all.filter((id) => id !== s.id)))}
                    className="peer size-7 appearance-none rounded-full border-2 border-field outline-none transition checked:scale-110 checked:border-gold checked:bg-gold" />
                  <Check aria-hidden className="pointer-events-none absolute size-4 scale-0 text-on-gold transition-transform peer-checked:scale-100" strokeWidth={3} />
                </span>
                <span className="mr-auto min-w-0"><span className="block text-lg font-medium">{localName(s, locale)}</span><span className="text-muted">{formatDuration(s.duration_minutes, locale)}</span></span>
                <span className="font-heading text-lg font-bold tabular-nums">{formatBdt(s.price_bdt, locale)}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      {chosen.length >= MAX && <p role="status" className="text-muted">{t('book.max')}</p>}
      <div className="sticky bottom-0 z-10 -mx-4 flex items-center gap-4 border-t border-line bg-bg px-4 py-4 sm:mx-0 sm:px-2">
        <p aria-live="polite" className="mr-auto grid">
          {picked.length > 0 && <><span className="font-heading text-xl leading-tight font-bold tabular-nums">{formatBdt(sum('price_bdt'), locale)}</span>
            <span className="text-sm text-muted">{t('book.sum', { n: formatNumber(picked.length, locale) })}, {formatDuration(sum('duration_minutes'), locale)}</span></>}
        </p>
        <Button type="submit" size="lg">{t('book.continue')}</Button>
      </div>
    </form>
  );
}
