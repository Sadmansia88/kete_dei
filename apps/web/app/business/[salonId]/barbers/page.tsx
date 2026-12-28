import { can } from '@ketedei/business-logic';
import { must } from '@/lib/api/errors';
import { businessDate, getMySalon, listBarbers, listSalonServices } from '@/services/salons';
import { BarberManager } from './manager';

export default async function BarbersPage({ params }: { params: Promise<{ salonId: string }> }) {
  const { db, salon, role } = await getMySalon((await params).salonId);
  const [barbers, services, members, today] = await Promise.all([
    listBarbers(db, salon.id), listSalonServices(db, salon.id),
    db.from('salon_members').select('profile_id, profile:profiles(full_name)').eq('salon_id', salon.id).then(must),
    businessDate(db, salon.id),
  ]);
  return (
    <BarberManager salonId={salon.id} barbers={barbers} services={services} today={today} editable={can(role, 'barbers.edit')}
      members={members.flatMap((m) => (m.profile ? [{ id: m.profile_id, name: m.profile.full_name }] : []))} />
  );
}
