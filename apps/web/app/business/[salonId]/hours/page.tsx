import { can } from '@ketedei/business-logic';
import { must } from '@/lib/api/errors';
import { getMySalon } from '@/services/salons';
import { HoursForm } from './form';

export default async function HoursPage({ params }: { params: Promise<{ salonId: string }> }) {
  const { db, salon, role } = await getMySalon((await params).salonId);
  const hours = must(await db.from('business_hours').select('*').eq('salon_id', salon.id).order('weekday'));
  return <HoursForm salonId={salon.id} hours={hours} editable={can(role, 'salon.edit')} />;
}
