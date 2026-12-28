import { registerSalonSchema, salonSearchSchema } from '@ketedei/validation';
import { must } from '@/lib/api/errors';
import { route } from '@/lib/api/route';
import { searchSalons } from '@/services/salons';

export const GET = route({ auth: false, limit: { name: 'read', max: 120, seconds: 60 } }, ({ db, req }) =>
  searchSalons(db, salonSearchSchema.parse(Object.fromEntries(req.nextUrl.searchParams))));

export const POST = route(
  { body: registerSalonSchema, limit: { name: 'salon-create', max: 5, seconds: 86_400 } },
  async ({ db, body }) =>
    must(await db.rpc('register_salon', {
      p_name: body.name,
      p_name_bn: body.name_bn ?? '',
      p_description: body.description ?? '',
      p_audience: body.audience,
      p_phone: body.phone,
      p_district_id: body.district_id,
      p_area: body.area,
      p_address_line: body.address_line,
      p_contact_name: body.contact_name,
      p_trade_license_no: body.trade_license_no ?? '',
    })),
);
