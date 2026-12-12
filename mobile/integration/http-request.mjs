import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { createHttpClient } from '../api/client.ts';

test('envia query no GET e corpo JSON no POST e aceita HTTP 204', async () => {
  const received = [];
  const products = { data: [], meta: { page: 1, pageSize: 20, total: 0 } };
  const refreshToken = 'refresh_token_ficticio_somente_para_teste';

  const server = createServer(async (request, response) => {
    let body = '';

    for await (const chunk of request) {
      body += chunk.toString();
    }

    received.push({
      method: request.method,
      path: request.url,
      contentType: request.headers['content-type'],
      body,
    });

    if (request.method === 'POST') {
      response.writeHead(204);
      response.end();
      return;
    }

    response.writeHead(200, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify(products));
  });

  server.listen(0, '127.0.0.1');

  try {
    await once(server, 'listening');
    const { port } = server.address();
    const client = createHttpClient({
      baseUrl: `http://127.0.0.1:${port}/api/v1`,
    });

    const result = await client.getJson('/products', {
      q: 'café moído',
      page: 1,
      pageSize: 20,
    });
    assert.deepEqual(result, products);

    const logoutResponse = await client.request('/auth/logout', {
      method: 'POST',
      body: { refreshToken },
      expectedStatus: 204,
    });
    assert.equal(logoutResponse, undefined);

    assert.deepEqual(received, [
      {
        method: 'GET',
        path: '/api/v1/products?q=caf%C3%A9+mo%C3%ADdo&page=1&pageSize=20',
        contentType: undefined,
        body: '',
      },
      {
        method: 'POST',
        path: '/api/v1/auth/logout',
        contentType: 'application/json',
        body: JSON.stringify({ refreshToken }),
      },
    ]);
  } finally {
    if (server.listening) {
      const closed = once(server, 'close');
      server.close();
      server.closeAllConnections();
      await closed;
    }
  }
});