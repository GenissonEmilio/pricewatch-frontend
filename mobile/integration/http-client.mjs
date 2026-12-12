import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { createHttpClient } from '../api/client.ts';

test('envia GET /api/v1/health a um servidor HTTP local', async () => {
  const received = [];

  const server = createServer((request, response) => {
    received.push({
      method: request.method,
      path: request.url,
      accept: request.headers.accept,
    });

    response.writeHead(200, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify({ data: { status: 'ok' } }));
  });

  server.listen(0, '127.0.0.1');

  try {
    await once(server, 'listening');
    const { port } = server.address();

    const client = createHttpClient({
      baseUrl: `http://127.0.0.1:${port}/api/v1`,
    });

    assert.deepEqual(await client.getHealth(), { data: { status: 'ok' } });
    assert.deepEqual(received, [
      { method: 'GET', path: '/api/v1/health', accept: 'application/json' },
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