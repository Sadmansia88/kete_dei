'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, ListPlus, Pencil, Plus, Trash2 } from 'lucide-react';
import { byCategory, formatBdt, formatDuration, localName, SERVICE_CATEGORIES } from '@ketedei/business-logic';
import type { Service } from '@ketedei/types';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { SelectField, TextArea, TextField } from '@/components/ui/field';
import { CategoryIcon } from '@/components/category-icon';
import { useI18n } from '@/components/i18n-provider';
import { QuickAdd } from './quick-add';
import { formValues, useSubmit } from '@/hooks/use-submit';

type Open = { kind: 'quick' } | { kind: 'form'; service?: Service } | { kind: 'delete'; service: Service } | null;

export function ServiceManager({ salonId, services, editable }: { salonId: string; services: Service[]; editable: boolean }) {
  const { t, locale } = useI18n();
  const [open, setOpen] = useState<Open>(null);
  const toggle = useSubmit();
  const base = `/salons/${salonId}/services`;
  const add = (
    <div className="flex flex-wrap gap-3">
      <Button variant="gold" onClick={() => setOpen({ kind: 'quick' })}><ListPlus aria-hidden /> {t('svc.quick')}</Button>
      <Button variant="outline" onClick={() => setOpen({ kind: 'form' })}><Plus aria-hidden /> {t('svc.add')}</Button>
    </div>
  );

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl">{t('biz.tab.services')}</h1>
        {editable && services.length > 0 && add}
      </div>
      {!editable && <p className="text-muted">{t('view_only')}</p>}
      {services.length === 0 ? <EmptyState title={t('svc.empty.title')} body={t('svc.empty.body')}>{editable && add}</EmptyState> : (
        byCategory(services).map((g) => (
        <section key={g.category}>
        <h2 className="mb-2 flex items-center gap-3 text-xl"><CategoryIcon category={g.category} className="size-8" />{t(`cat.${g.category}`)}</h2>
        <ul className="border-t border-line">
          {g.services.map((s) => {
            const name = localName(s, locale);
            return (
              <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line py-4">
                <div className="mr-auto min-w-0">
                  <p className="font-heading text-lg font-semibold">{name}{!s.is_active && <span className="ml-2 text-sm font-medium text-muted">{t('svc.hidden')}</span>}</p>
                  <p className="text-sm text-muted">{formatDuration(s.duration_minutes, locale)}{s.description && <> · {s.description}</>}</p>
                </div>
                <p className="font-heading text-lg font-bold tabular-nums">{formatBdt(s.price_bdt, locale)}</p>
                {editable && (
                  <div className="flex">
                    <Button variant="ghost" size="icon" disabled={toggle.pending} aria-label={`${t(s.is_active ? 'svc.hide' : 'svc.show')}: ${name}`} title={t(s.is_active ? 'svc.hide' : 'svc.show')}
                      onClick={() => toggle.submit({ method: 'PATCH', path: `${base}/${s.id}`, body: { is_active: !s.is_active }, success: t('action.saved') })}>
                      {s.is_active ? <Eye aria-hidden /> : <EyeOff aria-hidden />}
                    </Button>
                    <Button variant="ghost" size="icon" aria-label={`${t('action.edit')}: ${name}`} title={t('action.edit')} onClick={() => setOpen({ kind: 'form', service: s })}><Pencil aria-hidden /></Button>
                    <Button variant="ghost" size="icon" aria-label={`${t('action.delete')}: ${name}`} title={t('action.delete')} onClick={() => setOpen({ kind: 'delete', service: s })}><Trash2 aria-hidden /></Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        </section>
        ))
      )}
      <Dialog open={open?.kind === 'quick'} onOpenChange={() => setOpen(null)} title={t('svc.quick')} description={t('svc.quick.lead')}>
        <QuickAdd base={base} existing={services.map((s) => s.name.toLowerCase())} onDone={() => setOpen(null)} />
      </Dialog>
      <Dialog open={open?.kind === 'form'} onOpenChange={() => setOpen(null)} title={t(open?.kind === 'form' && open.service ? 'svc.edit' : 'svc.add')}>
        <ServiceForm base={base} service={open?.kind === 'form' ? open.service : undefined} onDone={() => setOpen(null)} />
      </Dialog>
      {open?.kind === 'delete' && (
        <DeleteDialog path={`${base}/${open.service.id}`} name={localName(open.service, locale)} onDone={() => setOpen(null)} />
      )}
    </div>
  );
}

function ServiceForm({ base, service, onDone }: { base: string; service?: Service; onDone: () => void }) {
  const { t } = useI18n();
  const router = useRouter();
  const { submit, pending, errors } = useSubmit();
  return (
    <form method="post" noValidate className="grid gap-5 sm:grid-cols-2" onSubmit={(e) => {
      const body = { ...formValues(e), is_active: service?.is_active ?? true };
      submit({ method: service ? 'PUT' : 'POST', path: service ? `${base}/${service.id}` : base, body, success: t('action.saved'),
        onSuccess: () => { onDone(); router.refresh(); } });
    }}>
      <SelectField label={t('cat.label')} name="category" defaultValue={service?.category ?? 'haircut'} error={errors.category} className="sm:col-span-2">
        {SERVICE_CATEGORIES.map((c) => <option key={c} value={c}>{t(`cat.${c}`)}</option>)}
      </SelectField>
      <TextField label={t('f.service_name')} name="name" defaultValue={service?.name} error={errors.name} className="sm:col-span-2" />
      <TextField label={t('f.service_name_bn')} name="name_bn" lang="bn" optional defaultValue={service?.name_bn ?? ''} error={errors.name_bn} className="sm:col-span-2" />
      <TextField label={t('f.price')} name="price_bdt" inputMode="decimal" defaultValue={service?.price_bdt} error={errors.price_bdt} />
      <TextField label={t('f.duration')} name="duration_minutes" inputMode="numeric" defaultValue={service?.duration_minutes} error={errors.duration_minutes} />
      <TextArea label={t('f.service_desc')} name="description" optional rows={3} defaultValue={service?.description ?? ''} error={errors.description} className="sm:col-span-2" />
      <div className="flex gap-3 sm:col-span-2">
        <Button type="submit" pending={pending}>{t(service ? 'action.save' : 'svc.add')}</Button>
        <Button variant="ghost" onClick={onDone}>{t('action.cancel')}</Button>
      </div>
    </form>
  );
}

function DeleteDialog({ path, name, onDone }: { path: string; name: string; onDone: () => void }) {
  const { t } = useI18n();
  const router = useRouter();
  const { submit, pending } = useSubmit();
  return (
    <Dialog open onOpenChange={onDone} title={t('svc.delete.title', { name })} description={t('svc.delete.body')}>
      <div className="flex gap-3">
        <Button variant="danger" pending={pending} onClick={() =>
          submit({ method: 'DELETE', path, success: t('svc.deleted'), onSuccess: () => { onDone(); router.refresh(); } })}>{t('action.delete')}</Button>
        <Button variant="ghost" onClick={onDone}>{t('action.cancel')}</Button>
      </div>
    </Dialog>
  );
}
