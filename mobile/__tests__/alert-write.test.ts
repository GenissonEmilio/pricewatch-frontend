/** @jest-environment node */
/// <reference types="jest" />

import { createApiAdapter } from '@/api/adapter';
import { createSessionClient } from '@/api/session-client';
import { createFixtures, mockId } from '@/mocks/fixtures';
import { createMockApi } from '@/mocks/transport';

const paused = createFixtures().alerts[0];

async function setup() {
  const mock = createMockApi();
  const requests: {
    method: string | undefined;
    path: string;
    body: unknown;
    authenticated: boolean;
    status: number;
  }[] = [];

  const api = createApiAdapter(createSessionClient({
    baseUrl: 'https://mock.example.invalid/api/v1',
    transport: async (url, options) => {
      const response = await mock.transport(url, options);
      const path = new URL(url).pathname;
      if (path.startsWith('/api/v1/alerts')) {
        requests.push({
          method: options.method,
          path,
          body: options.body ? JSON.parse(String(options.body)) : undefined,
          authenticated: new Headers(options.headers).has('Authorization'),
          status: response.status,
        });
      }
      return response;
    },
  }));

  await api.login(mock.credentials);
  return { api, requests };
}

test('serializa a criação autenticada e lê o alerta confirmado no 201', async () => {
  const { api, requests } = await setup();
  const body = { productId: mockId('a', 2), targetPriceCents: 220000 };

  const { data } = await api.call('createAlert', { body });

  expect(requests).toEqual([{
    method: 'POST',
    path: '/api/v1/alerts',
    body,
    authenticated: true,
    status: 201,
  }]);
  expect(data).toMatchObject({ ...body, status: 'active' });
});

test('serializa o PATCH apenas com o alvo e mantém o alerta pausado ao consultar de novo', async () => {
  const { api, requests } = await setup();
  const path = { id: paused.id };

  const { data } = await api.call('updateAlert', {
    path,
    body: { targetPriceCents: 209900 },
  });

  expect(requests[0]).toEqual({
    method: 'PATCH',
    path: `/api/v1/alerts/${paused.id}`,
    body: { targetPriceCents: 209900 },
    authenticated: true,
    status: 200,
  });
  expect(data).toMatchObject({ id: paused.id, status: 'paused', targetPriceCents: 209900 });
  expect((await api.call('getAlert', { path })).data).toEqual(data);
});

test('o transporte simulado retorna o conflito previsto para um produto já monitorado', async () => {
  const { api, requests } = await setup();

  await expect(api.call('createAlert', {
    body: { productId: paused.productId, targetPriceCents: 209900 },
  })).rejects.toMatchObject({ status: 409, code: 'ALERT_ALREADY_EXISTS' });

  expect(requests[0].status).toBe(409);
});