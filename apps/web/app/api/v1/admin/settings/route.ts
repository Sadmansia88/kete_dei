import { platformSettingsSchema } from '@ketedei/validation';
import { mustSucceed } from '@/lib/api/errors';
import { route } from '@/lib/api/route';

export const PUT = route({ body: platformSettingsSchema }, async ({ db, body }) =>
  mustSucceed(await db.rpc('save_platform_settings', {
    p_registrations_open: body.registrations_open, p_support_phone: body.support_phone ?? '', p_support_email: body.support_email,
    p_notice: body.notice ?? '', p_notice_bn: body.notice_bn ?? '' })));
