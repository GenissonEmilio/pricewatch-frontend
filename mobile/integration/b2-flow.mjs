import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { test } from 'node:test';

import { load } from 'js-yaml';

import { createApiAdapter } from '../api/adapter.ts';
import { createSessionClient } from '../api/session-client.ts';
import { mockCredentials, mockId } from '../mocks/fixtures.ts';
import { createMockApi } from '../mocks/transport.ts';

process.env.NODE_ENV = 'test';

const contractPath = new URL('../../docs/contracts/openapi.yaml', import.meta.url);
const { examples } = load(readFileSync(contractPath, 'utf8')).components;

async function startMockHttp(t) {
  const mock = createMockApi();
  const exchanges = [];

  const server = createServer(async (request, response) => {
    try {
      const chunks = [];
      for await (const chunk of request) chunks.push(chunk);
      const body = chunks.length ? Buffer.concat(chunks).toString('utf8') : undefined;
      const url = new URL(request.url, 'http://127.0.0.1');
      const headers = new Headers(request.headers);
      const result = await mock.transport(url.href, { method: request.method, headers, body });

      exchanges.push({
        method: request.method,
        path: url.pathname + url.search,
        status: result.status,
        body: body === undefined ? undefined : JSON.parse(body),
        authenticated: headers.has('Authorization'),
      });

      response.writeHead(result.status, Object.fromEntries(result.headers));
      response.end(result.status === 204 ? undefined : Buffer.from(await result.arrayBuffer()));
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
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;
  const client = createSessionClient({ baseUrl });

  return { api: createApiAdapter(client), client, baseUrl, exchanges, mock };
}

test('B2: filtros, paginação, variante, ofertas e histórico pelo HTTP local', async (t) => {
  const { api, mock, exchanges } = await startMockHttp(t);
  const query = { q: 'Telefone', minPriceCents: 1, maxPriceCents: 300000, page: 1, pageSize: 1 };
  const first = await api.call('listProducts', { query });
  const second = await api.call('listProducts', { query: { ...query, page: 2 } });
  assert.notEqual(first.data[0].id, second.data[0].id);
  const id = first.data[0].id;
  const product = await api.call('getProduct', { path: { id } });
  assert.equal(product.data.id, id);
  const offers = await api.call('listProductOffers', { path: { id } });
  assert.ok(offers.data.every(offer => offer.productId === id));
  for (const offer of offers.data) {
    assert.ok(offer.seller.id && offer.source.code && offer.latest.fetchedAt && offer.validUntil);
  }
  const history = await api.call('listPriceHistory', { path: { id }, query: { days: 90 } });
  assert.ok(history.data.every(snapshot => offers.data.some(offer => offer.id === snapshot.offerId)));
  assert.ok(history.data.every(snapshot => Number.isFinite(Date.parse(snapshot.observation.observedAt))));
  assert.ok(exchanges.some(item => item.path.includes('minPriceCents=1') && item.path.includes('pageSize=1')));
  mock.failNext({ kind: 'http', status: 404 });
  await assert.rejects(api.call('getProduct', { path: { id } }), { status: 404 });
  assert.equal((await api.call('getProduct', { path: { id } })).data.id, id);
  mock.reset('expired');
  assert.equal((await api.call('getProduct', { path: { id } })).data.lowestEligiblePrice, null);
  assert.ok((await api.call('listProductOffers', { path: { id } })).data.every(offer => offer.freshness === 'expired'));
});
