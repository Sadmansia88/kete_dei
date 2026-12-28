import type { Locale } from '@ketedei/types';
import { en } from './en';
import { bn } from './bn';

export type MessageKey = keyof typeof en;
export type Translate = (key: MessageKey, vars?: Record<string, string | number>) => string;

const messages: Record<Locale, Record<MessageKey, string>> = { en, bn };

export const createTranslator = (locale: Locale): Translate => (key, vars) =>
  messages[locale][key].replace(/\{(\w+)\}/g, (whole, name: string) => (vars && name in vars ? String(vars[name]) : whole));

export * from './notices';

const isKey = (key: string): key is MessageKey => key in en;

/** Error codes come from the server at runtime, so unknown ones fall back to a general message. */
export const errorText = (t: Translate, code: string) => (isKey(`error.${code}`) ? t(`error.${code}` as MessageKey) : t('error.internal'));
export const fieldText = (t: Translate, code: string) => (isKey(`field.${code}`) ? t(`field.${code}` as MessageKey) : t('field.invalid'));
