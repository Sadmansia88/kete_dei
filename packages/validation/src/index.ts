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
export const signUpSchema = z.object({ full_name: text(2, 80), email, phone, password, locale: locale.default('en'), as: z.enum(['customer', 'salon']).optional() });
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

const category = z.enum(['haircut', 'shave', 'beard', 'kids', 'styling', 'hair_color', 'hair_treatment', 'massage', 'facial', 'threading', 'nails', 'makeup', 'other'], 'required');
export const serviceSchema = z.object({
  category: category.default('other'),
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
  .refine((d) => d.is_closed || (d.opens_at && d.closes_at && d.closes_at.slice(0, 5) !== d.opens_at.slice(0, 5)), { message: 'hours', path: ['closes_at'] });
export const hoursSchema = z.object({
  force: z.boolean().default(false), // save even if appointments fall outside the new hours
  hours: z.array(day).length(7, 'required').refine((d) => new Set(d.map((x) => x.weekday)).size === 7, 'required'),
});

export const staffRole = z.enum(['manager', 'receptionist', 'barber'], 'required');
export const inviteSchema = z.object({ email, role: staffRole });
export const memberRoleSchema = z.object({ role: staffRole });

export const reviewSalonSchema = z
  .object({ decision: z.enum(['approved', 'rejected', 'suspended']), reason: optionalText(500) })
  .refine((v) => v.decision === 'approved' || v.reason, { message: 'required', path: ['reason'] });

const isoDate = z.iso.date('date');
const ids = (max: number) => z.array(uuid).max(max, 'too_long').refine((v) => new Set(v).size === v.length, 'invalid');

export const bookingSchema = z
  .object({
    key: uuid,
    salon_id: uuid,
    service_ids: ids(5).min(1, 'required'),
    mode: z.enum(['live_serial', 'appointment']),
    barber_id: uuid.nullish(),
    date: isoDate.nullish(),
    starts_at: z.iso.datetime({ offset: true }).nullish(),
    guest_name: optionalText(80),
  })
  .refine((b) => b.mode === 'live_serial' || (b.date && b.starts_at), { message: 'required', path: ['starts_at'] });
export const rescheduleSchema = z.object({ date: isoDate, starts_at: z.iso.datetime({ offset: true }) });
export const cancelSchema = z.object({ reason: optionalText(300) });
export const bookingStatusSchema = z.object({ status: z.enum(['confirmed', 'in_service', 'completed', 'no_show']) });
export const walkInSchema = z.object({
  key: uuid,
  service_ids: ids(5).min(1, 'required'),
  barber_id: uuid.nullish(),
  name: text(1, 80),
  phone: z.string().trim().nullish().transform((v, ctx) => {
    if (!v) return null;
    const normalized = normalizeBdPhone(v);
    if (!normalized) ctx.addIssue({ code: 'custom', message: 'phone' });
    return normalized;
  }),
});
export const readNoticesSchema = z.object({ until: z.iso.datetime({ offset: true }) });
export const pushSubscriptionSchema = z.object({
  endpoint: z.url().max(1000),
  keys: z.object({ p256dh: z.string().min(80).max(100), auth: z.string().min(20).max(30) }),
});
export const pushEndpointSchema = z.object({ endpoint: z.url().max(1000) });
export const queuePauseSchema = z.object({ paused: z.boolean() });

const minutesFrom = (a: string, b: string) => {
  const m = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  return (m(b) - m(a) + 1440) % 1440;
};
const shift = z
  .object({ weekday: z.number().int().min(0).max(6), starts_at: clock, ends_at: clock, break_start: clock.nullable(), break_end: clock.nullable() })
  .refine((s) => minutesFrom(s.starts_at, s.ends_at) > 0, { message: 'hours', path: ['ends_at'] })
  .refine((s) => {
    if (!s.break_start && !s.break_end) return true;
    if (!s.break_start || !s.break_end) return false;
    const [from, to] = [minutesFrom(s.starts_at, s.break_start), minutesFrom(s.starts_at, s.break_end)];
    return from < to && to <= minutesFrom(s.starts_at, s.ends_at);
  }, { message: 'break', path: ['break_end'] });
export const barberSchema = z.object({
  display_name: text(2, 80),
  bio: optionalText(500),
  profile_id: uuid.nullable(),
  service_ids: ids(200),
  shifts: z.array(shift).max(7),
  force: z.boolean().default(false),
});
export const barberVisibilitySchema = z.object({ is_active: z.boolean() });
export const closureSchema = z.object({ closed_on: isoDate, reason: optionalText(120) });
export const timeOffSchema = z.object({ off_on: isoDate });
export const salonSettingsSchema = z.object({ auto_confirm_appointments: z.boolean() });
export const locationSchema = z.object({ latitude: z.number().min(20, 'location').max(27, 'location'), longitude: z.number().min(88, 'location').max(93, 'location') });

const money = z.preprocess(numeric, z.number('number').min(0, 'price').max(1_000_000, 'price').multipleOf(0.01, 'price'));
export const paymentSchema = z.object({ amount: money.refine((n) => n > 0, 'price'), method: z.enum(['cash', 'mobile'], 'required'), note: optionalText(100) });
export const reviewSchema = z.object({ rating: z.preprocess(numeric, z.number('rating').int('rating').min(1, 'rating').max(5, 'rating')), comment: optionalText(1000) });
export const complaintSchema = z.object({ body: text(10, 2000) });
export const moderateReviewSchema = z.object({ status: z.enum(['published', 'hidden']) });
export const answerComplaintSchema = z
  .object({ status: z.enum(['in_progress', 'resolved', 'dismissed']), resolution: optionalText(2000) })
  .refine((v) => v.status === 'in_progress' || v.resolution, { message: 'required', path: ['resolution'] });
export const planSchema = z.object({ name: text(2, 40), price: money, is_active: z.boolean() });
export const subscriptionPaymentSchema = z.object({
  key: uuid, salon_id: z.uuid('required'), plan_id: z.uuid('required'),
  months: z.preprocess(numeric, z.number('number').int('months').min(1, 'months').max(24, 'months')), amount: money, note: optionalText(100),
});
export const platformSettingsSchema = z.object({
  registrations_open: z.boolean(), support_phone: z.string().trim().transform((v, ctx) => {
    if (!v) return null;
    const normalized = normalizeBdPhone(v);
    if (!normalized) ctx.addIssue({ code: 'custom', message: 'phone' });
    return normalized;
  }),
  support_email: z.string().trim().toLowerCase().refine((v) => v === '' || z.email().safeParse(v).success, 'email'),
  notice: optionalText(200), notice_bn: optionalText(200),
});

/** Search arrives in the address bar, so a bad value is ignored instead of refused. */
const coordinate = (min: number, max: number) => z.coerce.number().min(min).max(max).optional().catch(undefined);
export const salonSearchSchema = z.object({
  q: z.string().trim().max(80).optional().catch(undefined),
  district: z.coerce.number().int().min(1).max(64).optional().catch(undefined),
  audience: z.enum(['men', 'women', 'unisex']).optional().catch(undefined),
  category: category.optional().catch(undefined),
  open: z.literal('1').optional().catch(undefined),
  lat: coordinate(-90, 90),
  lng: coordinate(-180, 180),
  offset: z.coerce.number().int().min(0).max(10_000).default(0).catch(0),
});
export type SalonSearch = z.output<typeof salonSearchSchema>;

export type SignUpInput = z.input<typeof signUpSchema>;
export type ServiceInput = z.output<typeof serviceSchema>;
export type HoursInput = z.output<typeof hoursSchema>;

export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) out[issue.path.join('.') || 'form'] ??= issue.message;
  return out;
}
