import { ActivityIndicator, Pressable, Text, TextInput, View, type TextInputProps } from 'react-native';
import { fieldText } from '@ketedei/i18n';
import { useApp } from '@/hooks/session';

export function Field({ label, error, ...props }: TextInputProps & { label: string; error?: string }) {
  const { t } = useApp();
  return (
    <View className="gap-1.5">
      <Text className="text-sm font-medium text-ink">{label}</Text>
      <TextInput accessibilityLabel={label} className={`h-12 rounded-md border bg-surface px-3 text-base text-ink ${error ? 'border-danger' : 'border-field'}`} {...props} />
      {error && <Text accessibilityRole="alert" className="text-sm text-danger">{fieldText(t, error)}</Text>}
    </View>
  );
}

export function Button({ title, onPress, pending, quiet }: { title: string; onPress: () => void; pending?: boolean; quiet?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ busy: pending, disabled: pending }} disabled={pending} onPress={onPress}
      className={`h-12 flex-row items-center justify-center gap-2 rounded-md px-5 active:opacity-80 ${quiet ? 'border border-field' : 'bg-primary'} ${pending ? 'opacity-60' : ''}`}>
      {pending && <ActivityIndicator size="small" />}
      <Text className={`text-base font-semibold ${quiet ? 'text-ink' : 'text-on-primary'}`}>{title}</Text>
    </Pressable>
  );
}
