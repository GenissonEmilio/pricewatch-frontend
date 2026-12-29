/// <reference types="jest" />

import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useEffect, type PropsWithChildren } from 'react';

import { priceWatchApi, simulateNextApiFailure } from '@/api/app-client';
import type { Alert, AlertEnvelope } from '@/api/contract.generated';
import MonitoramentoScreen from '@/app/(tabs)/monitoramento';
import { loadMonitoring, type MonitoringData } from '@/features/monitoramento/monitoramento';
import { createFixtures } from '@/mocks/fixtures';

jest.mock('@/api/app-client', () => ({
  apiClient: { getSession: () => ({ accessToken: 'token-ficticio' }) },
  priceWatchApi: { call: jest.fn() },
  isMockApi: true,
  simulateNextApiFailure: jest.fn(),
}));

jest.mock('@/features/monitoramento/monitoramento', () => ({
  ...jest.requireActual('@/features/monitoramento/monitoramento'),
  loadMonitoring: jest.fn(),
}));

jest.mock('expo-router', () => ({
  Link: ({ children }: PropsWithChildren) => children,
  useFocusEffect: mockUseFocusEffect,
}));

function mockUseFocusEffect(effect: () => void | (() => void)) {
  useEffect(effect, [effect]);
}

const call = jest.mocked(priceWatchApi!.call);
const load = jest.mocked(loadMonitoring);
const { alerts, products, offers } = createFixtures();
const paused = alerts[0];
const product = products.find((item) => item.id === paused.productId)!;

function monitoring(alert?: Alert): MonitoringData {
  const empty = { items: [], total: 0 };
  const group = alert ? { items: [alert], total: 1 } : empty;

  return {
    active: alert?.status === 'active' ? group : empty,
    paused: alert?.status === 'paused' ? group : empty,
    products: new Map([[product.id, {
      name: product.name,
      offers: offers.filter((offer) => offer.productId === product.id),
    }]]),
  };
}

async function renderPausedAlert() {
  load.mockResolvedValueOnce(monitoring(paused));
  await render(<MonitoramentoScreen />);
  await screen.findByText('Alertas pausados (1)');
}

async function openDeleteDialog() {
  await fireEvent.press(screen.getByRole('button', { name: 'Excluir alerta' }));
  return screen.getByRole('button', { name: 'Confirmar exclusão' });
}

beforeEach(() => {
  call.mockReset();
  load.mockReset();
  jest.mocked(simulateNextApiFailure).mockClear();
});

test('cancelar a exclusão mantém o alerta e não envia requisição', async () => {
  await renderPausedAlert();
  await openDeleteDialog();

  await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));

  expect(screen.queryByRole('button', { name: 'Confirmar exclusão' })).toBeNull();
  expect(screen.getByText('Alertas pausados (1)')).toBeOnTheScreen();
  expect(call).not.toHaveBeenCalled();
  expect(load).toHaveBeenCalledTimes(1);
});

test('confirma uma exclusão por vez e recarrega depois da resposta', async () => {
  await renderPausedAlert();
  load.mockResolvedValueOnce(monitoring());
  let finish!: (result: undefined) => void;
  call.mockReturnValueOnce(new Promise<undefined>((resolve) => { finish = resolve; }));

  const confirm = await openDeleteDialog();
  await fireEvent.press(confirm);
  expect(confirm).toBeDisabled();
  await fireEvent.press(confirm);

  expect(call).toHaveBeenCalledTimes(1);
  expect(call).toHaveBeenCalledWith('deleteAlert', {
    path: { id: paused.id },
    signal: expect.any(AbortSignal),
  });
  expect(load).toHaveBeenCalledTimes(1);

  await act(async () => finish(undefined));
  expect(await screen.findByText('Você ainda não tem alertas')).toBeOnTheScreen();
  expect(load).toHaveBeenCalledTimes(2);
});

test('exibe o erro de exclusão e mantém o cartão após falha', async () => {
  await renderPausedAlert();
  call.mockRejectedValueOnce(new TypeError('Falha de rede simulada.'));

  await fireEvent.press(screen.getByRole('button', { name: 'Simular falha na próxima ação' }));
  expect(simulateNextApiFailure).not.toHaveBeenCalled();

  await fireEvent.press(await openDeleteDialog());

  expect(simulateNextApiFailure).toHaveBeenCalledTimes(1);
  expect(await screen.findByText('Não foi possível excluir o alerta. Tente novamente.')).toBeOnTheScreen();
  expect(screen.getByText('Alertas pausados (1)')).toBeOnTheScreen();
  expect(screen.getByText(product.name)).toBeOnTheScreen();
  expect(load).toHaveBeenCalledTimes(1);
});

test('reativa e pausa pelo status confirmado na nova consulta', async () => {
  await renderPausedAlert();
  const active: Alert = { ...paused, status: 'active' };
  load.mockResolvedValueOnce(monitoring(active));
  load.mockResolvedValueOnce(monitoring(paused));
  let finish!: (value: AlertEnvelope) => void;
  call.mockReturnValueOnce(new Promise<AlertEnvelope>((resolve) => { finish = resolve; }));
  call.mockResolvedValueOnce({ data: paused });

  await fireEvent.press(screen.getByRole('button', { name: 'Reativar alerta' }));
  expect(call).toHaveBeenNthCalledWith(1, 'updateAlert', {
    path: { id: paused.id },
    body: { status: 'active' },
    signal: expect.any(AbortSignal),
  });
  expect(load).toHaveBeenCalledTimes(1);
  expect(screen.getByText('Alertas pausados (1)')).toBeOnTheScreen();

  await act(async () => finish({ data: active }));
  expect(await screen.findByText('Alertas ativos (1)')).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('button', { name: 'Pausar alerta' }));
  expect(call).toHaveBeenNthCalledWith(2, 'updateAlert', {
    path: { id: paused.id },
    body: { status: 'paused' },
    signal: expect.any(AbortSignal),
  });
  expect(await screen.findByText('Alertas pausados (1)')).toBeOnTheScreen();
});