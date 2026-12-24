import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { test } from 'node:test';

import { load } from 'js-yaml';

import { createApiAdapter } from '../api/adapter.ts';
import { createSessionClient } from '../api/session-client.ts';
import { mockId } from '../mocks/fixtures.ts';
import { createMockApi } from '../mocks/transport.ts';

process.env.NODE_ENV = 'test';

const contractPath = new URL('../../docs/contracts/openapi.yaml', import.meta.url);
const { examples } = load(readFileSync(contractPath, 'utf8')).components;

async function startMockHttp(t) {
  const mock = createMockApi();
  const exchanges = [];

  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url, 'http://127.0.0.1');
      const result = await mock.transport(url.href, {
        method: request.method,
        headers: new Headers(request.headers),
      });
      exchanges.push({ method: request.method, url, status: result.status });
      response.writeHead(result.status, Object.fromEntries(result.headers));
      response.end(Buffer.from(await result.arrayBuffer()));
    } catch {
      response.destroy();
    }
  });

  t.after(async () => {
    if (!server.listening) return;
    const closed = once(server, 'close');
    server.close();
    server.closeAllConnections();
    await closed;
  });

  const listening = once(server, 'listening');
  server.listen(0, '127.0.0.1');
  await listening;

  const { port } = server.address();
  const client = createSessionClient({ baseUrl: `http://127.0.0.1:${port}/api/v1` });

  function assertGet(path, params = {}, status = 200) {
    const exchange = exchanges.at(-1);
    assert.equal(exchange.method, 'GET');
    assert.equal(exchange.url.pathname, `/api/v1${path}`);
    assert.equal(exchange.status, status);
    assert.deepEqual(
      [...exchange.url.searchParams].sort(),
      Object.entries(params).map(([name, value]) => [name, String(value)]).sort(),
    );
  }

  return { api: createApiAdapter(client), assertGet, mock };
}

test('B2: filtros, paginação, variante, ofertas e histórico pelo HTTP local', async (t) => {
  const { api, assertGet, mock } = await startMockHttp(t);
  const expectedProduct = examples.Product.value.data;
  const expectedOffer = examples.OfferList.value.data[0];
  const otherVariantId = mockId('a', 2);
  const query = {
    q: 'Telefone',
    categoryId: expectedProduct.categoryId,
    minPriceCents: 180000,
    maxPriceCents: 260000,
    page: 1,
    pageSize: 1,
  };

  const first = await api.call('listProducts', { query });
  assertGet('/products', query);
  assert.deepEqual(first.data, [expectedProduct]);
  assert.deepEqual(first.meta, { page: 1, pageSize: 1, total: 2 });

  const nextPage = { ...query, page: 2 };
  const second = await api.call('listProducts', { query: nextPage });
  assertGet('/products', nextPage);
  assert.deepEqual(second.data.map(({ id }) => id), [otherVariantId]);
  assert.deepEqual(second.meta, { page: 2, pageSize: 1, total: 2 });

  const lowerCeiling = { ...query, maxPriceCents: 200000 };
  const filtered = await api.call('listProducts', { query: lowerCeiling });
  assertGet('/products', lowerCeiling);
  assert.deepEqual(filtered.data.map(({ id }) => id), [expectedProduct.id]);
  assert.equal(filtered.meta.total, 1);

  const id = expectedProduct.id;
  const product = await api.call('getProduct', { path: { id } });
  assertGet(`/products/${id}`);
  assert.deepEqual(product.data, expectedProduct);

  const offers = await api.call('listProductOffers', { path: { id } });
  assertGet(`/products/${id}/offers`);
  assert.deepEqual(offers.data.find((offer) => offer.id === expectedOffer.id), expectedOffer);
  assert.ok(offers.data.every((offer) => offer.productId === id));

  const historyQuery = { offerId: expectedOffer.id, days: 30 };
  const history = await api.call('listPriceHistory', { path: { id }, query: historyQuery });
  assertGet(`/products/${id}/price-history`, historyQuery);
  assert.ok(history.data.length > 0, 'O histórico da oferta deve conter uma captura.');
  assert.ok(history.data.every((snapshot) => snapshot.offerId === expectedOffer.id));
  assert.deepEqual(history.data[0], {
    ...examples.Snapshot.value.data,
    id: mockId('a', 100),
  });

  mock.failNext({ kind: 'http', status: 404 });
  await assert.rejects(api.call('getProduct', { path: { id } }), { status: 404 });
  assertGet(`/products/${id}`, {}, 404);
  assert.deepEqual(await api.call('getProduct', { path: { id } }), product);
  assertGet(`/products/${id}`);

  mock.reset('expired');
  assert.equal((await api.call('getProduct', { path: { id } })).data.lowestEligiblePrice, null);
  const expired = await api.call('listProductOffers', { path: { id } });
  assert.ok(expired.data.length > 0);
  assert.ok(expired.data.every((offer) => offer.freshness === 'expired' && !offer.eligible));
});