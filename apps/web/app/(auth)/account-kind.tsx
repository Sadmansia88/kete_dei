import Link from 'next/link';
import { getI18n } from '@/lib/i18n';
import { cn, type SignInAs } from '@/lib/utils';

/** Says where signing in leads. It grants nothing: what someone can open depends on their account. */
export async function AccountKind({ page, as }: { page: '/login' | '/register'; as: SignInAs }) {
  const { t } = await getI18n();
  return (
    <div className="grid gap-3">
      <nav aria-label={t('auth.as')} className="grid grid-cols-2 gap-1 rounded-lg bg-sunken p-1">
        {(['customer', 'salon'] as const).map((kind) => (
          <Link key={kind} href={`${page}?as=${kind}`} replace aria-current={kind === as ? 'page' : undefined}
            className={cn('grid h-11 place-items-center rounded-md text-sm font-semibold', kind === as ? 'bg-surface shadow-sm' : 'text-muted hover:text-ink')}>{t(`auth.as.${kind}`)}</Link>
        ))}
      </nav>
      <p className="text-sm text-muted">{t(`auth.as.${as}.lead`)}</p>
    </div>
  );
}
