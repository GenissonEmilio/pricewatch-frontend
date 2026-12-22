import { createServer } from 'node:http';
import { isIPv4 } from 'node:net';

import { createMockApi } from '../mocks/transport.ts';

const host = process.argv[2] ?? '127.0.0.1';
const port = 3100;

if (!isIPv4(host) || !/^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)) {
  throw new Error('Informe o IPv4 privado do notebook na mesma rede do celular.');
}

process.env.NODE_ENV = 'test';
const mock = createMockApi();

const server = createServer(async (request, response) => {
  try {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const body = chunks.length ? Buffer.concat(chunks).toString('utf8') : undefined;
    const url = new URL(request.url, `http://${host}:${port}`);
    const result = await mock.transport(url.href, {
      method: request.method,
      headers: new Headers(request.headers),
      body,
    });

    response.writeHead(result.status, Object.fromEntries(result.headers));
    response.end(result.status === 204 ? undefined : Buffer.from(await result.arrayBuffer()));
    console.log(`${request.method} ${url.pathname} ${result.status}`);
  } catch {
    response.destroy();
  }
});

server.listen(port, host, () => {
  console.log(`Mock B1 em http://${host}:${port}/api/v1`);
});