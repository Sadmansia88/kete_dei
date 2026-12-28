import { formatBdt, formatDuration, localName } from '@ketedei/business-logic';
import type { Locale, Service } from '@ketedei/types';

type Item = Pick<Service, 'id' | 'name' | 'name_bn' | 'description' | 'price_bdt' | 'duration_minutes'>;

export function PriceList({ services, locale }: { services: Item[]; locale: Locale }) {
  return (
    <ul className="grid gap-5">
      {services.map((s) => (
        <li key={s.id}>
          <div className="flex items-baseline gap-3">
            <span className="font-heading text-lg font-semibold">{localName(s, locale)}</span>
            <span className="leader" aria-hidden />
            <span className="font-heading text-lg font-bold tabular-nums">{formatBdt(s.price_bdt, locale)}</span>
          </div>
          <p className="text-sm text-muted">
            {formatDuration(s.duration_minutes, locale)}
            {s.description && <> · {s.description}</>}
          </p>
        </li>
      ))}
    </ul>
  );
}
