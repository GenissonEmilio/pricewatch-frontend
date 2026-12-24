/** @jest-environment node */
/// <reference types="jest" />

import { createApiAdapter } from '@/api/adapter';
import { createSessionClient } from '@/api/session-client';
import {
  loadMonitoring,
  selectCurrentOffer,
  selectLastCapture,
} from '@/features/monitoramento/monitoramento';
import { createFixtures, mockId, type MockScenario } from '@/mocks/fixtures';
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

test('41 alertas percorrem três páginas e consultam no máximo quatro produtos simultaneamente', async () => {
  const fixture = createFixtures();
  const alerts = Array.from({ length: 41 }, (_, index) => ({
    ...fixture.alerts[0], id: mockId('c', index + 100), productId: mockId('a', index + 100), status: 'active',
  }));
  const requests: URL[] = [];
  let inFlight = 0;
  let maximum = 0;
  const client = createSessionClient({
    baseUrl: 'https://mock.example.invalid/api/v1',
    transport: async raw => {
      const url = new URL(raw);
      requests.push(url);
      inFlight += 1;
      maximum = Math.max(maximum, inFlight);
      try {
        await new Promise(resolve => setTimeout(resolve, 2));
        let body;
        if (url.pathname.endsWith('/alerts')) {
          const page = Number(url.searchParams.get('page'));
          const pageSize = Number(url.searchParams.get('pageSize'));
          const items = url.searchParams.get('status') === 'active' ? alerts : [];
          body = { data: items.slice((page - 1) * pageSize, page * pageSize), meta: { page, pageSize, total: items.length } };
        } else {
          const id = url.pathname.split('/')[3];
          const offerId = mockId('b', Number(id.split('-').at(-1)));
          body = url.pathname.endsWith('/offers')
            ? { data: [{ ...fixture.offers[0], id: offerId, productId: id }], meta: { page: 1, pageSize: 20, total: 1 } }
            : { data: { ...fixture.products[0], id, lowestEligiblePrice: { ...fixture.products[0].lowestEligiblePrice!, offerId } } };
        }
        return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
      } finally {
        inFlight -= 1;
      }
    },
  });
  await client.setSession(fixture.session);
  const result = await loadMonitoring(createApiAdapter(client), new AbortController().signal);
  expect(result.active.items).toHaveLength(41);
  expect(result.paused.items).toHaveLength(0);
  expect(result.products.size).toBe(41);
  expect(maximum).toBe(4);
  expect(requests).toHaveLength(86); // 4 páginas de alertas + detalhe/ofertas de 41 produtos.
  expect(requests.filter(url => url.searchParams.get('status') === 'active')
    .map(url => url.searchParams.get('page'))).toEqual(['1', '2', '3']);
  expect(requests.filter(url => url.searchParams.has('pageSize'))
    .every(url => url.searchParams.get('pageSize') === '20')).toBe(true);
});
