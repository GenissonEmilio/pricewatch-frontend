import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, test } from 'node:test';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { load } from 'js-yaml';
import { createApiAdapter } from '../api/adapter.ts';
import { createSessionClient } from '../api/session-client.ts';
import { createFixtures, MOCK_NOW, mockCredentials, mockId } from '../mocks/fixtures.ts';
import { createMockApi } from '../mocks/transport.ts';

process.env.NODE_ENV = 'test';
const contract = load(readFileSync(new URL('../../docs/contracts/openapi.yaml', import.meta.url), 'utf8'));
const resolve = (value) => value?.$ref ? value.$ref.slice(2).split('/').reduce((item, key) => item[key], contract) : value;
const ajv = new Ajv2020({ strict: false, allErrors: true });
addFormats(ajv);
ajv.addFormat('password', true);
const validators = new Map();
const covered = new Set();

function check(schema, value) {
  const key = JSON.stringify(schema);
  if (!validators.has(key)) validators.set(key, ajv.compile({ ...schema, components: contract.components }));
  const validate = validators.get(key);
  assert.ok(validate(value), ajv.errorsText(validate.errors));
}
function checkType(name, value) { check({ $ref: `#/components/schemas/${name}` }, value); }

function setup(scenario = 'default') {
  const mock = createMockApi({ scenario });
  const exchanges = [];
  const client = createSessionClient({
    baseUrl: 'https://mock.example.invalid/api/v1',
    transport: async (url, options) => {
      const response = await mock.transport(url, options);
      assert.equal(response.headers.get('X-PriceWatch-Simulation'), 'true');
      const body = response.status === 204 ? undefined : await response.clone().json();
      if (response.status === 204) assert.equal(await response.clone().text(), '');
      const parsed = new URL(url);
      const path = parsed.pathname.slice('/api/v1'.length);
      const [template, definition] = Object.entries(contract.paths).find(([template]) =>
        new RegExp(`^${template.replace('{id}', '[^/]+')}$`).test(path));
      const operation = definition[options.method.toLowerCase()];
      assert.ok(operation, `${options.method} ${path} não contratado`);
      covered.add(operation.operationId);
      const parameters = [...(definition.parameters ?? []), ...(operation.parameters ?? [])].map(resolve);
      const headers = new Headers(options.headers);
      // Em respostas 400 a requisição pode ser propositalmente inválida.
      if (response.status !== 400) {
        for (const parameter of parameters) {
          let value = parameter.in === 'path' ? path.split('/')[template.split('/').indexOf('{id}')]
            : parameter.in === 'header' ? headers.get(parameter.name) : parsed.searchParams.get(parameter.name);
          if (value === null && !parameter.required) continue;
          const schema = resolve(parameter.schema);
          if (schema.type === 'integer') value = Number(value);
          if (schema.type === 'boolean') value = value === 'true';
          check(parameter.schema, value);
        }
        for (const [name] of parsed.searchParams) assert.ok(parameters.some((item) => item.in === 'query' && item.name === name));
        const requestBody = resolve(operation.requestBody);
        if (requestBody) {
          assert.equal(headers.get('Content-Type'), 'application/json');
          check(requestBody.content['application/json'].schema, JSON.parse(options.body));
        } else assert.equal(options.body, undefined);
      }
      if (operation.security?.length && response.status !== 401) assert.match(headers.get('Authorization'), /^Bearer \S+$/);
      if (!operation.security?.length) assert.equal(headers.get('Authorization'), null);
      const expected = resolve(operation.responses[response.status]);
      assert.ok(expected, `${operation.operationId}: status ${response.status} fora do contrato`);
      if (expected.content) check(expected.content['application/json'].schema, body);
      else assert.equal(body, undefined);
      if (response.status === 429) assert.match(response.headers.get('Retry-After'), /^[1-9]\d*$/);
      exchanges.push({ url, options, status: response.status, body });
      return response;
    },
  });
  return { mock, client, api: createApiAdapter(client), exchanges };
}

test('fixtures e exemplos preservam schemas, variantes, elegibilidade, frete e relógio fixo', () => {
  for (const scenario of ['default', 'empty', 'unavailable', 'expired']) {
    const fixtures = createFixtures(scenario);
    checkType('User', fixtures.user);
    checkType('Session', fixtures.session);
    for (const [collection, type] of [['products', 'Product'], ['categories', 'Category'], ['offers', 'Offer'], ['snapshots', 'Snapshot'], ['alerts', 'Alert'], ['notifications', 'Notification']]) {
      for (const value of fixtures[collection]) checkType(type, value);
    }
    for (const offer of fixtures.offers) {
      assert.equal(offer.freshness, Date.parse(MOCK_NOW) < Date.parse(offer.validUntil) ? 'fresh' : 'expired');
      assert.equal(offer.eligible, offer.freshness === 'fresh' && offer.latest.availability === 'in_stock' && offer.latest.currency === 'BRL' && offer.latest.priceCents > 0);
      if (offer.latest.shipping.status === 'quoted') assert.equal(offer.latest.shipping.totalCents, offer.latest.priceCents + offer.latest.shipping.amountCents);
    }
    for (const product of fixtures.products) {
      const eligible = fixtures.offers.filter((offer) => offer.productId === product.id && offer.eligible);
      assert.equal(product.lowestEligiblePrice?.priceCents ?? null, eligible.length ? Math.min(...eligible.map((offer) => offer.latest.priceCents)) : null);
    }
  }
  const first = createFixtures();
  first.products[0].variantAttributes.color = 'modificado';
  assert.equal(createFixtures().products[0].variantAttributes.color, 'azul');
  assert.equal(new Set(first.products.map((item) => item.id)).size, first.products.length);
  for (const [name, example] of Object.entries(contract.components.examples)) {
    const type = { User: 'UserEnvelope', Session: 'SessionEnvelope', Alert: 'AlertEnvelope', PausedAlert: 'AlertEnvelope', ReadNotification: 'ReadNotificationEnvelope', Product: 'ProductEnvelope', ProductWithoutPrice: 'ProductEnvelope', Snapshot: 'SnapshotEnvelope', EmptyList: 'ProductList' }[name] ?? name;
    checkType(type, example.value);
  }
});

test('adapter serializa filtros, paginação, IDs, envelopes, ofertas e histórico', async () => {
  const { api, exchanges } = setup();
  assert.deepEqual(await api.call('getHealth'), { data: { status: 'ok' } });
  assert.deepEqual(await api.call('getReadiness'), { data: { status: 'ready' } });
  assert.equal((await api.call('listCategories')).meta.total, 1);
  const first = await api.call('listProducts', { query: { q: 'TELÉFONE', page: 1, pageSize: 2 } });
  assert.equal(first.meta.total, 4);
  const second = await api.call('listProducts', { query: { page: 2, pageSize: 2 } });
  assert.equal(new Set([...first.data, ...second.data].map((item) => item.id)).size, 4);
  assert.deepEqual((await api.call('listProducts', { query: { page: 3, pageSize: 2 } })).data, []);
  const filtered = await api.call('listProducts', { query: { minPriceCents: 189900, maxPriceCents: 189900, categoryId: first.data[0].categoryId } });
  assert.equal(filtered.meta.total, 1);
  assert.equal((await api.call('listProducts', { query: { q: 'nenhum resultado' } })).meta.total, 0);
  const product = await api.call('getProduct', { path: { id: first.data[0].id } });
  const offers = await api.call('listProductOffers', { path: { id: product.data.id } });
  assert.equal(offers.data[0].eligible, true);
  assert.ok(offers.data.some((offer) => offer.freshness === 'expired' && !offer.eligible));
  assert.ok(offers.data.some((offer) => offer.latest.currency === 'USD' && !offer.eligible));
  const history = await api.call('listPriceHistory', { path: { id: product.data.id }, query: { days: 60, offerId: offers.data[0].id } });
  assert.equal(history.meta.total, 1);
  assert.equal(history.data[0].offerId, offers.data[0].id);
  assert.ok(exchanges.some((exchange) => exchange.url.includes('q=TEL%C3%89FONE&page=1&pageSize=2')));
  await assert.rejects(api.call('listProducts', { query: { minPriceCents: 200, maxPriceCents: 100 } }), { status: 400, code: 'VALIDATION_ERROR' });
  await assert.rejects(api.call('listProducts', { query: { page: 0 } }), { status: 400 });
  await assert.rejects(api.call('listProducts', { query: { pageSize: 51 } }), { status: 400 });
  await assert.rejects(api.call('getProduct', { path: { id: 'invalido' } }), { status: 400 });
  await assert.rejects(api.call('getProduct', { path: { id: mockId('a', 999) } }), { status: 404 });
  await assert.rejects(api.call('listPriceHistory', { path: { id: product.data.id }, query: { days: 10 } }), { status: 400 });
  await assert.rejects(api.call('listPriceHistory', { path: { id: product.data.id }, query: { offerId: mockId('b', 3) } }), { status: 404 });
});

test('cenários de vazio, indisponibilidade, preço vencido e reset são determinísticos', async () => {
  const { mock, api, client } = setup('empty');
  assert.deepEqual(await api.call('listProducts'), { data: [], meta: { page: 1, pageSize: 20, total: 0 } });
  await api.login(mockCredentials);
  assert.equal((await api.call('listAlerts')).meta.total, 0);
  assert.equal((await api.call('listNotifications')).meta.total, 0);
  for (const scenario of ['unavailable', 'expired']) {
    mock.reset(scenario);
    client.setSession();
    const list = await api.call('listProducts');
    assert.ok(list.data.every((product) => product.lowestEligiblePrice === null));
    assert.equal((await api.call('listProducts', { query: { minPriceCents: 1 } })).meta.total, 0);
    const offers = await api.call('listProductOffers', { path: { id: list.data[0].id } });
    assert.ok(offers.data.every((offer) => !offer.eligible));
  }
  mock.reset();
  const first = await api.call('listProducts');
  mock.advanceTime(6 * 3600000);
  assert.ok((await api.call('listProducts')).data.every((product) => !product.lowestEligiblePrice));
  mock.reset();
  assert.deepEqual(await api.call('listProducts'), first);
});

test('cadastro, duplicidade normalizada, erros por campo e credenciais inválidas', async () => {
  const { api, client, mock } = setup();
  const body = { name: 'Conta Exemplo', email: 'NOVA@EXAMPLE.COM', password: 'senha-ficticia-123' };
  const registered = await api.call('register', { body });
  assert.equal(registered.data.email, 'nova@example.com');
  assert.equal(registered.data.role, 'consumer');
  assert.equal(client.getSession(), undefined);
  await assert.rejects(api.call('register', { body: { ...body, email: 'nova@example.com' } }), { status: 409, code: 'EMAIL_ALREADY_REGISTERED' });
  await assert.rejects(api.call('register', { body: { ...body, password: 'curta' } }), (error) => {
    assert.equal(error.code, 'VALIDATION_ERROR');
    assert.equal(error.fields[0].field, 'password');
    return true;
  });
  await assert.rejects(api.call('register', { body: { ...body, role: 'admin' } }), { status: 400 });
  await assert.rejects(api.login({ ...mockCredentials, password: 'incorreta' }), { status: 401, code: 'INVALID_CREDENTIALS' });
  assert.equal(client.getSession(), undefined);
  await api.login({ email: body.email, password: body.password });
  assert.equal((await api.call('getCurrentUser')).data.id, registered.data.id);
  assert.equal((await api.call('listAlerts')).meta.total, 0);
  assert.equal((await api.call('listNotifications')).meta.total, 0);
  await assert.rejects(api.call('getAlert', { path: { id: mockId('e', 1) } }), { status: 404 });
  await assert.rejects(api.call('updateAlert', { path: { id: mockId('e', 1) }, body: { status: 'active' } }), { status: 404 });
  await assert.rejects(api.call('deleteAlert', { path: { id: mockId('e', 1) } }), { status: 404 });
  await assert.rejects(api.call('markNotificationRead', { path: { id: mockId('f', 1) } }), { status: 404 });
  mock.failNext({ kind: 'http', status: 429 });
  await assert.rejects(api.login(mockCredentials), { status: 429, code: 'RATE_LIMITED', retryAfterSeconds: 60 });
});

test('renovação automática compartilhada, rotação e revogação por replay', async () => {
  const { api, client, mock, exchanges } = setup();
  await api.login(mockCredentials);
  const old = client.getSession();
  mock.advanceTime(900001);
  const accounts = await Promise.all([api.call('getCurrentUser'), api.call('getCurrentUser')]);
  assert.equal(accounts[0].data.id, accounts[1].data.id);
  assert.equal(exchanges.filter((item) => item.url.endsWith('/auth/refresh')).length, 1);
  const current = client.getSession();
  assert.notEqual(current.refreshToken, old.refreshToken);
  await assert.rejects(api.call('refreshSession', { body: { refreshToken: old.refreshToken } }), { status: 401, code: 'INVALID_REFRESH_TOKEN' });
  await assert.rejects(api.call('refreshSession', { body: { refreshToken: current.refreshToken } }), { status: 401, code: 'INVALID_REFRESH_TOKEN' });
  mock.advanceTime(900001);
  await assert.rejects(api.call('getCurrentUser'), { status: 401, code: 'INVALID_REFRESH_TOKEN' });
  assert.equal(client.getSession(), undefined);
  await api.login(mockCredentials);
  const active = client.getSession();
  await api.logout();
  assert.equal(client.getSession(), undefined);
  assert.equal(await api.call('logout', { body: { refreshToken: active.refreshToken } }), undefined);
  await assert.rejects(api.call('refreshSession', { body: { refreshToken: active.refreshToken } }), { status: 401 });
  await assert.rejects(api.call('getCurrentUser'), { name: 'SessionRequiredError' });
});

test('alertas mantêm criação, edição idempotente, pausa, reativação e exclusão coerentes', async () => {
  const { api, mock } = setup();
  await api.login(mockCredentials);
  const body = { productId: mockId('a', 2), targetPriceCents: 199900 };
  const created = await api.call('createAlert', { body });
  assert.equal(created.data.status, 'active');
  assert.equal(created.data.productId, body.productId);
  await assert.rejects(api.call('createAlert', { body }), { status: 409, code: 'ALERT_ALREADY_EXISTS' });
  await assert.rejects(api.call('createAlert', { body: { ...body, targetPriceCents: 1.5 } }), { status: 400 });
  await assert.rejects(api.call('createAlert', { body: { ...body, targetPriceCents: 0 } }), { status: 400 });
  await assert.rejects(api.call('createAlert', { body: { ...body, targetPriceCents: 2147483648 } }), { status: 400 });
  await assert.rejects(api.call('createAlert', { body: { ...body, productId: mockId('a', 999) } }), { status: 404 });
  const path = { id: created.data.id };
  mock.advanceTime(1000);
  const paused = await api.call('updateAlert', { path, body: { status: 'paused', targetPriceCents: 190000 } });
  mock.advanceTime(1000);
  assert.deepEqual(await api.call('updateAlert', { path, body: { status: 'paused', targetPriceCents: 190000 } }), paused);
  assert.deepEqual(await api.call('getAlert', { path }), paused);
  await assert.rejects(api.call('createAlert', { body }), { status: 409 });
  await assert.rejects(api.call('updateAlert', { path, body: {} }), { status: 400 });
  await assert.rejects(api.call('updateAlert', { path, body: { productId: mockId('a', 3) } }), { status: 400 });
  assert.equal((await api.call('listAlerts', { query: { status: 'paused' } })).meta.total, 2);
  const active = await api.call('updateAlert', { path, body: { status: 'active' } });
  assert.equal(active.data.lastTriggeredAt, created.data.lastTriggeredAt);
  assert.equal(await api.call('deleteAlert', { path }), undefined);
  await assert.rejects(api.call('getAlert', { path }), { status: 404 });
  assert.equal((await api.call('createAlert', { body })).data.status, 'active');
  assert.equal((await api.call('listNotifications')).meta.total, 1, 'Mutações do alerta não simulam coleta nem disparam notificações.');
});

test('leitura é idempotente, filtro booleano e exclusão do alerta preservam a notificação', async () => {
  const { api, mock, exchanges } = setup();
  await api.login(mockCredentials);
  const unread = await api.call('listNotifications', { query: { read: false } });
  const path = { id: unread.data[0].id };
  const read = await api.call('markNotificationRead', { path });
  mock.advanceTime(1000);
  assert.deepEqual(await api.call('markNotificationRead', { path }), read);
  assert.equal((await api.call('listNotifications', { query: { read: false } })).meta.total, 0);
  assert.equal((await api.call('listNotifications', { query: { read: true } })).meta.total, 1);
  await api.call('deleteAlert', { path: { id: unread.data[0].alertId } });
  assert.equal((await api.call('listNotifications')).meta.total, 1);
  assert.ok(exchanges.some((item) => item.url.endsWith('?read=false')));
  assert.ok(exchanges.filter((item) => item.options.method === 'PATCH').every((item) => item.options.body === undefined));
});

test('falhas são explícitas, recuperáveis, e não causam mutações nem fallback', async () => {
  const { api, mock } = setup();
  mock.failNext();
  await assert.rejects(api.call('listProducts'), { name: 'TypeError' });
  assert.equal((await api.call('listProducts')).meta.total, 4);
  mock.failNext({ kind: 'http', status: 503 });
  await assert.rejects(api.call('getReadiness'), { status: 503, code: 'SERVICE_UNAVAILABLE' });
  await api.login(mockCredentials);
  mock.failNext();
  await assert.rejects(api.call('createAlert', { body: { productId: mockId('a', 2), targetPriceCents: 199900 } }));
  assert.equal((await api.call('listAlerts')).meta.total, 1);
  await assert.rejects(api.call('createPriceSnapshot', {
    path: { id: mockId('b', 1) }, headers: { 'Idempotency-Key': 'teste-ficticio' },
    body: contract.components.examples.SnapshotInput.value,
  }), { status: 403, code: 'FORBIDDEN' });
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(api.call('listProducts', { signal: controller.signal }), { kind: 'cancelled' });
  const live = createApiAdapter(createSessionClient({ baseUrl: 'https://real.example.invalid/api/v1', transport: async () => { throw new TypeError('Offline'); } }));
  await assert.rejects(live.call('listProducts'), { message: 'Offline' });
});

test('fábrica de mock recusa uso fora de desenvolvimento/testes', () => {
  process.env.NODE_ENV = 'production';
  try { assert.throws(() => createMockApi(), /somente em desenvolvimento/); }
  finally { process.env.NODE_ENV = 'test'; }
});

test('adapter administrativo serializa Idempotency-Key e aceita criação 201 e replay 200', async () => {
  const received = [];
  const expected = contract.components.examples.Snapshot.value;
  const client = createSessionClient({
    baseUrl: 'https://api.example.invalid/api/v1',
    transport: async (url, options) => {
      received.push({ url, options });
      return new Response(JSON.stringify(expected), { status: received.length === 1 ? 201 : 200 });
    },
  });
  client.setSession(createFixtures().session);
  const api = createApiAdapter(client);
  const input = {
    path: { id: mockId('b', 1) }, headers: { 'Idempotency-Key': 'captura-ficticia-1' },
    body: contract.components.examples.SnapshotInput.value,
  };
  assert.deepEqual(await api.call('createPriceSnapshot', input), expected);
  assert.deepEqual(await api.call('createPriceSnapshot', input), expected);
  checkType('SnapshotEnvelope', expected);
  for (const { url, options } of received) {
    assert.equal(url, `https://api.example.invalid/api/v1/admin/offers/${input.path.id}/price-snapshots`);
    assert.equal(options.method, 'POST');
    assert.equal(new Headers(options.headers).get('Idempotency-Key'), input.headers['Idempotency-Key']);
    assert.match(new Headers(options.headers).get('Authorization'), /^Bearer /);
    assert.deepEqual(JSON.parse(options.body), input.body);
    checkType('SnapshotInput', JSON.parse(options.body));
  }
});

test('cadastro e remoção de dispositivos respeitam a sessão no contrato simulado', async () => {
  const { api } = setup();
  const body = { expoPushToken: 'ExpoPushToken[fixture-dispositivo]', platform: 'android' };
  await assert.rejects(api.call('registerPushDevice', { body }), { name: 'SessionRequiredError' });
  await api.login(mockCredentials);
  const registered = await api.call('registerPushDevice', { body });
  assert.deepEqual(await api.call('registerPushDevice', { body }), registered);
  await api.call('removePushDevice', { path: { id: registered.data.id } });
  await api.call('removePushDevice', { path: { id: registered.data.id } });
});

after(() => {
  const expected = Object.values(contract.paths).flatMap((path) => Object.values(path).map((item) => item.operationId).filter(Boolean));
  assert.deepEqual([...covered].sort(), expected.sort(), 'Toda operação deve passar pelo check HTTP (admin: 403).');
});

test('o mesmo anúncio não é associado a variantes diferentes', () => {
  const productsByListing = new Map();

  for (const offer of createFixtures().offers) {
    const key = `${offer.source.code}:${offer.latest.sourceUrl}`;
    if (productsByListing.has(key)) {
      assert.equal(offer.productId, productsByListing.get(key));
    }
    productsByListing.set(key, offer.productId);
  }
});

test('a falha simulada fica com a chamada iniciada após failNext', async () => {
  const mock = createMockApi({ latencyMs: 10 });
  const baseUrl = 'https://mock.example.invalid/api/v1';

  const catalog = mock.transport(`${baseUrl}/products`, { method: 'GET' });
  mock.failNext();
  const health = mock.transport(`${baseUrl}/health`, { method: 'GET' });

  const [catalogResponse] = await Promise.all([
    catalog,
    assert.rejects(health, /Falha de rede simulada/),
  ]);

  assert.equal(catalogResponse.status, 200);
});
