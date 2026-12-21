/** @jest-environment node */
/// <reference types="jest" />

import { createSessionClient, SessionCleanupError } from '../api/session-client';

const baseUrl = 'https://api.example.com/api/v1';
const tokens = {
  accessToken: 'access-token-ficticio',
  refreshToken: 'refresh_token_ficticio_de_teste_logout',
};

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((finish) => { resolve = finish; });
  return { promise, resolve };
}

test('aguarda HTTP 204 antes de limpar memória e armazenamento', async () => {
  const response = deferred<Response>();
  const transport = jest.fn(() => response.promise);
  const save = jest.fn(async () => {});
  const client = createSessionClient({
    baseUrl,
    transport,
    sessionStorage: { load: async () => undefined, save },
  });
  await client.setSession(tokens);

  const leaving = client.logout();
  expect(client.logout()).toBe(leaving);
  await Promise.resolve();

  expect(transport).toHaveBeenCalledTimes(1);
  expect(transport).toHaveBeenCalledWith(
    'https://api.example.com/api/v1/auth/logout',
    expect.objectContaining({
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: tokens.refreshToken }),
    }),
  );
  expect(client.getSession()).toEqual(tokens);
  expect(save.mock.calls).toEqual([[tokens]]);
  await expect(client.request('/users/me', { authenticated: true }))
    .rejects.toMatchObject({ name: 'SessionRequiredError' });

  response.resolve(new Response(null, { status: 204 }));
  await leaving;
  expect(client.getSession()).toBeUndefined();
  expect(save.mock.calls).toEqual([[tokens], [undefined]]);

  await client.logout();
  expect(transport).toHaveBeenCalledTimes(1);
});

test('limpa a sessão local e propaga o erro quando a rede falha', async () => {
  const save = jest.fn(async () => {});
  const client = createSessionClient({
    baseUrl,
    sessionStorage: { load: async () => undefined, save },
    transport: async () => {
      expect(save.mock.calls).toEqual([[tokens]]);
      throw new TypeError('Sem conexão.');
    },
  });
  await client.setSession(tokens);

  await expect(client.logout()).rejects.toThrow('Sem conexão.');
  expect(client.getSession()).toBeUndefined();
  expect(save).toHaveBeenLastCalledWith(undefined);
});

test('permite repetir a limpeza local sem reenviar o logout', async () => {
  const save = jest.fn(async () => {});
  const transport = jest.fn(async () => new Response(null, { status: 204 }));
  const client = createSessionClient({
    baseUrl,
    transport,
    sessionStorage: { load: async () => undefined, save },
  });
  await client.setSession(tokens);

  save.mockRejectedValueOnce(new Error('Falha no armazenamento.'));
  await expect(client.logout()).rejects.toBeInstanceOf(SessionCleanupError);
  expect(client.getSession()).toBeUndefined();
  await expect(client.logout()).resolves.toBeUndefined();
  expect(save).toHaveBeenLastCalledWith(undefined);
  expect(transport).toHaveBeenCalledTimes(1);
});

test('uma renovação atrasada não restaura a sessão depois do logout', async () => {
  const refreshStarted = deferred<void>();
  const refreshResponse = deferred<Response>();

  const transport = jest.fn(async (url: string) => {
    if (url.endsWith('/auth/refresh')) {
      refreshStarted.resolve(undefined);
      return refreshResponse.promise;
    }
    if (url.endsWith('/auth/logout')) return new Response(null, { status: 204 });
    return new Response(null, { status: 401 });
  });

  const client = createSessionClient({ baseUrl, transport });
  client.setSession(tokens);

  const pending = client.request('/users/me', { authenticated: true });
  const rejected = expect(pending).rejects.toMatchObject({ name: 'SessionRequiredError' });

  await refreshStarted.promise;
  await client.logout();

  refreshResponse.resolve(
    new Response(JSON.stringify({
      data: {
        accessToken: 'access-token-novo-ficticio',
        refreshToken: 'refresh_token_novo_ficticio_de_teste_logout',
      },
    })),
  );

  await rejected;
  expect(client.getSession()).toBeUndefined();
  expect(transport).toHaveBeenCalledTimes(3);
});