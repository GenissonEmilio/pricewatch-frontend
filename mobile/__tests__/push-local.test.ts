/// <reference types="jest" />

import type { NotificationRequestInput } from 'expo-notifications';
import { getLocalTestRegistration, scheduleLocalPushTest } from '@/features/push/native-push';

jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { executionEnvironment: 'bare' },
  ExecutionEnvironment: { StoreClient: 'storeClient' },
}));
jest.mock('expo-notifications', () => ({
  setNotificationChannelAsync: jest.fn(),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
  getExpoPushTokenAsync: jest.fn(),
  AndroidImportance: { HIGH: 4 },
  SchedulableTriggerInputTypes: { TIME_INTERVAL: 'timeInterval' },
}));

const notifications = jest.requireMock('expo-notifications');

beforeEach(() => {
  jest.resetAllMocks();
  notifications.getPermissionsAsync.mockResolvedValue({ granted: true });
});

test('permissão negada impede o disparo local', async () => {
  notifications.getPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: true });
  notifications.requestPermissionsAsync.mockResolvedValue({ granted: false });

  await expect(scheduleLocalPushTest('valid')).rejects.toThrow('Autorize as notificações');
  expect(notifications.requestPermissionsAsync).toHaveBeenCalledTimes(1);
  expect(notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
});

test('registro simulado usa token fictício sem consultar o provedor', async () => {
  await expect(getLocalTestRegistration()).resolves.toEqual({
    expoPushToken: 'ExpoPushToken[token-ficticio-fe024]',
    platform: 'android',
  });
  expect(notifications.getExpoPushTokenAsync).not.toHaveBeenCalled();
});

test('duas notificações locais carregam a mesma identidade de mensagem', async () => {
  await scheduleLocalPushTest('duplicate');

  const [first, second] = notifications.scheduleNotificationAsync.mock.calls.map(([item]: [NotificationRequestInput]) => item);
  expect(notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(2);
  expect(first.content.data).toEqual(second.content.data);
  expect(first.content.data).toMatchObject({
    productId: 'a0000000-0000-4000-8000-000000000002',
    type: 'price_target_reached',
  });
  expect(first.trigger.seconds).toBe(3);
  expect(second.trigger.seconds).toBe(8);
});

test('dois disparos separados usam IDs diferentes mesmo com o relógio igual', async () => {
  const now = jest.spyOn(Date, 'now').mockReturnValue(1_800_000_000_000);
  try {
    await scheduleLocalPushTest('valid');
    await scheduleLocalPushTest('valid');
  } finally {
    now.mockRestore();
  }

  const [first, second] = notifications.scheduleNotificationAsync.mock.calls.map(
    ([item]: [NotificationRequestInput]) => item,
  );
  expect(first.content.data?.notificationId).toEqual(expect.any(String));
  expect(second.content.data?.notificationId).toEqual(expect.any(String));
  expect(second.content.data?.notificationId).not.toBe(first.content.data?.notificationId);
});
