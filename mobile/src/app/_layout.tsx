import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';
import { startLiveCapture } from '../lib/ingest';
import { useTheme } from '../lib/theme';

export default function RootLayout() {
  const t = useTheme();
  const scheme = useColorScheme();

  // Listen for new payment alerts for as long as the app is alive.
  useEffect(() => startLiveCapture(), []);

  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: t.bg },
          headerTintColor: t.text,
          headerShadowVisible: false,
          contentStyle: { backgroundColor: t.bg },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="add" options={{ title: 'Add transaction', presentation: 'modal' }} />
        <Stack.Screen name="transaction/[id]" options={{ title: 'Transaction' }} />
      </Stack>
    </>
  );
}
