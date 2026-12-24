import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';

import type { PushDeviceRegistration } from '@/api/contract.generated';

export const isPushTestEnabled = __DEV__
  && process.env.EXPO_PUBLIC_PUSH_TEST === '1'
  && (Platform.OS === 'android' || Platform.OS === 'ios')
  && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;

export class PushSetupError extends Error {}

export async function getPushRegistration(): Promise<PushDeviceRegistration> {
  const platform = Platform.OS;
  if (platform !== 'android' && platform !== 'ios') {
    throw new PushSetupError('Abra o build de desenvolvimento em um celular.');
  }

  const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
  if (typeof projectId !== 'string' || !projectId) {
    throw new PushSetupError('Configure o ID do projeto Expo antes de cadastrar o aparelho.');
  }

  const notifications = await requireNotificationPermission();

  try {
    const { data } = await notifications.getExpoPushTokenAsync({ projectId });
    return { expoPushToken: data, platform };
  } catch {
    throw new PushSetupError('Falha ao obter o token do Expo. Confira a conexão e a configuração de push deste build.');
  }
}

async function requireNotificationPermission() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const notifications = require('expo-notifications') as typeof import('expo-notifications');
  if (Platform.OS === 'android') {
    await notifications.setNotificationChannelAsync('price-alerts', {
      name: 'Alertas de preço',
      importance: notifications.AndroidImportance.HIGH,
    });
  }

  function canReceive(settings: Awaited<ReturnType<typeof notifications.getPermissionsAsync>>) {
    return settings.granted || (Platform.OS === 'ios' && settings.ios?.status === notifications.IosAuthorizationStatus.PROVISIONAL);
  }

  let permission = await notifications.getPermissionsAsync();
  if (!canReceive(permission) && permission.canAskAgain) {
    permission = await notifications.requestPermissionsAsync();
  }
  if (!canReceive(permission)) {
    throw new PushSetupError('Autorize as notificações nos ajustes do celular e tente novamente.');
  }

  return notifications;
}

export async function getLocalTestRegistration(): Promise<PushDeviceRegistration> {
  await requireNotificationPermission();
  return {
    expoPushToken: 'ExpoPushToken[token-ficticio-fe024]',
    platform: Platform.OS === 'ios' ? 'ios' : 'android',
  };
}

let lastLocalNotificationId = 0;

export async function scheduleLocalPushTest(scenario: 'valid' | 'invalid' | 'duplicate') {
  const notifications = await requireNotificationPermission();
  const productId = scenario === 'invalid' ? 'produto-invalido'
    : 'a0000000-0000-4000-8000-000000000002';
  // Cada disparo tem seu próprio ID. As duas cópias do mesmo disparo compartilham esse ID.
  lastLocalNotificationId = Math.max(Date.now(), lastLocalNotificationId + 1);
  const suffix = lastLocalNotificationId.toString(16).padStart(12, '0');
  const notificationId = `f0000000-0000-4000-8000-${suffix}`;

  for (const seconds of scenario === 'duplicate' ? [3, 8] : [3]) {
    await notifications.scheduleNotificationAsync({
      content: {
        title: 'PriceWatch · notificação local',
        body: scenario === 'duplicate' ? 'Cópia da mesma mensagem de teste.' : 'Evento simulado de preço.',
        data: { productId, notificationId, type: 'price_target_reached' },
      },
      trigger: {
        type: notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds,
        channelId: 'price-alerts',
      },
    });
  }
}
