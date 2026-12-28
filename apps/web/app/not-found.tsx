import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';
import { getI18n } from '@/lib/i18n';

export default async function NotFound() {
  const { t } = await getI18n();
  return (
    <div className="grid justify-items-start gap-4 py-24">
      <h1 className="text-4xl">{t('page.not_found.title')}</h1>
      <p className="text-lg text-muted">{t('page.not_found.body')}</p>
      <Link href="/" className={buttonVariants()}>{t('action.back_home')}</Link>
    </div>
  );
}
