'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { COMMON_SERVICES, formatDuration, localName } from '@ketedei/business-logic';
import { CategoryIcon } from '@/components/category-icon';
import { useI18n } from '@/components/i18n-provider';
import { Button } from '@/components/ui/button';
import { useSubmit } from '@/hooks/use-submit';

/** A price list in one go. Each row is saved by itself, so a mistake in one does not lose the others. */
export function QuickAdd({ base, existing, onDone }: { base: string; existing: string[]; onDone: () => void }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const { submit } = useSubmit();
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [bad, setBad] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const offered = COMMON_SERVICES.filter((s) => !existing.includes(s.name.toLowerCase()));
  const filled = offered.filter((s) => prices[s.name]?.trim());

  async function save() {
    setSaving(true);
    const failed: string[] = [];
    for (const s of filled) {
      let saved = false;
      await submit({ method: 'POST', path: base, body: { category: s.category, name: s.name, name_bn: s.name_bn, duration_minutes: s.minutes, price_bdt: prices[s.name], is_active: true }, onSuccess: () => { saved = true; } });
      if (saved) setPrices((all) => ({ ...all, [s.name]: '' }));
      else failed.push(s.name);
    }
    setSaving(false);
    setBad(failed);
    router.refresh();
    if (failed.length === 0) { toast.success(t('svc.quick.done')); onDone(); }
  }

  return (
    <form noValidate className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <ul className="border-t border-line">
        {offered.map((s) => (
          <li key={s.name}>
            <label className="flex items-center gap-3 border-b border-line py-2.5">
              <CategoryIcon category={s.category} className="size-8" />
              <span className="mr-auto min-w-0"><span className="block font-medium">{localName(s, locale)}</span><span className="text-sm text-muted">{formatDuration(s.minutes, locale)}</span></span>
              <span aria-hidden className="text-muted">৳</span>
              <input inputMode="decimal" autoComplete="off" aria-label={t('svc.quick.price', { name: localName(s, locale) })} aria-invalid={bad.includes(s.name) || undefined} value={prices[s.name] ?? ''}
                onChange={(e) => { setPrices((all) => ({ ...all, [s.name]: e.target.value })); setBad((all) => all.filter((n) => n !== s.name)); }}
                className="h-11 w-24 rounded-md border border-field bg-surface px-3 text-right text-base tabular-nums aria-invalid:border-danger" />
            </label>
          </li>
        ))}
      </ul>
      <div className="sticky -bottom-6 -mx-6 -mb-6 border-t border-line bg-surface px-6 py-4">
        <Button type="submit" pending={saving} disabled={filled.length === 0}>{t('svc.quick.save')}</Button>
      </div>
    </form>
  );
}
