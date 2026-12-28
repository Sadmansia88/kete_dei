import type { Metadata } from 'next';
import { formatBdPhone } from '@ketedei/business-logic';
import { getI18n } from '@/lib/i18n';
import { platformSettings } from '@/services/reports';
import { SettingsForm } from './form';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getI18n()).t('adm.settings') });

export default async function AdminSettingsPage() {
  const [{ t }, s] = await Promise.all([getI18n(), platformSettings()]);
  return (
    <div className="grid max-w-xl gap-8 py-10">
      <h1 className="text-4xl">{t('adm.settings')}</h1>
      <SettingsForm settings={{ ...s, support_phone: s.support_phone ? formatBdPhone(s.support_phone) : '' }} />
    </div>
  );
}
