import { Link, Stack } from 'expo-router';

import { AppButton, Screen, ScreenState } from '@/components/ui';

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'Página não encontrada' }} />
      <Screen title="PriceWatch" back>
        <ScreenState kind="error" title="Esta tela não existe." />
        <Link href="/" asChild>
          <AppButton label="Ir para o início" />
        </Link>
      </Screen>
    </>
  );
}
