import { byCategory, formatBdt, formatDuration, localName } from '@ketedei/business-logic';
import type { Translate } from '@ketedei/i18n';
import type { Locale, Service } from '@ketedei/types';
import { CategoryIcon } from './category-icon';

type Item = Pick<Service, 'id' | 'name' | 'name_bn' | 'description' | 'price_bdt' | 'duration_minutes' | 'category'>;

/** The painted board: a heading for each kind of service, then name, dotted rule, price. */
export function PriceList({ services, locale, t }: { services: Item[]; locale: Locale; t: Translate }) {
  return (
    <div className="grid gap-9">
      {byCategory(services).map((g) => (
        <section key={g.category}>
          <h3 className="mb-4 flex items-center gap-3 text-xl"><CategoryIcon category={g.category} className="size-8" />{t(`cat.${g.category}`)}</h3>
          <ul className="grid gap-4">
            {g.services.map((s) => (
              <li key={s.id}>
                <div className="flex items-baseline gap-3">
                  <span className="text-lg font-medium">{localName(s, locale)}</span>
                  <span className="leader" aria-hidden />
                  <span className="font-heading text-lg font-bold tabular-nums">{formatBdt(s.price_bdt, locale)}</span>
                </div>
                <p className="text-muted">{formatDuration(s.duration_minutes, locale)}{s.description && <>. {s.description}</>}</p>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
