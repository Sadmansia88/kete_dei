import { formatBdt } from '@ketedei/business-logic';
import type { MessageKey, Translate } from '@ketedei/i18n';
import type { Locale, PaymentMethod } from '@ketedei/types';

const METHOD: Partial<Record<PaymentMethod, MessageKey>> = { cash: 'pay.cash', mobile: 'pay.mobile.short' };
type Payment = { amount_bdt: number; method: PaymentMethod; status: string };

export const paidPayment = <P extends Payment>(payments: P[]) => payments.find((p) => p.status === 'paid');
export const paidText = (p: Payment, t: Translate, locale: Locale) => t('pay.paid', { amount: formatBdt(p.amount_bdt, locale), method: t(METHOD[p.method] ?? 'pay.online').toLowerCase() });
