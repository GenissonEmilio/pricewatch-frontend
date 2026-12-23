/// <reference types="jest" />
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react-native';
import type { PropsWithChildren } from 'react';
import CatalogoScreen from '@/app/(tabs)/catalogo';
import { createApiAdapter } from '@/api/adapter';
import { createSessionClient } from '@/api/session-client';
import { createMockApi } from '@/mocks/transport';
import { createFixtures } from '@/mocks/fixtures';
import { useCatalog } from '@/features/catalogo/useCatalog';
import { priceWatchApi } from '@/api/app-client';

jest.mock('expo-router', () => ({ Link: ({ children }: PropsWithChildren) => children }));
jest.mock('@/api/app-client', () => ({ priceWatchApi: { call: jest.fn() }, isMockApi: true, simulateNextApiFailure: jest.fn() }));

const products = createFixtures().products;
const page = (data: typeof products, current = 1, total = 4) => ({ data, meta: { page: current, pageSize: 2, total } });

test('nova observação HTTP aparece após recarga mantendo a variante', async () => {
  const mock = createMockApi();
  const api = createApiAdapter(createSessionClient({ baseUrl: 'https://mock.example.invalid/api/v1', transport: mock.transport }));
  const view = await renderHook(() => useCatalog(api, '', undefined, 20));
  await waitFor(() => expect(view.result.current.products.length).toBeGreaterThan(0));
  const product = view.result.current.products.find(item => item.lowestEligiblePrice)!;
  const offerId = product.lowestEligiblePrice!.offerId;
  mock.advanceTime(60000);
  mock.observePrice(offerId, 123456);
  await act(() => view.result.current.refresh());
  await waitFor(() => expect(view.result.current.products.find(item => item.id === product.id)?.lowestEligiblePrice?.priceCents).toBe(123456));
  const history = await api.call('listPriceHistory', { path: { id: product.id }, query: { offerId, days: 30 } });
  expect(history.data[0].observation.priceCents).toBe(123456);
});

test('acumula sem duplicar, preserva a lista na falha e repete a página pendente', async () => {
  const call = jest.fn().mockResolvedValueOnce(page(products.slice(0, 2)))
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(page([products[1], products[2]], 2));
  const api = { call } as unknown as ReturnType<typeof createApiAdapter>;
  const view = await renderHook(() => useCatalog(api, '', undefined, 2));
  await waitFor(() => expect(view.result.current.products).toHaveLength(2));
  await act(() => view.result.current.load());
  expect(view.result.current.error).toBe(true);
  expect(view.result.current.products).toHaveLength(2);
  await act(() => view.result.current.load());
  expect(view.result.current.products).toHaveLength(3);
  expect(view.result.current.hasMore).toBe(false);
  expect(call.mock.calls.map(([, input]) => input.query.page)).toEqual([1, 2, 2]);
});

test('troca de filtros cancela resultado antigo e reinicia na primeira página', async () => {
  let resolveOld!: (value: ReturnType<typeof page>) => void;
  const call = jest.fn().mockImplementationOnce(() => new Promise(resolve => { resolveOld = resolve; }))
    .mockResolvedValueOnce(page([products[2]], 1, 1));
  const api = { call } as unknown as ReturnType<typeof createApiAdapter>;
  const view = await renderHook<ReturnType<typeof useCatalog>, { category: string }>(({ category }) => useCatalog(api, '', category, 2), { initialProps: { category: 'a' } });
  await view.rerender({ category: 'b' });
  await waitFor(() => expect(view.result.current.products).toEqual([products[2]]));
  await act(async () => resolveOld(page(products.slice(0, 2))));
  expect(view.result.current.products).toEqual([products[2]]);
  expect(call.mock.calls[0][1].signal.aborted).toBe(true);
  expect(call.mock.calls[1][1].query).toMatchObject({ page: 1, categoryId: 'b' });
});

test('adapter e mock reais percorrem páginas, vazio e recuperação', async () => {
  const mock = createMockApi();
  const api = createApiAdapter(createSessionClient({ baseUrl: 'https://mock.example.invalid/api/v1', transport: mock.transport }));
  const view = await renderHook<ReturnType<typeof useCatalog>, { q: string }>(({ q }) => useCatalog(api, q, undefined, 2), { initialProps: { q: '' } });
  await waitFor(() => expect(view.result.current.products).toHaveLength(2));
  mock.failNext();
  await act(() => view.result.current.load());
  expect(view.result.current.error).toBe(true);
  await act(() => view.result.current.load());
  expect(view.result.current.products).toHaveLength(4);
  expect(view.result.current.hasMore).toBe(false);
  await view.rerender({ q: 'sem resultado' });
  await waitFor(() => expect(view.result.current.hasMore).toBe(false));
  expect(view.result.current.products).toEqual([]);
});

test('atualizar catálogo consulta novamente e falha não conserva preço antigo como atual', async () => {
  const call = jest.fn().mockResolvedValueOnce(page([products[0]], 1, 1))
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(page([products[1]], 1, 1));
  const api = { call } as unknown as ReturnType<typeof createApiAdapter>;
  const view = await renderHook(() => useCatalog(api, '', undefined, 2));
  await waitFor(() => expect(view.result.current.products).toEqual([products[0]]));
  await act(() => view.result.current.refresh());
  await waitFor(() => expect(view.result.current.error).toBe(true));
  expect(view.result.current.products).toEqual([]);
  await act(() => view.result.current.refresh());
  await waitFor(() => expect(view.result.current.products).toEqual([products[1]]));
  expect(call).toHaveBeenCalledTimes(3);
});

test('tela apresenta preço, categoria, erro de próxima página e nova tentativa', async () => {
  const call = jest.mocked(priceWatchApi!.call);
  let attempts = 0;
  call.mockImplementation(async (operation) => {
    if (operation === 'listCategories') return { data: createFixtures().categories, meta: { page: 1, pageSize: 50, total: 1 } } as never;
    attempts++;
    if (attempts === 2) throw new Error('offline');
    return (attempts === 1 ? page(products.slice(0, 2)) : page(products.slice(2), 2)) as never;
  });
  await render(<CatalogoScreen />);
  expect(await screen.findByText(products[0].name)).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Carregar mais' }));
  expect(await screen.findByText('Falha ao carregar mais produtos')).toBeOnTheScreen();
  expect(screen.getByText(products[0].name)).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: /tentar novamente/i }));
  expect(await screen.findByText('Você chegou ao fim da lista.')).toBeOnTheScreen();
});

test('busca usa o último texto, combina faixa e categoria, rejeita inversão e limpa filtros', async () => {
  const call = jest.mocked(priceWatchApi!.call);
  call.mockImplementation(async (operation, input) => {
    if (operation === 'listCategories') return { data: createFixtures().categories, meta: { page: 1, pageSize: 50, total: 1 } } as never;
    const query = ('query' in (input ?? {}) ? (input as { query?: { q?: string; minPriceCents?: number; maxPriceCents?: number } }).query : undefined);
    const matches = products.filter(product => (!query?.q || product.name.toLowerCase().includes(query.q.toLowerCase()))
      && (!query?.minPriceCents || (product.lowestEligiblePrice?.priceCents ?? 0) >= query.minPriceCents)
      && (!query?.maxPriceCents || (product.lowestEligiblePrice?.priceCents ?? Infinity) <= query.maxPriceCents));
    return page(matches.slice(0, 2), 1, matches.length) as never;
  });
  await render(<CatalogoScreen />);
  await screen.findByText(products[0].name);
  await fireEvent.changeText(screen.getByLabelText('Buscar produtos'), 'outro');
  await fireEvent.changeText(screen.getByLabelText('Buscar produtos'), 'Telefone');
  await waitFor(() => expect(call).toHaveBeenLastCalledWith('listProducts', expect.objectContaining({ query: expect.objectContaining({ q: 'Telefone' }) })), { timeout: 2000 });
  expect(call.mock.calls.filter(([operation, input]) => operation === 'listProducts' && 'query' in (input ?? {}) && (input as { query?: { q?: string } }).query?.q === 'outro')).toHaveLength(0);
  await fireEvent.changeText(screen.getByLabelText('Preço mínimo (R$)'), '1900,00');
  await fireEvent.changeText(screen.getByLabelText('Preço máximo (R$)'), '1800,00');
  expect(screen.getByText('O preço mínimo deve ser menor ou igual ao máximo.')).toBeOnTheScreen();
  const count = call.mock.calls.length;
  await new Promise(resolve => setTimeout(resolve, 400));
  expect(call.mock.calls).toHaveLength(count);
  await fireEvent.press(screen.getByRole('button', { name: 'Limpar filtros' }));
  await waitFor(() => expect(screen.getByText(products[0].name)).toBeOnTheScreen());
  expect(screen.queryByText('O preço mínimo deve ser menor ou igual ao máximo.')).toBeNull();
});
