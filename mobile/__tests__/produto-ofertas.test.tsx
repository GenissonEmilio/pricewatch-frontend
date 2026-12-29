/// <reference types="jest" />
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import ProductScreen from '@/app/produtos/[productId]';
import { priceWatchApi } from '@/api/app-client';
import { createApiAdapter } from '@/api/adapter';
import { createSessionClient } from '@/api/session-client';
import { formatMoney, loadEquivalentOffers, validOfferUrl } from '@/features/produto/ofertas';
import { createFixtures } from '@/mocks/fixtures';
import { createMockApi } from '@/mocks/transport';
import * as Linking from 'expo-linking';

const mockProductId = createFixtures().products[0].id;
const mockNavigate = jest.fn();
jest.mock('expo-router', () => ({
  Link: ({ children, href, asChild }: { children: React.ReactNode; href: unknown; asChild?: boolean }) => {
    const React = require('react') as typeof import('react');
    return asChild
      ? React.cloneElement(children as React.ReactElement<{ onPress?: () => void }>, { onPress: () => mockNavigate(href) })
      : React.createElement(require('react-native').Text, null, children);
  },
  useLocalSearchParams: () => ({ productId: mockProductId }),
}));
jest.mock('@/api/app-client', () => ({ priceWatchApi: { call: jest.fn() } }));
jest.mock('expo-linking', () => ({ openURL: jest.fn() }));

beforeEach(() => jest.clearAllMocks());

test('Monitorar abre o formulário com o produto estável ao trocar a loja mais barata', async () => {
  const fixtures = createFixtures();
  const original = fixtures.products[0];
  for (const offerId of fixtures.offers.filter(offer => offer.productId === mockProductId).slice(0, 2).map(offer => offer.id)) {
    const product = { ...original, lowestEligiblePrice: { ...original.lowestEligiblePrice!, offerId } };
    jest.mocked(priceWatchApi!.call).mockImplementation(async operation => operation === 'getProduct'
      ? { data: product } as never
      : { data: fixtures.offers.filter(offer => offer.productId === mockProductId), meta: { page: 1, pageSize: 20, total: 2 } } as never);
    const view = await render(<ProductScreen />);
    await screen.findByText(product.name);
    await fireEvent.press(screen.getByRole('button', { name: `Monitorar ${product.name}` }));
    await view.unmount();
  }
  expect(mockNavigate).toHaveBeenCalledTimes(2);
  expect(mockNavigate).toHaveBeenNthCalledWith(1, { pathname: '/alertas/novo/[productId]', params: { productId: mockProductId } });
  expect(mockNavigate).toHaveBeenNthCalledWith(2, { pathname: '/alertas/novo/[productId]', params: { productId: mockProductId } });
});

test('adapter consulta ofertas do mesmo produto, incluindo a vencida, sem misturar variantes', async () => {
  const mock = createMockApi();
  const api = createApiAdapter(createSessionClient({ baseUrl: 'https://mock.example.invalid/api/v1', transport: mock.transport }));
  const offers = await loadEquivalentOffers(api, mockProductId, new AbortController().signal);
  expect(offers.length).toBeGreaterThan(1);
  expect(offers.every(offer => offer.productId === mockProductId)).toBe(true);
  expect(offers.some(offer => offer.freshness === 'expired')).toBe(true);
  expect(offers.some(offer => offer.id === offer.productId)).toBe(false);
});

test('adapter preserva validade, disponibilidade e fonte da API e não troca falha por fixture', async () => {
  const mock = createMockApi({ scenario: 'expired' });
  const api = createApiAdapter(createSessionClient({ baseUrl: 'https://mock.example.invalid/api/v1', transport: mock.transport }));
  const product = await api.call('getProduct', { path: { id: mockProductId } });
  const offers = await loadEquivalentOffers(api, mockProductId, new AbortController().signal);
  expect(product.data.lowestEligiblePrice).toBeNull();
  expect(offers.every(offer => offer.freshness === 'expired' && !offer.eligible)).toBe(true);
  expect(offers.every(offer => offer.source.name && offer.latest.fetchedAt && offer.validUntil)).toBe(true);
  mock.failNext();
  await expect(api.call('getProduct', { path: { id: mockProductId } })).rejects.toThrow();
});

test('só aceita endereço HTTPS sem credenciais', () => {
  expect(validOfferUrl('https://loja.example/oferta')).toBe('https://loja.example/oferta');
  expect(validOfferUrl('http://loja.example/oferta')).toBeUndefined();
  expect(validOfferUrl('https:loja.example/oferta')).toBeUndefined();
  expect(validOfferUrl('https:///loja.example/oferta')).toBeUndefined();
  expect(validOfferUrl('https://user:pass@loja.example/oferta')).toBeUndefined();
  expect(validOfferUrl('javascript:alert(1)')).toBeUndefined();
  expect(validOfferUrl(null)).toBeUndefined();
});

test('respeita o limite de 2048 caracteres da URL de origem', () => {
  const prefix = 'https://loja.example/';
  const atLimit = prefix + 'a'.repeat(2048 - prefix.length);

  expect(validOfferUrl(atLimit)).toBe(atLimit);
  expect(validOfferUrl(atLimit + 'a')).toBeUndefined();
});

test.each([
  ['BRL', 150, 1.5],
  ['JPY', 150, 150],
  ['KWD', 150, 0.15],
] as const)('formata %s usando a menor unidade da moeda', (currency, minorUnits, expected) => {
  const formatted = new Intl.NumberFormat('pt-BR', { style: 'currency', currency }).format(expected);
  expect(formatMoney(minorUnits, currency)).toBe(formatted);
});

test('tela apresenta ofertas e abre somente o link validado', async () => {
  const fixtures = createFixtures();
  const offer = fixtures.offers.find(entry => entry.productId === mockProductId)!;
  const invalid = { ...offer, id: 'b0000000-0000-4000-8000-000000000099', latest: { ...offer.latest, sourceUrl: 'https:invalid.example/oferta' } };
  jest.mocked(priceWatchApi!.call).mockImplementation(async operation => {
    if (operation === 'getProduct') return { data: fixtures.products[0] } as never;
    return { data: [offer, invalid], meta: { page: 1, pageSize: 20, total: 2 } } as never;
  });
  jest.mocked(Linking.openURL).mockResolvedValue(undefined as never);
  await render(<ProductScreen />);
  expect(await screen.findByText('Onde comprar')).toBeOnTheScreen();
  expect(screen.getByText('Ver histórico de preços')).toBeOnTheScreen();
  for (const details of screen.getAllByRole('button', { name: /Detalhes da oferta/ })) await fireEvent.press(details);
  expect(screen.getAllByText('Origem')).toHaveLength(2);
  expect(screen.getAllByText(offer.source.name)).toHaveLength(2);
  expect(screen.getAllByText('Frete não informado')).toHaveLength(2);
  expect(screen.getAllByRole('button', { name: /Abrir oferta/ })).toHaveLength(1);
  await fireEvent.press(screen.getByRole('button', { name: /Abrir oferta/ }));
  expect(Linking.openURL).toHaveBeenCalledWith(validOfferUrl(offer.latest.sourceUrl));
});

test('falha do modo real fica visível e permite tentar novamente', async () => {
  jest.mocked(priceWatchApi!.call).mockRejectedValue(new Error('offline'));
  await render(<ProductScreen />);
  expect(await screen.findByText('Falha ao consultar o produto.')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Tentar novamente' }));
  await waitFor(() => expect(jest.mocked(priceWatchApi!.call)).toHaveBeenCalledTimes(4));
});

test('atualização troca preço vencido por captura nova e falha não mostra preço fictício', async () => {
  const expired = createFixtures('expired');
  const fresh = createFixtures();
  let state: 'expired' | 'fresh' | 'error' = 'expired';
  jest.mocked(priceWatchApi!.call).mockImplementation(async operation => {
    if (state === 'error') throw new Error('offline');
    const fixtures = state === 'expired' ? expired : fresh;
    return operation === 'getProduct' ? { data: fixtures.products[0] } as never
      : { data: fixtures.offers.filter(offer => offer.productId === mockProductId), meta: { page: 1, pageSize: 20, total: 3 } } as never;
  });

  await render(<ProductScreen />);
  expect(await screen.findByText('Sem preço válido agora')).toBeOnTheScreen();
  expect(screen.getAllByText('Preço vencido').length).toBeGreaterThan(0);
  await fireEvent.press(screen.getAllByRole('button', { name: /Detalhes da oferta/ })[0]);
  expect(screen.getAllByText('Capturado').length).toBeGreaterThan(0);
  expect(screen.getByText(/capturas periódicas/)).toBeOnTheScreen();

  state = 'fresh';
  await fireEvent.press(screen.getByRole('button', { name: 'Atualizar dados' }));
  expect(await screen.findByText(/Melhor preço agora/)).toBeOnTheScreen();
  expect(screen.getByText('Melhor preço agora · Loja Exemplo')).toBeOnTheScreen();
  expect(screen.getAllByText(/válido até/).length).toBeGreaterThan(0);

  state = 'error';
  await fireEvent.press(screen.getByRole('button', { name: 'Atualizar dados' }));
  expect(await screen.findByText('Falha ao consultar o produto.')).toBeOnTheScreen();
  expect(screen.queryByText(/Melhor preço agora/)).toBeNull();
  state = 'fresh';
  await fireEvent.press(screen.getByRole('button', { name: 'Tentar novamente' }));
  expect(await screen.findByText(/Melhor preço agora/)).toBeOnTheScreen();
});
