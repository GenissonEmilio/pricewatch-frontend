/// <reference types="jest" />
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import PriceHistoryScreen from '@/app/produtos/[productId]/historico';
import { priceWatchApi } from '@/api/app-client';
import { createApiAdapter } from '@/api/adapter';
import { createSessionClient } from '@/api/session-client';
import { chartPoints, groupHistory, loadPriceHistory } from '@/features/produto/historico';
import { createFixtures } from '@/mocks/fixtures';
import { createMockApi } from '@/mocks/transport';

const mockProductId = createFixtures().products[0].id;
jest.mock('expo-router', () => ({
  Link: ({ children }: { children: React.ReactNode }) => require('react').createElement(require('react-native').Text, null, children),
  useLocalSearchParams: () => ({ productId: mockProductId }),
}));
jest.mock('@/api/app-client', () => ({ priceWatchApi: { call: jest.fn() } }));

beforeEach(() => jest.clearAllMocks());

test('adapter HTTP consulta cada período e mantém oferta, loja e datas do contrato', async () => {
  const mock = createMockApi();
  const requests: string[] = [];
  const api = createApiAdapter(createSessionClient({
    baseUrl: 'https://mock.example.invalid/api/v1',
    transport: async (url, options) => { requests.push(url); return mock.transport(url, options); },
  }));
  const signal = new AbortController().signal;
  const counts = [];
  for (const days of [30, 60, 90] as const) {
    const snapshots = await loadPriceHistory(api, mockProductId, days, signal);
    counts.push(snapshots.length);
    expect(snapshots.every(item => item.offerId && item.seller.name && item.observation.observedAt)).toBe(true);
  }
  expect(counts[0]).toBeLessThan(counts[1]);
  expect(counts[1]).toBeLessThan(counts[2]);
  expect(requests.map(url => new URL(url).searchParams.get('days'))).toEqual(['30', '60', '90']);
});

test('adapter HTTP aceita histórico vazio sem criar pontos', async () => {
  const mock = createMockApi();
  const api = createApiAdapter(createSessionClient({
    baseUrl: 'https://mock.example.invalid/api/v1',
    transport: (url, options) => url.includes('/price-history')
      ? Promise.resolve(new Response(JSON.stringify({ data: [], meta: { page: 1, pageSize: 20, total: 0 } }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
      : mock.transport(url, options),
  }));
  const snapshots = await loadPriceHistory(api, mockProductId, 30, new AbortController().signal);
  expect(snapshots).toEqual([]);
  expect(chartPoints(snapshots)).toEqual([]);
});

test('agrupa lojas por oferta e não inventa pontos quando preço não existe', () => {
  const fixtures = createFixtures();
  const groups = groupHistory(fixtures.snapshots.filter(item => item.offerId === fixtures.offers[0].id || item.offerId === fixtures.offers[1].id));
  expect(groups).toHaveLength(2);
  expect(groups.every(group => group.snapshots.every(item => item.offerId === group.offerId))).toBe(true);
  expect(chartPoints([{ ...fixtures.snapshots[0], observation: { ...fixtures.snapshots[0].observation, priceCents: null } }])).toHaveLength(0);
});

test('tela troca período, mostra ponto único e estado vazio', async () => {
  const snapshot = createFixtures().snapshots[0];
  jest.mocked(priceWatchApi!.call).mockImplementation(async (_operation, input) => {
    const days = (input as { query: { days: number } }).query.days;
    return { data: days === 30 ? [snapshot] : [], meta: { page: 1, pageSize: 20, total: days === 30 ? 1 : 0 } } as never;
  });
  await render(<PriceHistoryScreen />);
  expect(await screen.findByText('Uma captura registrada; sem curva de tendência.')).toBeOnTheScreen();
  expect(screen.getByText(`Oferta ${snapshot.offerId}`)).toBeOnTheScreen();
  fireEvent.press(screen.getByRole('button', { name: '60 dias' }));
  expect(await screen.findByText('Nenhuma captura encontrada nos últimos 60 dias.')).toBeOnTheScreen();
  expect(screen.queryByText('Uma captura registrada; sem curva de tendência.')).toBeNull();
  expect(jest.mocked(priceWatchApi!.call)).toHaveBeenCalledWith('listPriceHistory', expect.objectContaining({ query: expect.objectContaining({ days: 60 }) }));
});

test('atualização do histórico consulta novamente e falha mantém a tela sem capturas inventadas', async () => {
  const snapshot = createFixtures().snapshots[0];
  const call = jest.mocked(priceWatchApi!.call);
  call.mockResolvedValueOnce({ data: [snapshot], meta: { page: 1, pageSize: 20, total: 1 } } as never)
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce({ data: [], meta: { page: 1, pageSize: 20, total: 0 } } as never);
  await render(<PriceHistoryScreen />);
  expect(await screen.findByText('Uma captura registrada; sem curva de tendência.')).toBeOnTheScreen();
  expect(screen.getByText(/Capturada em/)).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Atualizar histórico' }));
  expect(await screen.findByText('Falha ao consultar o histórico.')).toBeOnTheScreen();
  expect(screen.queryByText(`Oferta ${snapshot.offerId}`)).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Tentar novamente' }));
  expect(await screen.findByText('Nenhuma captura encontrada nos últimos 30 dias.')).toBeOnTheScreen();
});

test('falha HTTP fica visível e permite nova consulta', async () => {
  jest.mocked(priceWatchApi!.call).mockRejectedValue(new Error('offline'));
  await render(<PriceHistoryScreen />);
  expect(await screen.findByText('Falha ao consultar o histórico.')).toBeOnTheScreen();
  fireEvent.press(screen.getByRole('button', { name: 'Tentar novamente' }));
  await waitFor(() => expect(jest.mocked(priceWatchApi!.call)).toHaveBeenCalledTimes(2));
});
