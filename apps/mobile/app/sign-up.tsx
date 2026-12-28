import { useState } from 'react';
import { Text } from 'react-native';
import { Link } from 'expo-router';
import { errorText } from '@ketedei/i18n';
import { fieldErrors, signUpSchema } from '@ketedei/validation';
import { Button, Field } from '@/components/form';
import { Screen } from '@/components/screen';
import { useApp } from '@/hooks/session';
import { supabase } from '@/services/supabase';

export default function SignUp() {
  const { t, locale } = useApp();
  const [form, setForm] = useState({ full_name: '', email: '', phone: '', password: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const bind = (name: keyof typeof form) => ({ value: form[name], onChangeText: (v: string) => setForm({ ...form, [name]: v }), error: errors[name] });

  async function submit() {
    const parsed = signUpSchema.safeParse({ ...form, locale });
    setErrors(parsed.success ? {} : fieldErrors(parsed.error));
    setFailure(null);
    if (!parsed.success) return;
    const { email, password, ...data } = parsed.data;
    setPending(true);
    const result = await supabase.auth.signUp({ email, password, options: { data } });
    setPending(false);
    if (result.error) setFailure(result.error.code === 'weak_password' ? 'weak_password' : 'signup_failed');
    else if (!result.data.session) setSentTo(email);
  }
  if (sentTo) return <Screen title={t('auth.check.title')}><Text className="text-lg text-muted">{t('auth.check.body', { email: sentTo })}</Text>
    <Link replace href="/sign-in" className="font-semibold text-ink underline">{t('nav.signin')}</Link></Screen>;
  return (
    <Screen title={t('auth.signup.title')}>
      <Field label={t('f.full_name')} {...bind('full_name')} autoComplete="name" />
      <Field label={t('f.email')} {...bind('email')} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
      <Field label={t('f.phone')} {...bind('phone')} keyboardType="phone-pad" autoComplete="tel" />
      <Field label={t('f.password')} {...bind('password')} secureTextEntry autoComplete="new-password" />
      {failure && <Text accessibilityRole="alert" className="text-danger">{errorText(t, failure)}</Text>}
      <Button title={t('nav.signup')} onPress={submit} pending={pending} />
      <Text className="text-ink">{t('auth.signup.alt')} <Link replace href="/sign-in" className="font-semibold underline">{t('nav.signin')}</Link></Text>
    </Screen>
  );
}
