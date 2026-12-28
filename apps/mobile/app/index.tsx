import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { formatBdPhone, localName } from '@ketedei/business-logic';
import { errorText } from '@ketedei/i18n';
import type { ApiResult, Profile, Salon, SalonRole } from '@ketedei/types';
import { Button } from '@/components/form';
import { Screen } from '@/components/screen';
import { useApp } from '@/hooks/session';
import { api, supabase } from '@/services/supabase';

type Me = { email: string; profile: Profile; salons: { role: SalonRole; salon: Pick<Salon, 'id' | 'name' | 'name_bn' | 'status'> | null }[] };

/** Phase 1 account screen. Discovery and booking arrive with the mobile phase. */
export default function Account() {
  const { t, locale } = useApp();
  const [me, setMe] = useState<ApiResult<Me> | null>(null);
  const load = useCallback(async () => { setMe(null); setMe(await api<Me>('GET', '/me')); }, []);
  useEffect(() => { void load(); }, [load]);
  return (
    <Screen title={t('account.title')}>
      {!me && <ActivityIndicator />}
      {me && !me.ok && <><Text className="text-danger">{errorText(t, me.error.code)}</Text><Button quiet title={t('action.retry')} onPress={load} /></>}
      {me?.ok && (
        <>
          <View className="gap-1 border-b border-line pb-5">
            <Text className="text-xl font-semibold text-ink">{me.data.profile.full_name}</Text>
            <Text className="text-muted">{me.data.email}</Text>
            {me.data.profile.phone && <Text className="text-muted">{formatBdPhone(me.data.profile.phone)}</Text>}
          </View>
          <Text className="text-xl font-semibold text-ink">{t('account.salons')}</Text>
          {me.data.salons.length === 0 && <Text className="text-muted">{t('account.salons.empty')}</Text>}
          {me.data.salons.map(({ role, salon }) => salon && (
            <View key={salon.id} className="gap-1 border-b border-line pb-4">
              <Text className="text-lg font-semibold text-ink">{localName(salon, locale)}</Text>
              <Text className="text-muted">{t(`role.${role}`)} · {t(`status.${salon.status}`)}</Text>
            </View>
          ))}
        </>
      )}
      <Button quiet title={t('nav.signout')} onPress={() => void supabase.auth.signOut({ scope: 'local' })} />
    </Screen>
  );
}
