/** @jest-environment node */
/// <reference types="jest" />

import { createApiAdapter } from '@/api/adapter';
import type { HttpTransport } from '@/api/client';
import type { SnapshotList } from '@/api/contract.generated';
import { createSessionClient } from '@/api/session-client';
import { loadNotificationPage } from '@/features/notificacoes/notificacoes';
import { createMockApi } from '@/mocks/transport';

function createClient(transport: HttpTransport) {
  return createApiAdapter(createSessionClient({
    baseUrl: 'https://mock.example.invalid/api/v1',
    transport,
  }));
}

test('encontra a loja da captura e preserva o preço histórico da notificação', async () => {
  const mock = createMockApi();
  const paths: URL[] = [];
  const api = createClient((url, options) => {
    paths.push(new URL(url));
    return mock.transport(url, options);
  });
  await api.login(mock.credentials);

  const page = await loadNotificationPage(api, 1, new AbortController().signal);
  const event = page.result.data[0];
  const history = paths.find((url) => url.searchParams.has('offerId'));

  expect(event.priceCents).toBe(189900);
  expect(page.shops.get(event.id)).toEqual({ kind: 'found', name: 'Loja Exemplo' });
  expect(history?.pathname).toBe(`/api/v1/products/${event.productId}/price-history`);
  expect(history?.searchParams.get('offerId')).toBe(event.offerId);
  expect(history?.searchParams.get('days')).toBe('90');
});

test.each(['sem captura correspondente', 'falha de consulta'] as const)(
  'preserva a notificação quando o histórico não fornece a loja (%s)',
  async (scenario) => {
    const mock = createMockApi();
    const api = createClient(async (url, options) => {
      const history = new URL(url).searchParams.has('offerId');
      if (history && scenario === 'falha de consulta') throw new TypeError('Rede indisponível.');

      const response = await mock.transport(url, options);
      if (!history) return response;

      const original: SnapshotList = await response.json();
      return Response.json({
        ...original,
        data: original.data.map((snapshot) => ({
          ...snapshot,
          observation: { ...snapshot.observation, priceCents: 1 },
        })),
      });
    });
    await api.login(mock.credentials);

    const page = await loadNotificationPage(api, 1, new AbortController().signal);
    const event = page.result.data[0];

    expect(page.result.meta.total).toBe(1);
    expect(event.priceCents).toBe(189900);
    expect(page.shops.get(event.id)).toEqual(
      scenario === 'falha de consulta' ? { kind: 'error' } : undefined,
    );
  },
);

test('persiste readAt entre sessões e mantém a primeira leitura em um PATCH repetido', async () => {
  const mock = createMockApi();
  const requests: {
    path: string;
    body: RequestInit['body'];
    authenticated: boolean;
    status: number;
  }[] = [];
  const transport: HttpTransport = async (url, options) => {
    const response = await mock.transport(url, options);
    if (options.method === 'PATCH') {
      requests.push({
        path: new URL(url).pathname,
        body: options.body,
        authenticated: new Headers(options.headers).has('Authorization'),
        status: response.status,
      });
    }
    return response;
  };
  const api = createClient(transport);
  await api.login(mock.credentials);

  const initial = await api.call('listNotifications', { query: { read: false } });
  const event = initial.data[0];
  const path = { id: event.id };
  const { data: marked } = await api.call('markNotificationRead', { path });
  expect(marked.readAt).toEqual(expect.any(String));
  await api.logout();

  const reopened = createClient(transport);
  await reopened.login(mock.credentials);
  const result = await reopened.call('listNotifications', { query: { read: true } });
  expect(result.meta.total).toBe(1);
  expect(result.data[0]).toMatchObject({ id: event.id, readAt: marked.readAt });
  expect((await reopened.call('listNotifications', { query: { read: false } })).meta.total).toBe(0);

  mock.advanceTime(60_000);
  const repeated = await reopened.call('markNotificationRead', { path });
  expect(repeated.data.readAt).toBe(marked.readAt);

  const expectedRequest = {
    path: `/api/v1/notifications/${event.id}/read`,
    body: undefined,
    authenticated: true,
    status: 200,
  };
  expect(requests).toEqual([expectedRequest, expectedRequest]);
});