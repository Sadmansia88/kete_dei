import { subscriptionPaymentSchema } from '@ketedei/validation';
import { must } from '@/lib/api/errors';
import { route } from '@/lib/api/route';

export const POST = route({ body: subscriptionPaymentSchema }, async ({ db, body }) => ({
  paid_until: must(await db.rpc('record_subscription_payment', {
    p_key: body.key, p_salon_id: body.salon_id, p_plan_id: body.plan_id, p_months: body.months, p_amount: body.amount, p_note: body.note ?? undefined })) }));
