import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import 'react-native-reanimated';

import { apiClient } from '@/api/app-client';
import { useColorScheme } from '@/components/useColorScheme';

export { ErrorBoundary } from 'expo-router';

export const unstable_settings = {
  anchor: '(tabs)',
};

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
  });

  const [restoration, setRestoration] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    let active = true;

    async function restore() {
      try {
        await apiClient?.restoreSession();
        if (active) setRestoration('ready');
      } catch {
        if (active) {
          void SplashScreen.hideAsync();
          setRestoration('error');
        }
      }
    }

    void restore();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (error) {
      void SplashScreen.hideAsync();
      throw error;
    }

    if (loaded && restoration === 'ready') void SplashScreen.hideAsync();
  }, [loaded, restoration, error]);

  if (restoration === 'error') throw new Error('Não foi possível ler a sessão salva no dispositivo.');
  if (!loaded || restoration === 'loading') return null;

  return <RootLayoutNav />;
}

function RootLayoutNav() {
  const colorScheme = useColorScheme();

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      </Stack>
    </ThemeProvider>
  );
}