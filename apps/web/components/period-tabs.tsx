import { REPORT_DAYS } from '@ketedei/business-logic';
import type { Translate } from '@ketedei/i18n';
import { LinkTabs } from './ui/link-tabs';

export const PeriodTabs = ({ path, days, t }: { path: string; days: number; t: Translate }) => (
  <LinkTabs label={t('rep.period')} tabs={REPORT_DAYS.map((d) => ({ href: `${path}?days=${d}`, text: t(`rep.d${d}`), current: d === days }))} />
);
