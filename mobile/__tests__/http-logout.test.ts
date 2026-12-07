/** @jest-environment node */
/// <reference types="jest" />

import { createSessionClient } from '../api/session-client';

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

test('limpa a sessão e envia o refresh token no logout', async () => {
  const transport = jest.fn(async () => new Response(null, { status: 204 }));
  const client = createSessionClient({ baseUrl, transport });
  client.setSession(tokens);

  await expect(client.logout()).resolves.toBeUndefined();
  expect(client.getSession()).toBeUndefined();

  expect(transport).toHaveBeenCalledWith(
    'https://api.example.com/api/v1/auth/logout',
    expect.objectContaining({
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: tokens.refreshToken }),
    }),
  );

  await client.logout();
  expect(transport).toHaveBeenCalledTimes(1);
});

test('mantém a sessão encerrada mesmo quando a rede falha', async () => {
  const client = createSessionClient({
    baseUrl,
    transport: async () => {
      throw new TypeError('Sem conexão.');
    },
  });
  client.setSession(tokens);

  await expect(client.logout()).rejects.toThrow('Sem conexão.');
  expect(client.getSession()).toBeUndefined();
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