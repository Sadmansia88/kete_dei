import { z } from 'zod';
import { normalizeBdPhone, toAsciiDigits } from '@ketedei/business-logic';

// Every message is a code. Screens translate it with t(`field.${code}`).
const text = (min: number, max: number) =>
  z.string({ error: 'required' }).trim().min(min, min === 1 ? 'required' : 'too_short').max(max, 'too_long');
const optionalText = (max: number) =>
  z.string().trim().max(max, 'too_long').nullish().transform((v) => v || null);
const optionalName = optionalText(80).refine((v) => v === null || v.length >= 2, 'too_short');

export const phone = z.string({ error: 'required' }).transform((v, ctx) => {
  const normalized = normalizeBdPhone(v);
  if (!normalized) {
    ctx.addIssue({ code: 'custom', message: 'phone' });
    return z.NEVER;
  }
  return normalized;
});
const email = z.string({ error: 'required' }).trim().toLowerCase().pipe(z.email('email'));
const password = z.string({ error: 'required' }).min(8, 'password_short').max(72, 'too_long');
const numeric = (v: unknown) => (typeof v === 'string' ? (v.trim() === '' ? undefined : Number(toAsciiDigits(v))) : v);
export const uuid = z.uuid();

export const locale = z.enum(['en', 'bn']);
export const signUpSchema = z.object({ full_name: text(2, 80), email, phone, password, locale: locale.default('en') });
export const signInSchema = z.object({ email, password: z.string({ error: 'required' }).min(1, 'required').max(72, 'too_long') });
export const forgotPasswordSchema = z.object({ email });
export const updatePasswordSchema = z.object({ password });
export const profileSchema = z.object({ full_name: text(2, 80), phone, locale });

export const salonProfileSchema = z.object({
  name: text(2, 80),
  name_bn: optionalName,
  description: optionalText(1000),
  audience: z.enum(['men', 'women', 'unisex'], 'required'),
  phone,
  district_id: z.preprocess(numeric, z.number('required').int('required').min(1, 'required').max(64, 'required')),
  area: text(2, 80),
  address_line: text(5, 200),
});
export const verificationSchema = z.object({ contact_name: text(2, 80), trade_license_no: optionalText(60) });
export const registerSalonSchema = salonProfileSchema.extend(verificationSchema.shape);

export const serviceSchema = z.object({
  name: text(2, 80),
  name_bn: optionalName,
  description: optionalText(500),
  price_bdt: z.preprocess(numeric, z.number('number').min(0, 'price').max(1_000_000, 'price').multipleOf(0.01, 'price')),
  duration_minutes: z.preprocess(numeric, z.number('number').int('duration').min(5, 'duration').max(480, 'duration')),
  is_active: z.boolean().default(true),
});
export const serviceVisibilitySchema = z.object({ is_active: z.boolean() });

const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:00)?$/, 'time');
const day = z
  .object({ weekday: z.number().int().min(0).max(6), is_closed: z.boolean(), opens_at: clock.nullable(), closes_at: clock.nullable() })
  .refine((d) => d.is_closed || (d.opens_at && d.closes_at && d.closes_at > d.opens_at), { message: 'hours', path: ['closes_at'] });
export const hoursSchema = z.object({
  hours: z.array(day).length(7, 'required').refine((d) => new Set(d.map((x) => x.weekday)).size === 7, 'required'),
});

export const staffRole = z.enum(['manager', 'receptionist', 'barber'], 'required');
export const inviteSchema = z.object({ email, role: staffRole });
export const memberRoleSchema = z.object({ role: staffRole });

export const reviewSalonSchema = z
  .object({ decision: z.enum(['approved', 'rejected', 'suspended']), reason: optionalText(500) })
  .refine((v) => v.decision === 'approved' || v.reason, { message: 'required', path: ['reason'] });

export type SignUpInput = z.input<typeof signUpSchema>;
export type ServiceInput = z.output<typeof serviceSchema>;
export type HoursInput = z.output<typeof hoursSchema>;

export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) out[issue.path.join('.') || 'form'] ??= issue.message;
  return out;
}
