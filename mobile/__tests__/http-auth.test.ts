/** @jest-environment node */
/// <reference types="jest" />

import { createHttpClient } from '../api/client';

test('envia o token em uma requisição protegida', async () => {
  const transport = jest.fn(async () => new Response(JSON.stringify({ data: {} })));
  const client = createHttpClient({
    baseUrl: 'https://api.example.com/api/v1',
    getAccessToken: () => 'token-ficticio',
    transport,
  });

  await client.request('/users/me', { authenticated: true });

  expect(transport).toHaveBeenCalledWith(
    'https://api.example.com/api/v1/users/me',
    expect.objectContaining({
      headers: { Accept: 'application/json', Authorization: 'Bearer token-ficticio' },
    }),
  );
});

test('faz chamadas públicas sem consultar o token', async () => {
  const transport = jest.fn(async () =>
    new Response(JSON.stringify({ data: { status: 'ok' } })),
  );
  const getAccessToken = jest.fn(() => 'token-ficticio');
  const client = createHttpClient({
    baseUrl: 'https://api.example.com/api/v1',
    getAccessToken,
    transport,
  });

  await client.getHealth();

  expect(getAccessToken).not.toHaveBeenCalled();
  expect(transport).toHaveBeenCalledWith(
    'https://api.example.com/api/v1/health',
    expect.objectContaining({ headers: { Accept: 'application/json' } }),
  );
});

test('pede login se a chamada for protegida e a sessão estiver ausente', async () => {
  const transport = jest.fn(async () => new Response());
  const client = createHttpClient({
    baseUrl: 'https://api.example.com/api/v1',
    transport,
  });

  await expect(client.request('/users/me', { authenticated: true })).rejects.toMatchObject({
    name: 'SessionRequiredError',
  });

  expect(transport).not.toHaveBeenCalled();
});