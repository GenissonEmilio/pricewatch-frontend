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

test('B1: cadastra, entra, compartilha o refresh e encerra a sessão por HTTP', async (t) => {
  const { api, client, exchanges, mock } = await startMockHttp(t);
  const credentials = { email: 'b1-teste@example.com', password: 'senha-ficticia-123' };
  const registration = { name: 'Conta B1 de teste', ...credentials };

  const { data: account } = await api.call('register', { body: registration });
  assert.equal(client.getSession(), undefined);
  assert.deepEqual(exchanges[0], {
    method: 'POST',
    path: '/api/v1/auth/register',
    status: 201,
    body: registration,
    authenticated: false,
  });

  await assert.rejects(api.call('register', { body: registration }), {
    status: 409,
    code: 'EMAIL_ALREADY_REGISTERED',
  });

  await api.login(credentials);
  const oldSession = client.getSession();
  assert.ok(oldSession);
  assert.equal((await api.call('getCurrentUser')).data.id, account.id);

  mock.advanceTime(900_001);
  const [first, second] = await Promise.all([
    api.call('getCurrentUser'),
    api.call('getCurrentUser'),
  ]);
  assert.equal(first.data.id, account.id);
  assert.deepEqual(first, second);

  const renewals = exchanges.filter(({ path }) => path === '/api/v1/auth/refresh');
  assert.deepEqual(renewals, [{
    method: 'POST',
    path: '/api/v1/auth/refresh',
    status: 200,
    body: { refreshToken: oldSession.refreshToken },
    authenticated: false,
  }]);
  assert.ok(exchanges.some(({ path, status }) => path === '/api/v1/users/me' && status === 401));

  const renewed = client.getSession();
  assert.ok(renewed);
  assert.notEqual(renewed.refreshToken, oldSession.refreshToken);
  await api.logout();

  assert.deepEqual(exchanges.at(-1), {
    method: 'POST',
    path: '/api/v1/auth/logout',
    status: 204,
    body: { refreshToken: renewed.refreshToken },
    authenticated: false,
  });
  assert.equal(client.getSession(), undefined);
  await assert.rejects(api.call('refreshSession', {
    body: { refreshToken: renewed.refreshToken },
  }), { status: 401, code: 'INVALID_REFRESH_TOKEN' });
});

test('B1: mutações de alertas persistem e falhas preservam o estado', async (t) => {
  const { api, exchanges, mock } = await startMockHttp(t);
  await api.login(mockCredentials);
  const afterLogin = exchanges.length;
  const createBody = { productId: mockId('a', 2), targetPriceCents: 199900 };
  const { data: created } = await api.call('createAlert', { body: createBody });
  assert.equal(created.productId, createBody.productId);
  assert.equal(created.status, 'active');
  const path = { id: created.id };
  const alertUrl = `/api/v1/alerts/${path.id}`;

  await assert.rejects(api.call('createAlert', { body: createBody }), {
    status: 409,
    code: 'ALERT_ALREADY_EXISTS',
  });

  const pauseBody = { status: 'paused', targetPriceCents: 190000 };
  const paused = await api.call('updateAlert', { path, body: pauseBody });
  assert.equal(paused.data.status, 'paused');
  assert.equal(paused.data.targetPriceCents, 190000);
  assert.deepEqual(await api.call('getAlert', { path }), paused);

  const reactivateBody = { status: 'active' };
  const active = await api.call('updateAlert', { path, body: reactivateBody });
  assert.equal(active.data.status, 'active');
  assert.equal(active.data.targetPriceCents, 190000);
  assert.equal(active.data.lastTriggeredAt, created.lastTriggeredAt);

  mock.failNext();
  await assert.rejects(api.call('deleteAlert', { path }), { name: 'TypeError' });
  assert.deepEqual(await api.call('getAlert', { path }), active);
  assert.equal(await api.call('deleteAlert', { path }), undefined);
  await assert.rejects(api.call('getAlert', { path }), { status: 404 });

  const requests = exchanges.slice(afterLogin);
  assert.ok(requests.every(({ authenticated }) => authenticated));
  assert.deepEqual(requests.map(({ method, path, status, body }) => [method, path, status, body]), [
    ['POST', '/api/v1/alerts', 201, createBody],
    ['POST', '/api/v1/alerts', 409, createBody],
    ['PATCH', alertUrl, 200, pauseBody],
    ['GET', alertUrl, 200, undefined],
    ['PATCH', alertUrl, 200, reactivateBody],
    ['GET', alertUrl, 200, undefined],
    ['DELETE', alertUrl, 204, undefined],
    ['GET', alertUrl, 404, undefined],
  ]);
});

test('B1: um 403 autenticado não dispara refresh', async (t) => {
  const { api, exchanges } = await startMockHttp(t);
  await api.login(mockCredentials);
  const afterLogin = exchanges.length;

  await assert.rejects(api.call('createPriceSnapshot', {
    path: { id: mockId('b', 1) },
    headers: { 'Idempotency-Key': 'teste-ficticio' },
    body: examples.SnapshotInput.value,
  }), { status: 403, code: 'FORBIDDEN' });

  const requests = exchanges.slice(afterLogin);
  assert.deepEqual(requests.map(({ method, status, authenticated }) => ({
    method, status, authenticated,
  })), [{ method: 'POST', status: 403, authenticated: true }]);
});

test('B1: a queda simulada segue o contrato e a leitura sobrevive a um novo login', async (t) => {
  const { api, baseUrl, exchanges, mock } = await startMockHttp(t);
  await api.login(mockCredentials);

  // A queda de preço é o evento simulado que vem na fixture do contrato.
  const unread = await api.call('listNotifications', { query: { read: false } });
  assert.deepEqual(unread, examples.NotificationList.value);
  const [notification] = unread.data;
  assert.ok(notification.priceCents < notification.targetPriceCents);

  const path = { id: notification.id };
  const { data: marked } = await api.call('markNotificationRead', { path });
  assert.ok(marked.readAt);
  assert.deepEqual(marked, { ...notification, readAt: marked.readAt });
  assert.deepEqual(exchanges.at(-1), {
    method: 'PATCH',
    path: `/api/v1/notifications/${path.id}/read`,
    status: 200,
    body: undefined,
    authenticated: true,
  });

  mock.advanceTime(60_000);
  assert.deepEqual((await api.call('markNotificationRead', { path })).data, marked);
  await api.logout();

  const reopened = createApiAdapter(createSessionClient({ baseUrl }));
  await reopened.login(mockCredentials);
  const read = await reopened.call('listNotifications', { query: { read: true } });
  assert.deepEqual(read.data, [marked]);
  assert.equal(read.meta.total, 1);
  assert.equal(exchanges.at(-1).path, '/api/v1/notifications?read=true');
  assert.equal((await reopened.call('listNotifications', { query: { read: false } })).meta.total, 0);
  assert.equal(exchanges.at(-1).path, '/api/v1/notifications?read=false');
});

test('FE-022: produto, histórico, alerta e notificação preservam a mesma captura por HTTP', async (t) => {
  const { api, exchanges, mock } = await startMockHttp(t);
  const started = performance.now();
  await api.login(mockCredentials);
  const { data: events } = await api.call('listNotifications', { query: { page: 1, pageSize: 20 } });
  assert.equal(events.length, 1);
  const event = events[0]; // Evento pré-carregado do contrato; não simula o avaliador do backend.
  const { data: product } = await api.call('getProduct', { path: { id: event.productId } });
  const { data: alert } = await api.call('getAlert', { path: { id: event.alertId } });
  const { data: offers } = await api.call('listProductOffers', { path: { id: product.id } });
  const offer = offers.find(item => item.id === event.offerId);
  assert.ok(offer);
  assert.equal(offer.productId, product.id);
  assert.equal(alert.productId, product.id);
  assert.equal(alert.targetPriceCents, event.targetPriceCents);
  const { data: history } = await api.call('listPriceHistory', {
    path: { id: product.id }, query: { offerId: offer.id, days: 90, page: 1, pageSize: 50 },
  });
  const capture = history.find(item => item.observation.observedAt === event.observedAt);
  assert.ok(capture);
  assert.equal(capture.offerId, event.offerId);
  assert.equal(capture.observation.priceCents, event.priceCents);
  assert.equal(capture.observation.currency, event.currency);
  assert.equal(capture.seller.id, offer.seller.id);
  assert.equal(capture.source.id, offer.source.id);
  assert.ok(event.priceCents <= alert.targetPriceCents);

  mock.failNext({ kind: 'http', status: 404 });
  await assert.rejects(api.call('markNotificationRead', { path: { id: event.id } }), { status: 404 });
  assert.equal((await api.call('listNotifications', { query: { read: false } })).data[0].id, event.id);
  const { data: read } = await api.call('markNotificationRead', { path: { id: event.id } });
  assert.ok(read.readAt);
  assert.equal(read.productId, product.id);
  assert.equal((await api.call('listNotifications', { query: { read: false } })).meta.total, 0);
  assert.equal(exchanges.length, 10, 'O fluxo controlado não deve fazer consultas extras.');
  t.diagnostic(`FE-022: ${exchanges.length} requisições, ${events.length} notificação, ${history.length} capturas, ${Math.round(performance.now() - started)} ms no HTTP local.`);
});
