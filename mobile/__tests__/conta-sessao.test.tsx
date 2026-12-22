/// <reference types="jest" />

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Redirect, router } from 'expo-router';
import { useEffect } from 'react';

import { createApiAdapter } from '@/api/adapter';
import { apiClient, priceWatchApi } from '@/api/app-client';
import { createSessionClient } from '@/api/session-client';
import ContaScreen from '@/app/conta';
import { createFixtures } from '@/mocks/fixtures';
import { createMockApi } from '@/mocks/transport';

jest.mock('@/api/app-client', () => ({
  apiClient: { getSession: jest.fn() },
  isMockApi: false,
  priceWatchApi: { call: jest.fn(), logout: jest.fn() },
}));

jest.mock('expo-router', () => ({
  Redirect: jest.fn(() => null),
  Stack: { Screen: () => null },
  router: { replace: jest.fn() },
  useFocusEffect: mockUseFocusEffect,
}));

function mockUseFocusEffect(effect: () => void | (() => void)) {
  useEffect(effect, [effect]);
}

const { user } = createFixtures();

beforeEach(() => {
  jest.clearAllMocks();
});

async function setupAccount(waitForLogout?: Promise<void>) {
  const mock = createMockApi();
  const client = createSessionClient({
    baseUrl: 'https://mock.example.invalid/api/v1',
    async transport(url, options) {
      if (new URL(url).pathname.endsWith('/auth/logout')) await waitForLogout;
      return mock.transport(url, options);
    },
  });
  const api = createApiAdapter(client);

  jest.mocked(apiClient!.getSession).mockImplementation(client.getSession);
  jest.mocked(priceWatchApi!.call).mockImplementation(api.call);
  jest.mocked(priceWatchApi!.logout).mockImplementation(api.logout);

  const { data: session } = await api.login(mock.credentials);
  return { api, client, mock, session };
}

test('mantém a conta aberta quando o acesso expirado é renovado', async () => {
  const { client, mock, session } = await setupAccount();
  mock.advanceTime(900_001);

  await render(<ContaScreen />);

  expect(await screen.findByText(user.email)).toBeOnTheScreen();
  expect(client.getSession()?.refreshToken).toBeDefined();
  expect(client.getSession()?.refreshToken).not.toBe(session.refreshToken);
  expect(router.replace).not.toHaveBeenCalled();
});

test('pede novo login quando o servidor revoga a sessão', async () => {
  const { api, client, mock, session } = await setupAccount();
  await api.call('logout', { body: { refreshToken: session.refreshToken } });
  expect(client.getSession()).toBeDefined();
  mock.advanceTime(900_001);

  await render(<ContaScreen />);

  await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/login'));
  expect(client.getSession()).toBeUndefined();
  expect(screen.queryByText(user.email)).toBeNull();
});

test('aguarda o logout e bloqueia a conta ao reabrir a tela', async () => {
  let confirmLogout!: () => void;
  const pendingLogout = new Promise<void>((resolve) => { confirmLogout = resolve; });
  const { client } = await setupAccount(pendingLogout);

  const view = await render(<ContaScreen />);
  expect(await screen.findByText(user.email)).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('button', { name: 'Sair' }));
  expect(screen.getByText('Saindo…')).toBeOnTheScreen();
  expect(router.replace).not.toHaveBeenCalled();
  expect(client.getSession()).toBeDefined();

  await act(async () => { confirmLogout(); });

  await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/login'));
  expect(client.getSession()).toBeUndefined();

  await view.unmount();
  await render(<ContaScreen />);
  expect(jest.mocked(Redirect).mock.lastCall?.[0]).toEqual({ href: '/login' });
  expect(screen.queryByText(user.email)).toBeNull();
});