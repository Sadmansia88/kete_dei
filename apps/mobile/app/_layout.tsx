import '../global.css';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View } from 'react-native';
import { AppProvider, useApp } from '@/hooks/session';

function Screens() {
  const { session, ready } = useApp();
  if (!ready) return <View className="flex-1 items-center justify-center bg-bg"><ActivityIndicator /></View>;
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={session !== null}><Stack.Screen name="index" /></Stack.Protected>
      <Stack.Protected guard={session === null}><Stack.Screen name="sign-in" /><Stack.Screen name="sign-up" /></Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return <AppProvider><StatusBar style="auto" /><Screens /></AppProvider>;
}
