import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { test } from 'node:test';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { load } from 'js-yaml';
import { createSessionClient } from '../api/session-client.ts';

const rawContract = readFileSync(new URL('../../docs/contracts/openapi.yaml', import.meta.url));
const snapshot = JSON.parse(
  readFileSync(new URL('../../docs/contracts/snapshot.json', import.meta.url), 'utf8'),
);

assert.equal(createHash('sha256').update(rawContract).digest('hex'), snapshot.sha256);

const contract = load(rawContract.toString('utf8'));
const ajv = new Ajv2020({ strict: false, allErrors: true });
addFormats(ajv);
ajv.addFormat('password', true);

function resolveRef(item) {
  if (!item?.$ref) return item;
  return item.$ref.slice(2).split('/').reduce((value, key) => value[key], contract);
}

function checkSchema(schema, value, expected = true) {
  const validate = ajv.compile({ ...schema, components: contract.components });
  assert.equal(validate(value), expected, ajv.errorsText(validate.errors));
}

function checkExchange(exchange) {
  const url = new URL(exchange.url, 'http://127.0.0.1');
  assert.ok(url.pathname.startsWith('/api/v1/'));

  const path = url.pathname.slice('/api/v1'.length);
  const operation = contract.paths[path]?.[exchange.method.toLowerCase()];
  assert.ok(operation, `Operação fora do contrato: ${exchange.method} ${path}`);

  const parameters = (operation.parameters ?? []).map(resolveRef);

  for (const [name, value] of url.searchParams) {
    const parameter = parameters.find((item) => item.in === 'query' && item.name === name);
    assert.ok(parameter, `Query fora do contrato: ${name}`);
    checkSchema(parameter.schema, parameter.schema.type === 'integer' ? Number(value) : value);
  }

  if (operation.security?.some((entry) => 'bearerAuth' in entry)) {
    assert.match(exchange.headers.authorization ?? '', /^Bearer \S+$/);
  } else {
    assert.equal(exchange.headers.authorization, undefined);
  }

  const body = resolveRef(operation.requestBody);
  if (body) {
    assert.equal(exchange.headers['content-type'], 'application/json');
    checkSchema(body.content['application/json'].schema, exchange.body, path !== '/auth/login');
  } else {
    assert.equal(exchange.body, undefined);
  }

  const response = resolveRef(operation.responses[exchange.status]);
  assert.ok(response, `Status fora do contrato: ${exchange.status}`);

  if (response.content) {
    checkSchema(response.content['application/json'].schema, exchange.responseBody);
  } else {
    assert.equal(exchange.responseBody, undefined);
  }
}

test('confere catálogo, renovação e logout pelo contrato OpenAPI', async () => {
  const received = [];
  const refreshed = contract.components.examples.Session.value.data;

  const oldTokens = {
    accessToken: 'access-token-antigo-ficticio',
    refreshToken: 'refresh_token_antigo_ficticio_de_teste',
  };

  const products = { data: [], meta: { page: 1, pageSize: 20, total: 0 } };

  const server = createServer(async (request, response) => {
    let rawBody = '';
    for await (const chunk of request) rawBody += chunk.toString();

    const path = new URL(request.url, 'http://127.0.0.1').pathname;
    const usingNewToken = request.headers.authorization === `Bearer ${refreshed.accessToken}`;

    const replies = {
      '/api/v1/products': [200, products],
      '/api/v1/users/me': usingNewToken
        ? [200, { data: refreshed.user }]
        : [401, { error: { code: 'UNAUTHORIZED', message: 'Sessão inválida.' } }],
      '/api/v1/auth/refresh': [200, { data: refreshed }],
      '/api/v1/auth/logout': [204],
      '/api/v1/auth/login': [
        400,
        { error: { code: 'VALIDATION_ERROR', message: 'Revise os dados enviados.' } },
      ],
    };

    const [status, responseBody] = replies[path] ?? [404];

    received.push({
      url: request.url,
      method: request.method,
      headers: request.headers,
      body: rawBody ? JSON.parse(rawBody) : undefined,
      status,
      responseBody,
    });

    if (responseBody === undefined) {
      response.writeHead(status);
      response.end();
    } else {
      response.writeHead(status, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify(responseBody));
    }
  });

  server.listen(0, '127.0.0.1');

  try {
    await once(server, 'listening');
    const { port } = server.address();

    const client = createSessionClient({ baseUrl: `http://127.0.0.1:${port}/api/v1` });
    client.setSession(oldTokens);

    const list = await client.getJson('/products', { q: 'café', page: 1, pageSize: 20 });
    assert.deepEqual(list, products);
    assert.equal(received[0].url, '/api/v1/products?q=caf%C3%A9&page=1&pageSize=20');

    await assert.rejects(
      client.request('/auth/login', {
        method: 'POST',
        body: { email: 'invalido', password: 'senha-de-teste' },
      }),
      { status: 400, code: 'VALIDATION_ERROR' },
    );

    const accounts = await Promise.all([
      client.request('/users/me', { authenticated: true }),
      client.request('/users/me', { authenticated: true }),
    ]);
    assert.deepEqual(accounts, [{ data: refreshed.user }, { data: refreshed.user }]);

    const accountRequests = received.filter(({ url }) => url === '/api/v1/users/me');
    assert.deepEqual(accountRequests.map(({ status }) => status).sort(), [200, 200, 401, 401]);

    const refreshes = received.filter(({ url }) => url === '/api/v1/auth/refresh');
    assert.equal(refreshes.length, 1);
    assert.deepEqual(refreshes[0].body, { refreshToken: oldTokens.refreshToken });

    await client.logout();
    assert.equal(client.getSession(), undefined);
    assert.deepEqual(received.at(-1).body, { refreshToken: refreshed.refreshToken });
    assert.equal(received.at(-1).status, 204);

    for (const exchange of received) checkExchange(exchange);
  } finally {
    if (server.listening) {
      const closed = once(server, 'close');
      server.close();
      server.closeAllConnections();
      await closed;
    }
  }
});