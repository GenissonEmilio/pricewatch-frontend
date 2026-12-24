/// <reference types="jest" />

import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { useEffect, type ReactElement } from 'react';

import { apiClient, priceWatchApi, simulateNextApiFailure } from '@/api/app-client';
import type { ReadNotificationEnvelope } from '@/api/contract.generated';
import NotificacoesScreen from '@/app/(tabs)/notificacoes';
import ContaScreen from '@/app/conta';
import { loadNotificationPage, type NotificationPage } from '@/features/notificacoes/notificacoes';
import { createFixtures } from '@/mocks/fixtures';

jest.mock('@/api/app-client', () => ({
  apiClient: { getSession: jest.fn() },
  priceWatchApi: { call: jest.fn(), logout: jest.fn() },
  isMockApi: true,
  simulateNextApiFailure: jest.fn(),
}));

jest.mock('@/features/notificacoes/notificacoes', () => ({
  loadNotificationPage: jest.fn(),
}));

const mockNavigate = jest.fn();
jest.mock('expo-router', () => ({
  Link: ({ children, href }: { children: ReactElement; href: unknown }) =>
    require('react').cloneElement(children, { onPress: () => mockNavigate(href) }),
  Redirect: () => null,
  Stack: { Screen: () => null },
  router: { replace: jest.fn() },
  useFocusEffect: mockUseFocusEffect,
}));

let mockFocused = true;

function mockUseFocusEffect(effect: () => void | (() => void)) {
  const focused = mockFocused;
  useEffect(() => {
    if (focused) return effect();
  }, [effect, focused]);
}

const call = jest.mocked(priceWatchApi!.call);
const load = jest.mocked(loadNotificationPage);
const logout = jest.mocked(priceWatchApi!.logout);
const getSession = jest.mocked(apiClient!.getSession);
const { notifications, user } = createFixtures();
const event = notifications[0];
const readAt = '2026-12-05T12:15:00Z';

function notificationPage(read: string | null = null): NotificationPage {
  return {
    result: {
      data: [{ ...event, readAt: read }],
      meta: { page: 1, pageSize: 20, total: 1 },
    },
    shops: new Map([[event.id, { kind: 'found', name: 'Loja Exemplo' }]]),
  };
}

beforeEach(() => {
  mockNavigate.mockClear();
  mockFocused = true;
  call.mockReset();
  load.mockReset();
  logout.mockReset();
  getSession.mockReset();
  getSession.mockReturnValue({ accessToken: 'acesso-ficticio', refreshToken: 'refresh-ficticio' });
  jest.mocked(router.replace).mockClear();
  jest.mocked(simulateNextApiFailure).mockClear();
});

test('abre a variante indicada pela notificação usando somente productId', async () => {
  load.mockResolvedValueOnce(notificationPage());
  await render(<NotificacoesScreen />);
  await fireEvent.press(await screen.findByRole('button', { name: 'Ver produto da notificação' }));
  expect(mockNavigate).toHaveBeenCalledWith({
    pathname: '/produtos/[productId]', params: { productId: event.productId },
  });
});

test('marca como lida após confirmação e mantém um cartão ao voltar à aba', async () => {
  load.mockResolvedValueOnce(notificationPage());
  load.mockResolvedValueOnce(notificationPage(readAt));
  let confirm!: (response: ReadNotificationEnvelope) => void;
  call.mockReturnValueOnce(new Promise<ReadNotificationEnvelope>((resolve) => { confirm = resolve; }));

  const view = await render(<NotificacoesScreen />);
  expect(await screen.findByText('Loja: Loja Exemplo')).toBeOnTheScreen();
  expect(screen.getByText(/Preço observado:.*1\.899,00/)).toBeOnTheScreen();

  const button = screen.getByRole('button', { name: 'Marcar como lida' });
  await fireEvent.press(button);
  expect(button).toBeDisabled();
  await fireEvent.press(button);
  expect(call).toHaveBeenCalledTimes(1);
  expect(call).toHaveBeenCalledWith('markNotificationRead', {
    path: { id: event.id },
    signal: expect.any(AbortSignal),
  });
  expect(screen.getByText('Não lida')).toBeOnTheScreen();

  await act(async () => confirm({ data: { ...event, readAt } }));
  expect(screen.getByText('Lida')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Marcar como lida' })).toBeNull();

  mockFocused = false;
  await view.rerender(<NotificacoesScreen />);
  mockFocused = true;
  await view.rerender(<NotificacoesScreen />);

  expect(await screen.findByText('Lida')).toBeOnTheScreen();
  expect(screen.getAllByText('Preço-alvo atingido')).toHaveLength(1);
  expect(load).toHaveBeenCalledTimes(2);
});

test('falha de leitura conserva a notificação como não lida', async () => {
  load.mockResolvedValueOnce(notificationPage());
  call.mockRejectedValueOnce(new TypeError('Falha de rede simulada.'));

  await render(<NotificacoesScreen />);
  await fireEvent.press(await screen.findByRole('button', { name: 'Simular falha na próxima leitura' }));
  expect(simulateNextApiFailure).not.toHaveBeenCalled();

  await fireEvent.press(screen.getByRole('button', { name: 'Marcar como lida' }));

  expect(simulateNextApiFailure).toHaveBeenCalledTimes(1);
  expect(await screen.findByText('Não foi possível confirmar a leitura. Tente novamente.')).toBeOnTheScreen();
  expect(screen.getByText('Não lida')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Marcar como lida' })).toBeEnabled();
});

test('distingue falha de consulta de uma lista vazia', async () => {
  load.mockRejectedValueOnce(new TypeError('Falha de rede simulada.'));
  load.mockResolvedValueOnce({
    result: { data: [], meta: { page: 1, pageSize: 20, total: 0 } },
    shops: new Map(),
  });

  await render(<NotificacoesScreen />);
  expect(await screen.findByText('Não foi possível carregar as notificações')).toBeOnTheScreen();
  expect(screen.queryByText('Nenhuma notificação')).toBeNull();

  await fireEvent.press(screen.getByRole('button', { name: 'Tentar novamente' }));
  expect(await screen.findByText('Nenhuma notificação')).toBeOnTheScreen();
});

test('a conta exibe nome e e-mail consultados e oferece a ação de sair', async () => {
  call.mockResolvedValueOnce({ data: user });
  logout.mockResolvedValueOnce(undefined);

  await render(<ContaScreen />);
  expect(await screen.findByText(user.name)).toBeOnTheScreen();
  expect(screen.getByText(user.email)).toBeOnTheScreen();
  expect(call).toHaveBeenCalledWith('getCurrentUser', { signal: expect.any(AbortSignal) });

  await fireEvent.press(screen.getByRole('button', { name: 'Sair' }));
  expect(logout).toHaveBeenCalledTimes(1);
  expect(router.replace).toHaveBeenCalledWith('/login');
});
