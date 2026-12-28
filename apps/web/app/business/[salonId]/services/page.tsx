import { can } from '@ketedei/business-logic';
import { getMySalon, listSalonServices } from '@/services/salons';
import { ServiceManager } from './manager';

export default async function ServicesPage({ params }: { params: Promise<{ salonId: string }> }) {
  const { db, salon, role } = await getMySalon((await params).salonId);
  return <ServiceManager salonId={salon.id} services={await listSalonServices(db, salon.id)} editable={can(role, 'services.edit')} />;
}
