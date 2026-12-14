/** @jest-environment node */
/// <reference types="jest" />

import { createApiAdapter } from '@/api/adapter';
import { createSessionClient } from '@/api/session-client';
import {
  loadMonitoring,
  selectCurrentOffer,
  selectLastCapture,
} from '@/features/monitoramento/monitoramento';
import { mockId, type MockScenario } from '@/mocks/fixtures';
import { createMockApi } from '@/mocks/transport';

async function setup(scenario: MockScenario = 'default') {
  const mock = createMockApi({ scenario });
  const api = createApiAdapter(createSessionClient({
    baseUrl: 'https://mock.example.invalid/api/v1',
    transport: mock.transport,
  }));
  await api.login(mock.credentials);

  return {
    api,
    mock,
    load: () => loadMonitoring(api, new AbortController().signal),
  };
}

test('lista os alertas pausados e encontra a menor oferta em reais da variante', async () => {
  const { load } = await setup();
  const home = await load();

  expect(home.active).toEqual({ items: [], total: 0 });
  expect(home.paused.total).toBe(1);

  const alert = home.paused.items[0];
  const product = home.products.get(alert.productId)!;
  const current = selectCurrentOffer(product.offers)!;

  expect(product.name).toBe('Telefone Exemplo 128 GB');
  expect(current.priceCents).toBe(189900);
  expect(current.offer.seller.name).toBe('Loja Exemplo');
  expect(current.offer.source.name).toBe('Fonte fictícia');
  expect(current.offer.latest.fetchedAt).toBe('2026-12-05T12:01:00Z');
  expect(selectCurrentOffer(product.offers, Date.parse(current.offer.validUntil))).toBeUndefined();
});

test.each(['expired', 'unavailable'] as const)(
  'mantém os dados da captura sem oferecer preço atual no cenário %s',
  async (scenario) => {
    const { load } = await setup(scenario);
    const home = await load();
    const product = home.products.get(home.paused.items[0].productId)!;

    expect(home.paused.items[0].targetPriceCents).toBe(199900);
    expect(selectCurrentOffer(product.offers)).toBeUndefined();
    expect(selectLastCapture(product.offers)?.latest.fetchedAt).toEqual(expect.any(String));
  },
);

test('reconsulta os contadores e o preço-alvo após criar e editar pelo adapter', async () => {
  const { api, load } = await setup();
  const initial = await load();
  expect(initial.active.total).toBe(0);
  expect(initial.paused.total).toBe(1);

  const { data: alert } = await api.call('createAlert', {
    body: { productId: mockId('a', 2), targetPriceCents: 220000 },
  });
  const created = await load();
  expect(created.active.total).toBe(1);
  expect(created.active.items).toContainEqual(expect.objectContaining({
    id: alert.id, targetPriceCents: 220000, status: 'active',
  }));

  await api.call('updateAlert', {
    path: { id: alert.id },
    body: { targetPriceCents: 210000, status: 'paused' },
  });
  const edited = await load();
  expect(edited.active.total).toBe(0);
  expect(edited.paused.total).toBe(2);
  expect(edited.paused.items).toContainEqual(expect.objectContaining({
    id: alert.id, targetPriceCents: 210000, status: 'paused',
  }));
});

test('rejeita um alvo inválido e mantém a home sem novo alerta', async () => {
  const { api, load } = await setup();

  await expect(api.call('createAlert', {
    body: { productId: mockId('a', 2), targetPriceCents: 0 },
  })).rejects.toMatchObject({ status: 400, code: 'VALIDATION_ERROR' });

  expect((await load()).active.total).toBe(0);
});

test('diferencia lista vazia de falha e permite recuperar a consulta', async () => {
  const { mock, load } = await setup('empty');

  mock.failNext();
  await expect(load()).rejects.toThrow('Falha de rede simulada.');
  const home = await load();

  expect(home.active).toEqual({ items: [], total: 0 });
  expect(home.paused).toEqual({ items: [], total: 0 });
  expect(home.products.size).toBe(0);
});