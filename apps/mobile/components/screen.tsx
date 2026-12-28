import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '@/hooks/session';

export function Screen({ title, children }: { title: string; children: React.ReactNode }) {
  const { t, locale, setLocale } = useApp();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 bg-bg">
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: insets.bottom + 24, paddingHorizontal: 20, gap: 20 }}>
        <View className="flex-row items-center justify-between">
          <Text className="text-xl font-extrabold text-ink">{t('brand')}</Text>
          <Pressable accessibilityRole="button" hitSlop={12} onPress={() => setLocale(locale === 'bn' ? 'en' : 'bn')}>
            <Text className="font-semibold text-gold-ink">{locale === 'bn' ? 'English' : 'বাংলা'}</Text>
          </Pressable>
        </View>
        <Text accessibilityRole="header" className="mt-8 text-4xl font-bold text-ink">{title}</Text>
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
