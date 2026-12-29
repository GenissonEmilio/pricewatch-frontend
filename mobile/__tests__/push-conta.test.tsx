/// <reference types="jest" />

import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useEffect } from 'react';
import { Linking } from 'react-native';

import { createApiAdapter } from '@/api/adapter';
import { apiClient, priceWatchApi } from '@/api/app-client';
import { createSessionClient } from '@/api/session-client';
import { PushRow } from '@/features/push/PushRow';
import { linkPushDevice } from '@/features/push/push-device';
import { createMockApi } from '@/mocks/transport';

jest.mock('@/api/app-client', () => ({
  apiClient: { getSession: jest.fn() },
  isMockApi: false,
  priceWatchApi: { call: jest.fn() },
}));
jest.mock('expo-router', () => ({ useFocusEffect: mockUseFocusEffect }));
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { executionEnvironment: 'bare', easConfig: { projectId: 'projeto-ficticio' } },
  ExecutionEnvironment: { StoreClient: 'storeClient' },
}));
jest.mock('expo-notifications', () => ({
  setNotificationChannelAsync: jest.fn(),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  getExpoPushTokenAsync: jest.fn(),
  AndroidImportance: { HIGH: 4 },
  IosAuthorizationStatus: { PROVISIONAL: 3 },
}));

function mockUseFocusEffect(effect: () => void | (() => void)) {
  useEffect(effect, [effect]);
}

const notifications = jest.requireMock('expo-notifications');

async function signIn(mock = createMockApi()) {
  const client = createSessionClient({
    baseUrl: 'https://mock.example.invalid/api/v1',
    transport: mock.transport,
  });
  const api = createApiAdapter(client);
  jest.mocked(apiClient!.getSession).mockImplementation(client.getSession);
  jest.mocked(priceWatchApi!.call).mockImplementation(api.call);
  await api.login(mock.credentials);
  return { api, client, mock };
}

beforeEach(() => {
  jest.resetAllMocks();
  notifications.getPermissionsAsync.mockResolvedValue({ granted: true });
  notifications.getExpoPushTokenAsync.mockResolvedValue({ data: 'ExpoPushToken[aparelho-ficticio]' });
});

test('sem sessão, não consulta permissão nem API', async () => {
  await expect(linkPushDevice()).resolves.toEqual({ status: 'off' });
  expect(notifications.getPermissionsAsync).not.toHaveBeenCalled();
  expect(priceWatchApi!.call).not.toHaveBeenCalled();
});

test('vincula o aparelho à sessão do app, e de novo após sair e entrar', async () => {
  const { client, mock } = await signIn();
  await expect(linkPushDevice()).resolves.toEqual({ status: 'active' });
  await expect(linkPushDevice()).resolves.toEqual({ status: 'active' });

  await client.logout();
  await expect(linkPushDevice()).resolves.toEqual({ status: 'off' });

  await signIn(mock);
  await expect(linkPushDevice()).resolves.toEqual({ status: 'active' });
  expect(notifications.requestPermissionsAsync).not.toHaveBeenCalled();
});

test('explica quando o aparelho ficou preso a uma sessão não encerrada', async () => {
  const { mock } = await signIn();
  await linkPushDevice();
  await signIn(mock);

  await expect(linkPushDevice()).resolves.toMatchObject({
    status: 'error',
    message: expect.stringContaining('sessão anterior'),
  });
});

test('só pede a permissão depois do toque e mostra o aviso ativado', async () => {
  await signIn();
  notifications.getPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: true });
  notifications.requestPermissionsAsync.mockResolvedValue({ granted: true });

  await render(<PushRow disabled={false} />);
  expect(await screen.findByText(/Toque para receber/)).toBeOnTheScreen();
  expect(notifications.requestPermissionsAsync).not.toHaveBeenCalled();

  await fireEvent.press(screen.getByRole('button', { name: 'Avisos no celular' }));
  expect(await screen.findByText(/^Ativados/)).toBeOnTheScreen();
  expect(notifications.requestPermissionsAsync).toHaveBeenCalledTimes(1);
});

test('com a permissão bloqueada, abre os ajustes do celular', async () => {
  const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
  await signIn();
  notifications.getPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: false });

  await render(<PushRow disabled={false} />);
  await screen.findByText(/^Bloqueados/);
  await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Avisos no celular' })); });
  expect(openSettings).toHaveBeenCalledTimes(1);
});

test('falha ao obter o token permite tentar de novo', async () => {
  await signIn();
  notifications.getExpoPushTokenAsync.mockRejectedValueOnce(new Error('sem rede'));

  await render(<PushRow disabled={false} />);
  await screen.findByText(/não conseguiu registrar os avisos/);
  await fireEvent.press(screen.getByRole('button', { name: 'Avisos no celular' }));
  expect(await screen.findByText(/^Ativados/)).toBeOnTheScreen();
});
