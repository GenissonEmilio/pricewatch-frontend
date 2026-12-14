/// <reference types="jest" />

import { fireEvent, render, screen } from '@testing-library/react-native';
import { useEffect, type PropsWithChildren } from 'react';

import MonitoramentoScreen from '@/app/(tabs)/monitoramento';
import { loadMonitoring, type MonitoringData } from '@/features/monitoramento/monitoramento';
import { createFixtures } from '@/mocks/fixtures';

jest.mock('@/api/app-client', () => ({
  apiClient: { getSession: () => ({ accessToken: 'token-ficticio' }) },
  priceWatchApi: {},
  isMockApi: true,
}));

jest.mock('@/features/monitoramento/monitoramento', () => ({
  ...jest.requireActual('@/features/monitoramento/monitoramento'),
  loadMonitoring: jest.fn(),
}));

jest.mock('expo-router', () => ({
  Link: ({ children }: PropsWithChildren) => children,
  useFocusEffect: mockUseFocusEffect,
}));

let mockFocused = true;

function mockUseFocusEffect(effect: () => void | (() => void)) {
  const focused = mockFocused;

  useEffect(() => {
    if (focused) return effect();
  }, [effect, focused]);
}

const loadHome = jest.mocked(loadMonitoring);

function homeWithTarget(targetPriceCents: number): MonitoringData {
  const { products, offers, alerts } = createFixtures();
  const alert = { ...alerts[0], targetPriceCents };
  const product = products.find((entry) => entry.id === alert.productId)!;

  return {
    active: { items: [], total: 0 },
    paused: { items: [alert], total: 1 },
    products: new Map([[product.id, {
      name: product.name,
      offers: offers.filter((offer) => offer.productId === product.id),
    }]]),
  };
}

beforeEach(() => {
  mockFocused = true;
  loadHome.mockReset();
});

test('reconsulta no retorno à aba e exibe o preço-alvo atualizado', async () => {
  loadHome.mockResolvedValueOnce(homeWithTarget(199900));
  loadHome.mockResolvedValueOnce(homeWithTarget(179900));

  const view = await render(<MonitoramentoScreen />);
  expect(await screen.findByText('Alertas pausados (1)')).toBeOnTheScreen();
  expect(screen.getByText(/Preço-alvo.*1\.999,00/)).toBeOnTheScreen();

  mockFocused = false;
  await view.rerender(<MonitoramentoScreen />);
  expect(loadHome).toHaveBeenCalledTimes(1);

  mockFocused = true;
  await view.rerender(<MonitoramentoScreen />);
  expect(await screen.findByText(/Preço-alvo.*1\.799,00/)).toBeOnTheScreen();
  expect(screen.queryByText(/Preço-alvo.*1\.999,00/)).toBeNull();
  expect(loadHome).toHaveBeenCalledTimes(2);
});

test('mostra a falha e restaura o cartão ao tentar novamente', async () => {
  loadHome.mockRejectedValueOnce(new TypeError('Falha simulada'));
  loadHome.mockResolvedValueOnce(homeWithTarget(199900));

  await render(<MonitoramentoScreen />);
  expect(await screen.findByText('Não foi possível carregar os alertas')).toBeOnTheScreen();
  expect(screen.queryByText('Telefone Exemplo 128 GB')).toBeNull();

  await fireEvent.press(screen.getByRole('button', { name: 'Tentar novamente' }));
  expect(await screen.findByText('Telefone Exemplo 128 GB')).toBeOnTheScreen();
  expect(screen.getByText(/Menor oferta elegível.*1\.899,00/)).toBeOnTheScreen();
});