import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import 'react-native-reanimated';

import { isMockApi, priceWatchApi } from '@/api/app-client';
import { useColorScheme } from '@/components/useColorScheme';
import { isPushTestEnabled } from '@/features/push/native-push';
import { PushNotificationNavigation } from '@/features/push/PushNotificationNavigation';

export {
  // Catch any errors thrown by the Layout component.
  ErrorBoundary,
} from 'expo-router';

export const unstable_settings = {
  // Ensure that reloading on `/modal` keeps a back button present.
  anchor: '(tabs)',
};

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
  });

  // Expo Router uses Error Boundaries to catch errors in the navigation tree.
  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (loaded) {
      SplashScreen.hideAsync();
    }
  }, [loaded]);

  if (!loaded) {
    return null;
  }

  return <RootLayoutNav />;
}

function RootLayoutNav() {
  const colorScheme = useColorScheme();

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Protected guard={isPushTestEnabled}>
          <Stack.Screen name="teste-push" options={{ title: 'Teste de notificações' }} />
        </Stack.Protected>
        <Stack.Screen name="produtos/[productId]" options={{ title: 'Produto' }} />
      </Stack>
      {isPushTestEnabled && !isMockApi && priceWatchApi && <PushNotificationNavigation />}
    </ThemeProvider>
  );
}
