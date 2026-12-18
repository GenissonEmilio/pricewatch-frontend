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

  const notifications = await import('expo-notifications');
  if (platform === 'android') {
    await notifications.setNotificationChannelAsync('price-alerts', {
      name: 'Alertas de preço',
      importance: notifications.AndroidImportance.HIGH,
    });
  }

  function canReceive(settings: Awaited<ReturnType<typeof notifications.getPermissionsAsync>>) {
    return settings.granted || settings.ios?.status === notifications.IosAuthorizationStatus.PROVISIONAL;
  }

  let permission = await notifications.getPermissionsAsync();
  if (!canReceive(permission) && permission.canAskAgain) {
    permission = await notifications.requestPermissionsAsync();
  }
  if (!canReceive(permission)) {
    throw new PushSetupError('Autorize as notificações nos ajustes do celular e tente novamente.');
  }

  try {
    const { data } = await notifications.getExpoPushTokenAsync({ projectId });
    return { expoPushToken: data, platform };
  } catch {
    throw new PushSetupError('Falha ao obter o token do Expo. Confira a conexão e a configuração de push deste build.');
  }
}
