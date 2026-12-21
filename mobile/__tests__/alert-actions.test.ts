/** @jest-environment node */
/// <reference types="jest" />

import { createApiAdapter } from '@/api/adapter';
import { createSessionClient } from '@/api/session-client';
import { createFixtures } from '@/mocks/fixtures';
import { createMockApi } from '@/mocks/transport';

const paused = createFixtures().alerts[0];
const path = { id: paused.id };
const alertPath = `/api/v1/alerts/${paused.id}`;

async function setup() {
  const mock = createMockApi();
  const mutations: {
    method: string;
    path: string;
    body: unknown;
    authenticated: boolean;
    status: number;
  }[] = [];

  const api = createApiAdapter(createSessionClient({
    baseUrl: 'https://mock.example.invalid/api/v1',
    transport: async (url, options) => {
      const response = await mock.transport(url, options);
      if (options.method === 'PATCH' || options.method === 'DELETE') {
        mutations.push({
          method: options.method,
          path: new URL(url).pathname,
          body: options.body ? JSON.parse(String(options.body)) : undefined,
          authenticated: new Headers(options.headers).has('Authorization'),
          status: response.status,
        });
      }
      return response;
    },
  }));

  await api.login(mock.credentials);
  return { api, mock, mutations };
}

test('envia só o status e preserva alvo e último disparo ao reativar e pausar', async () => {
  const { api, mock, mutations } = await setup();
  const before = await api.call('listNotifications');

  const { data: active } = await api.call('updateAlert', { path, body: { status: 'active' } });
  expect(active).toMatchObject({
    productId: paused.productId,
    targetPriceCents: paused.targetPriceCents,
    lastTriggeredAt: paused.lastTriggeredAt,
    status: 'active',
  });

  mock.advanceTime(60_000);
  const replay = await api.call('updateAlert', { path, body: { status: 'active' } });
  expect(replay.data).toEqual(active);

  const result = await api.call('updateAlert', { path, body: { status: 'paused' } });
  expect(result.data).toMatchObject({
    status: 'paused',
    targetPriceCents: paused.targetPriceCents,
    lastTriggeredAt: paused.lastTriggeredAt,
  });
  expect((await api.call('getAlert', { path })).data).toEqual(result.data);
  expect(await api.call('listNotifications')).toEqual(before);
  expect(mutations).toEqual(['active', 'active', 'paused'].map((status) => ({
    method: 'PATCH',
    path: alertPath,
    body: { status },
    authenticated: true,
    status: 200,
  })));
});

test('exclui com HTTP 204 e preserva a notificação já emitida', async () => {
  const { api, mutations } = await setup();
  const before = await api.call('listNotifications');
  expect(before.data).toEqual(
    expect.arrayContaining([expect.objectContaining({ alertId: paused.id })]),
  );

  await expect(api.call('deleteAlert', { path })).resolves.toBeUndefined();
  expect(mutations).toEqual([{
    method: 'DELETE',
    path: alertPath,
    body: undefined,
    authenticated: true,
    status: 204,
  }]);
  await expect(api.call('getAlert', { path })).rejects.toMatchObject({ status: 404 });
  const list = await api.call('listAlerts', { query: { status: 'paused' } });
  expect(list.meta.total).toBe(0);
  expect(await api.call('listNotifications')).toEqual(before);
});

test('uma falha no transporte preserva o alerta em nova consulta', async () => {
  const { api, mock } = await setup();
  mock.failNext();

  await expect(api.call('deleteAlert', { path })).rejects.toThrow('Falha de rede simulada.');
  expect((await api.call('getAlert', { path })).data).toEqual(paused);
});