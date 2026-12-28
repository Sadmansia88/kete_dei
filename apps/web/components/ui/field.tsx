'use client';

import { useId } from 'react';
import { fieldText } from '@ketedei/i18n';
import { useI18n } from '@/components/i18n-provider';
import { cn } from '@/lib/utils';

const control =
  'w-full rounded-md border border-field bg-surface px-3 text-base text-ink placeholder:text-muted aria-invalid:border-danger disabled:bg-sunken disabled:text-muted';

type Shared = { label: string; hint?: string; error?: string; optional?: boolean; className?: string };

function Wrapper({ id, label, hint, error, optional, className, children }: Shared & { id: string; children: React.ReactNode }) {
  const { t } = useI18n();
  return (
    <div className={cn('grid content-start gap-1.5', className)}>
      <label htmlFor={id} className="text-sm font-medium">
        {label} {optional && <span className="font-normal text-muted">({t('f.optional')})</span>}
      </label>
      {children}
      {error ? (
        <p id={`${id}-note`} className="text-sm text-danger">{fieldText(t, error)}</p>
      ) : (
        hint && <p id={`${id}-note`} className="text-sm text-muted">{hint}</p>
      )}
    </div>
  );
}

const aria = (id: string, { hint, error }: Shared) => ({
  id, 'aria-invalid': error ? true : undefined, 'aria-describedby': hint || error ? `${id}-note` : undefined,
});

export function TextField({ label, hint, error, optional, className, ...props }: Shared & React.ComponentProps<'input'>) {
  const id = useId();
  const shared = { label, hint, error, optional, className };
  return <Wrapper id={id} {...shared}><input {...aria(id, shared)} className={cn(control, 'h-11')} {...props} /></Wrapper>;
}

export function TextArea({ label, hint, error, optional, className, ...props }: Shared & React.ComponentProps<'textarea'>) {
  const id = useId();
  const shared = { label, hint, error, optional, className };
  return <Wrapper id={id} {...shared}><textarea {...aria(id, shared)} rows={4} className={cn(control, 'py-2')} {...props} /></Wrapper>;
}

export function SelectField({ label, hint, error, optional, className, children, ...props }: Shared & React.ComponentProps<'select'>) {
  const id = useId();
  const shared = { label, hint, error, optional, className };
  return <Wrapper id={id} {...shared}><select {...aria(id, shared)} className={cn(control, 'h-11')} {...props}>{children}</select></Wrapper>;
}
