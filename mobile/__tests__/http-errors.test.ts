/** @jest-environment node */
/// <reference types="jest" />

import { createHttpClient } from '../api/client';

test('preserva o status HTTP e o código de erro do contrato', async () => {
  const transport = async () =>
    new Response(
      JSON.stringify({
        error: { code: 'UNAUTHORIZED', message: 'Sessão inválida.' },
      }),
      { status: 401 },
    );
  const client = createHttpClient({
    baseUrl: 'https://api.example.com/api/v1',
    transport,
  });

  await expect(client.getJson('/users/me')).rejects.toMatchObject({
    name: 'HttpError',
    status: 401,
    code: 'UNAUTHORIZED',
  });
});

test('preserva o status quando a resposta de erro não tem JSON', async () => {
  const transport = async () => new Response('Gateway indisponível', { status: 502 });
  const client = createHttpClient({
    baseUrl: 'https://api.example.com/api/v1',
    transport,
  });

  await expect(client.getHealth()).rejects.toMatchObject({
    name: 'HttpError',
    status: 502,
    code: undefined,
  });
});