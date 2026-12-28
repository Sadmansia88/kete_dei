import { can } from '@ketedei/business-logic';
import { must } from '@/lib/api/errors';
import { businessDate, getMySalon } from '@/services/salons';
import { HoursForm } from './form';
import { AppointmentSettings, Holidays } from './settings';

export default async function HoursPage({ params }: { params: Promise<{ salonId: string }> }) {
  const { db, salon, role } = await getMySalon((await params).salonId);
  const today = await businessDate(db, salon.id);
  const [hours, closures] = await Promise.all([
    db.from('business_hours').select('*').eq('salon_id', salon.id).order('weekday').then(must),
    db.from('salon_closures').select('id, closed_on, reason').eq('salon_id', salon.id).gte('closed_on', today).order('closed_on').then(must),
  ]);
  const editable = can(role, 'salon.edit');
  return (
    <div className="grid gap-14">
      <HoursForm salonId={salon.id} hours={hours} editable={editable} />
      <Holidays salonId={salon.id} closures={closures} today={today} editable={editable} />
      {editable && <AppointmentSettings salonId={salon.id} auto={salon.auto_confirm_appointments} />}
    </div>
  );
}
