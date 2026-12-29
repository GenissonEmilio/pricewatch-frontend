/// <reference types="jest" />
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import CatalogoScreen from '@/app/(tabs)/catalogo';
import { priceWatchApi } from '@/api/app-client';
import { createApiAdapter } from '@/api/adapter';
import { createSessionClient } from '@/api/session-client';
import { createMockApi } from '@/mocks/transport';
import { createFixtures } from '@/mocks/fixtures';

const mockNavigate = jest.fn();
jest.mock('expo-router', () => ({
  Link: ({ children, href }: { children: ReactElement; href: unknown }) =>
    require('react').cloneElement(children, { onPress: () => mockNavigate(href) }),
}));
jest.mock('@/api/app-client', () => ({ priceWatchApi: { call: jest.fn() }, isMockApi: true }));
beforeEach(() => jest.resetAllMocks());
const { products, categories } = createFixtures();

function connect(delay?: (url: URL) => Promise<void>) {
  const mock = createMockApi();
  const requests: URL[] = [];
  const api = createApiAdapter(createSessionClient({
    baseUrl: 'https://mock.example.invalid/api/v1',
    transport: async (url, options) => {
      const request = new URL(url);
      requests.push(request);
      const response = await mock.transport(url, options);
      // Retém a resposta mesmo após cancelamento para exercitar a corrida.
      await delay?.(request);
      return response;
    },
  }));
  jest.mocked(priceWatchApi!.call).mockImplementation(api.call);
  return requests;
}

test('busca descarta página atrasada, reinicia paginação e seleciona a variante correta', async () => {
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  const requests = connect(async url => {
    if (url.pathname.endsWith('/products') && url.searchParams.get('page') === '2') await pending;
  });
  await render(<CatalogoScreen />);
  await screen.findByText(products[0].name);
  await fireEvent.press(screen.getByRole('button', { name: 'Carregar mais' }));
  await waitFor(() => expect(requests.some(url => url.searchParams.get('page') === '2')).toBe(true));
  await fireEvent.changeText(screen.getByLabelText('Buscar produtos'), '256');
  await screen.findByText('Você chegou ao fim da lista.');
  expect(screen.getByText(products[1].name)).toBeOnTheScreen();
  expect(screen.queryByText(products[0].name)).toBeNull();
  await act(async () => { release(); await pending; });
  expect(screen.queryByText(products[2].name)).toBeNull();
  expect(screen.queryByText(products[3].name)).toBeNull();
  expect(requests.filter(url => url.pathname.endsWith('/products')).map(url =>
    [url.searchParams.get('page'), url.searchParams.get('q')])).toEqual([['1', null], ['2', null], ['1', '256']]);
  await fireEvent.press(screen.getByRole('button', { name: `Ver ofertas de ${products[1].name}` }));
  expect(mockNavigate).toHaveBeenLastCalledWith({ pathname: '/produtos/[productId]', params: { productId: products[1].id } });
  await fireEvent.press(screen.getByRole('button', { name: `Monitorar ${products[1].name}` }));
  expect(mockNavigate).toHaveBeenLastCalledWith({ pathname: '/alertas/novo/[productId]', params: { productId: products[1].id } });
});

test('categoria e faixa combinadas reiniciam a lista; limpar restaura a primeira página', async () => {
  const requests = connect();
  await render(<CatalogoScreen />);
  await screen.findByText(products[0].name);
  await fireEvent.press(screen.getByRole('button', { name: 'Carregar mais' }));
  await screen.findByText(products[3].name);
  await fireEvent.press(screen.getByRole('button', { name: categories[0].name }));
  expect(screen.getByRole('button', { name: categories[0].name, selected: true })).toBeOnTheScreen();
  await screen.findByText(products[0].name);
  expect(screen.queryByText(products[3].name)).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Filtrar por preço' }));
  await fireEvent.changeText(screen.getByLabelText('Preço mínimo (R$)'), '2400,00');
  await fireEvent.changeText(screen.getByLabelText('Preço máximo (R$)'), '2500,00');
  await screen.findByText('Você chegou ao fim da lista.');
  expect(screen.getByText(products[1].name)).toBeOnTheScreen();
  expect(screen.queryByText(products[0].name)).toBeNull();
  const filtered = requests.filter(url => url.pathname.endsWith('/products')).at(-1)!;
  expect(Object.fromEntries(filtered.searchParams)).toMatchObject({ page: '1', categoryId: products[0].categoryId, minPriceCents: '240000', maxPriceCents: '250000' });
  await fireEvent.press(screen.getByRole('button', { name: 'Limpar filtros' }));
  expect(screen.getByRole('button', { name: 'Todas as categorias', selected: true })).toBeOnTheScreen();
  await screen.findByText(products[0].name);
  expect(screen.getByRole('button', { name: 'Carregar mais' })).toBeOnTheScreen();
  const cleared = requests.filter(url => url.pathname.endsWith('/products')).at(-1)!;
  expect(Object.fromEntries(cleared.searchParams)).toEqual({ page: '1', pageSize: '2' });
});
