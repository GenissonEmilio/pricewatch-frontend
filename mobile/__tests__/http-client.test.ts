/** @jest-environment node */
/// <reference types="jest" />

import { createHttpClient } from '../api/client';

test('consulta a saúde da API e preserva o prefixo /api/v1', async () => {
  const transport = jest.fn(async () =>
    new Response(JSON.stringify({ data: { status: 'ok' } }), { status: 200 }),
  );
  const client = createHttpClient({
    baseUrl: 'https://api.example.com/api/v1/',
    transport,
  });

  await expect(client.getHealth()).resolves.toEqual({ data: { status: 'ok' } });
  expect(transport).toHaveBeenCalledWith('https://api.example.com/api/v1/health', {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal: expect.any(AbortSignal),
  });
});

test('propaga a falha quando a API retorna HTTP 503', async () => {
  const transport = jest.fn(async () => new Response(null, { status: 503 }));
  const client = createHttpClient({
    baseUrl: 'https://api.example.com/api/v1',
    transport,
  });

  await expect(client.getHealth()).rejects.toThrow('HTTP 503');
});

test('rejeita resposta HTTP 200 com JSON fora do contrato', async () => {
  const transport = jest.fn(async () =>
    new Response(JSON.stringify({ status: 'ok' })),
  );
  const client = createHttpClient({
    baseUrl: 'https://api.example.com/api/v1',
    transport,
  });

  await expect(client.getHealth()).rejects.toThrow('incompatível com o contrato');
});

test('codifica a busca do catálogo na query', async () => {
  const data = { data: [], meta: { page: 1, pageSize: 20, total: 0 } };
  const transport = jest.fn(async () => new Response(JSON.stringify(data)));
  const client = createHttpClient({
    baseUrl: 'https://api.example.com/api/v1',
    transport,
  });

  await expect(
    client.getJson('/products', {
      q: 'café moído',
      page: 1,
      pageSize: 20,
      categoryId: undefined,
    }),
  ).resolves.toEqual(data);

  expect(transport).toHaveBeenCalledWith(
    'https://api.example.com/api/v1/products?q=caf%C3%A9+mo%C3%ADdo&page=1&pageSize=20',
    {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: expect.any(AbortSignal),
    },
  );
});

test('encerra uma chamada que ultrapassa o timeout', async () => {
  const client = createHttpClient({
    baseUrl: 'https://api.example.com/api/v1',
    timeoutMs: 10,
    transport: () => new Promise(() => {}),
  });

  await expect(client.getHealth()).rejects.toMatchObject({
    name: 'RequestInterruptedError',
    kind: 'timeout',
  });
});

test('permite que o chamador cancele uma requisição em andamento', async () => {
  const client = createHttpClient({
    baseUrl: 'https://api.example.com/api/v1',
    transport: () => new Promise(() => {}),
  });
  const controller = new AbortController();
  const pending = client.getHealth(controller.signal);

  controller.abort();

  await expect(pending).rejects.toMatchObject({
    name: 'RequestInterruptedError',
    kind: 'cancelled',
  });
});

test('tolera a primeira consulta lenta, mas desiste logo das consultas de saúde', async () => {
  jest.useFakeTimers();
  try {
    const client = createHttpClient({
      baseUrl: 'https://api.example.com/api/v1',
      transport: () => new Promise((resolve) => {
        setTimeout(() => resolve({ ok: true, status: 200, json: async () => ({ data: [] }) } as Response), 15_000);
      }),
    });
    const categories = client.getJson('/categories');
    const health = expect(client.getHealth()).rejects.toMatchObject({ kind: 'timeout' });
    const readiness = expect(client.request('/health/ready')).rejects.toMatchObject({ kind: 'timeout' });

    await jest.advanceTimersByTimeAsync(15_000);

    await health;
    await readiness;
    await expect(categories).resolves.toEqual({ data: [] });
  } finally {
    jest.useRealTimers();
  }
});
