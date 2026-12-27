import { useFonts } from 'expo-font';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Modal } from 'react-native';
import 'react-native-reanimated';

import { apiClient, isMockApi, priceWatchApi } from '@/api/app-client';
import { fonts, uiColors } from '@/components/ui';
import { isPushAvailable, isPushTestEnabled } from '@/features/push/native-push';
import { linkPushDevice } from '@/features/push/push-device';
import { PushNotificationNavigation } from '@/features/push/PushNotificationNavigation';
import { ServerWaitScreen } from '@/features/servidor/ServerWaitScreen';
import { useServer } from '@/features/servidor/useServer';

export { ErrorBoundary } from 'expo-router';

export const unstable_settings = {
  anchor: '(tabs)',
};

SplashScreen.preventAutoHideAsync();

async function checkApi(signal: AbortSignal) {
  const response = await priceWatchApi?.call('getReadiness', { signal });
  if (response?.data?.status !== 'ready') throw new Error('A API ainda não está pronta.');
}

const serverCheck = priceWatchApi && !isMockApi ? checkApi : undefined;

export default function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
    [fonts.medium]: require('../assets/fonts/PlusJakartaSans_500Medium.ttf'),
    [fonts.semibold]: require('../assets/fonts/PlusJakartaSans_600SemiBold.ttf'),
    [fonts.bold]: require('../assets/fonts/PlusJakartaSans_700Bold.ttf'),
    [fonts.extrabold]: require('../assets/fonts/PlusJakartaSans_800ExtraBold.ttf'),
    [fonts.icon]: require('../assets/fonts/PriceWatchIcons-Outline.ttf'),
    [fonts.iconFilled]: require('../assets/fonts/PriceWatchIcons-Filled.ttf'),
  });

  const [restoration, setRestoration] = useState<'loading' | 'ready' | 'error'>('loading');

  const server = useServer(serverCheck);
  const [opened, setOpened] = useState(false);
  if (server.status === 'ready' && !opened) setOpened(true);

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

    if (loaded && restoration === 'ready' && server.status !== 'checking') void SplashScreen.hideAsync();
  }, [loaded, restoration, server.status, error]);

  if (restoration === 'error') throw new Error('Não foi possível ler a sessão salva no dispositivo.');
  if (!loaded || restoration === 'loading') return null;

  const waiting = server.status !== 'ready' && server.status !== 'checking';
  const waitScreen = <ServerWaitScreen status={server.status} onRetry={server.retry} />;

  // Na abertura, as telas só são montadas quando a API responde.
  if (!opened) return waiting ? waitScreen : null;

  // Depois de aberto, a espera fica em uma janela por cima. As telas continuam montadas:
  // trocar a árvore durante a navegação já fechou o app no Android.
  return (
    <>
      <RootLayoutNav />
      <Modal visible={waiting} animationType="fade" onRequestClose={() => {}}>{waitScreen}</Modal>
    </>
  );
}

const theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: uiColors.accent,
    background: uiColors.background,
    card: uiColors.surface,
    text: uiColors.text,
    border: uiColors.line,
  },
};

function RootLayoutNav() {
  // Renova o vínculo do aparelho a cada abertura, sem pedir permissão.
  useEffect(() => {
    if (isPushAvailable) void linkPushDevice();
  }, []);

  return (
    <ThemeProvider value={theme}>
      <StatusBar style="dark" />
      {/* Cada tela desenha o próprio cabeçalho; o título aqui identifica a página na web. */}
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Protected guard={isPushTestEnabled}>
          <Stack.Screen
            name="teste-push"
            options={{
              title: 'Teste de notificações',
              headerShown: true,
            }}
          />
        </Stack.Protected>
        <Stack.Screen name="produtos/[productId]" options={{ title: 'Produto' }} />
        <Stack.Screen name="produtos/[productId]/historico" options={{ title: 'Histórico de preços' }} />
      </Stack>
      {(isPushAvailable || isPushTestEnabled) && priceWatchApi && <PushNotificationNavigation />}
    </ThemeProvider>
  );
}
