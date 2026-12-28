const BANGLA_ZERO = 0x09e6;

export const toAsciiDigits = (value: string) =>
  value.replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - BANGLA_ZERO));

/** Turns any common way of writing a Bangladeshi mobile number into +8801XXXXXXXXX, or null. */
export function normalizeBdPhone(input: string): string | null {
  const digits = toAsciiDigits(input).replace(/[\s().-]/g, '');
  const match = /^(?:\+?880|00880|0)?(1[3-9]\d{8})$/.exec(digits);
  return match ? `+880${match[1]}` : null;
}

export const formatBdPhone = (e164: string) => e164.replace(/^\+880(\d{4})(\d{6})$/, '0$1-$2');
