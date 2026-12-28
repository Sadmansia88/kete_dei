import { useState } from 'react';
import { Text } from 'react-native';
import { Link } from 'expo-router';
import { errorText } from '@ketedei/i18n';
import { fieldErrors, signInSchema } from '@ketedei/validation';
import { Button, Field } from '@/components/form';
import { Screen } from '@/components/screen';
import { useApp } from '@/hooks/session';
import { supabase } from '@/services/supabase';

const CODES: Record<string, string> = { invalid_credentials: 'bad_credentials', email_not_confirmed: 'email_not_confirmed', over_request_rate_limit: 'rate_limited' };

export default function SignIn() {
  const { t } = useApp();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit() {
    const parsed = signInSchema.safeParse(form);
    setErrors(parsed.success ? {} : fieldErrors(parsed.error));
    setFailure(null);
    if (!parsed.success) return;
    setPending(true);
    const { error } = await supabase.auth.signInWithPassword(parsed.data);
    setPending(false);
    if (error) setFailure(error.name === 'AuthRetryableFetchError' ? 'network' : CODES[error.code ?? ''] ?? 'internal');
  }
  return (
    <Screen title={t('auth.signin.title')}>
      <Field label={t('f.email')} value={form.email} onChangeText={(email) => setForm({ ...form, email })} error={errors.email} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
      <Field label={t('f.password')} value={form.password} onChangeText={(password) => setForm({ ...form, password })} error={errors.password} secureTextEntry autoComplete="current-password" onSubmitEditing={submit} />
      {failure && <Text accessibilityRole="alert" className="text-danger">{errorText(t, failure)}</Text>}
      <Button title={t('auth.signin.title')} onPress={submit} pending={pending} />
      <Text className="text-ink">{t('auth.signin.alt')} <Link replace href="/sign-up" className="font-semibold underline">{t('nav.signup')}</Link></Text>
    </Screen>
  );
}
