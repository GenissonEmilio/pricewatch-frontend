import { useFonts } from 'expo-font';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import 'react-native-reanimated';

import { apiClient, priceWatchApi } from '@/api/app-client';
import { uiColors } from '@/components/ui';
import { isPushTestEnabled } from '@/features/push/native-push';
import { PushNotificationNavigation } from '@/features/push/PushNotificationNavigation';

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

const theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: uiColors.accent,
    background: uiColors.background,
    card: uiColors.surface,
    text: uiColors.text,
    border: uiColors.border,
  },
};

function RootLayoutNav() {
  return (
    <ThemeProvider value={theme}>
      <StatusBar style="light" />
      {/* Cada tela desenha o próprio cabeçalho; o título aqui identifica a página na web. */}
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Protected guard={isPushTestEnabled}>
          <Stack.Screen
            name="teste-push"
            options={{
              title: 'Teste de notificações',
              headerShown: true,
              headerStyle: { backgroundColor: uiColors.primary },
              headerTintColor: uiColors.onDark,
            }}
          />
        </Stack.Protected>
        <Stack.Screen name="produtos/[productId]" options={{ title: 'Produto' }} />
        <Stack.Screen name="produtos/[productId]/historico" options={{ title: 'Histórico de preços' }} />
      </Stack>
      {isPushTestEnabled && priceWatchApi && <PushNotificationNavigation />}
    </ThemeProvider>
  );
}
