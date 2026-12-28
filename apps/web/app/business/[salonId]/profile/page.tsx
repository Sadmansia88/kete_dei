import { can, localName } from '@ketedei/business-logic';
import { mustSucceed } from '@/lib/api/errors';
import { getI18n } from '@/lib/i18n';
import { photoUrl } from '@/lib/photos';
import { getMySalon, listDistricts } from '@/services/salons';
import { SalonProfileForm, VerificationForm } from './form';
import { SalonLocation, SalonPhoto } from './media';

export default async function ProfilePage({ params }: { params: Promise<{ salonId: string }> }) {
  const { db, salon, role } = await getMySalon((await params).salonId);
  const [districts, verification] = await Promise.all([
    listDistricts(),
    db.from('salon_verifications').select('contact_name, trade_license_no').eq('salon_id', salon.id).maybeSingle(), // null unless owner
  ]);
  mustSucceed(verification);
  const { t, locale } = await getI18n();
  const editable = can(role, 'salon.edit');
  return (
    <div className="grid gap-14">
      <SalonProfileForm salon={salon} districts={districts} editable={editable} />
      {editable && <SalonPhoto salonId={salon.id} photo={photoUrl(salon.cover_path)} alt={t('photo.alt', { salon: localName(salon, locale) })} />}
      {editable && <SalonLocation salonId={salon.id} latitude={salon.latitude} longitude={salon.longitude} />}
      {verification.data && <VerificationForm salonId={salon.id} {...verification.data} />}
    </div>
  );
}
