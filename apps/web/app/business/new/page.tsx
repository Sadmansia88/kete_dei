import type { Metadata } from 'next';
import { getI18n } from '@/lib/i18n';
import { listDistricts } from '@/services/salons';
import { requireProfile } from '@/services/session';
import { RegisterSalonForm } from './form';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getI18n()).t('biz.new.title') });

export default async function NewSalonPage() {
  const [{ t }, { profile }, districts] = await Promise.all([getI18n(), requireProfile(), listDistricts()]);
  return (
    <div className="mx-auto grid max-w-3xl gap-10 py-12">
      <div className="grid gap-3">
        <h1 className="text-4xl">{t('biz.new.title')}</h1>
        <p className="max-w-[60ch] text-lg text-muted">{t('biz.new.lead')}</p>
      </div>
      <RegisterSalonForm districts={districts} contactName={profile.full_name} />
    </div>
  );
}
