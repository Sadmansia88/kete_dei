import { can } from '@ketedei/business-logic';
import { mustSucceed } from '@/lib/api/errors';
import { getMySalon, listDistricts } from '@/services/salons';
import { SalonProfileForm, VerificationForm } from './form';

export default async function ProfilePage({ params }: { params: Promise<{ salonId: string }> }) {
  const { db, salon, role } = await getMySalon((await params).salonId);
  const [districts, verification] = await Promise.all([
    listDistricts(),
    db.from('salon_verifications').select('contact_name, trade_license_no').eq('salon_id', salon.id).maybeSingle(), // null unless owner
  ]);
  mustSucceed(verification);
  return (
    <div className="grid gap-14">
      <SalonProfileForm salon={salon} districts={districts} editable={can(role, 'salon.edit')} />
      {verification.data && <VerificationForm salonId={salon.id} {...verification.data} />}
    </div>
  );
}
