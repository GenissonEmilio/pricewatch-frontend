/** @jest-environment node */
/// <reference types="jest" />

import { createSessionClient } from '../api/session-client';

const baseUrl = 'https://api.example.com/api/v1';

const oldTokens = {
  accessToken: 'access-token-antigo-ficticio',
  refreshToken: 'refresh_token_antigo_ficticio_de_teste',
};

const newTokens = {
  accessToken: 'access-token-novo-ficticio',
  refreshToken: 'refresh_token_novo_ficticio_de_teste',
};

const user = {
  id: 'a0000000-0000-4000-8000-000000000001',
  name: 'Conta de teste',
  email: 'teste@example.com',
  role: 'consumer',
};

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status });
}

test('duas chamadas com 401 compartilham a mesma renovação', async () => {
  const refreshBodies: unknown[] = [];
  const receivedTokens: (string | null)[] = [];

  const client = createSessionClient({
    baseUrl,
    transport: async (url, options) => {
      if (url.endsWith('/auth/refresh')) {
        refreshBodies.push(JSON.parse(String(options.body)));
        return json(200, {
          data: {
            ...newTokens,
            user,
            tokenType: 'Bearer',
            expiresIn: 900,
            refreshExpiresAt: '2027-01-04T12:00:00Z',
          },
        });
      }

      const token = new Headers(options.headers).get('Authorization');
      receivedTokens.push(token);

      return token === `Bearer ${newTokens.accessToken}`
        ? json(200, { data: user })
        : json(401, { error: { code: 'UNAUTHORIZED', message: 'Sessão inválida.' } });
    },
  });
  client.setSession(oldTokens);

  const first = client.request('/users/me', { authenticated: true });
  const second = client.request('/users/me', { authenticated: true });

  await expect(Promise.all([first, second])).resolves.toEqual([
    { data: user },
    { data: user },
  ]);

  expect(refreshBodies).toEqual([{ refreshToken: oldTokens.refreshToken }]);
  expect(receivedTokens).toEqual([
    `Bearer ${oldTokens.accessToken}`,
    `Bearer ${oldTokens.accessToken}`,
    `Bearer ${newTokens.accessToken}`,
    `Bearer ${newTokens.accessToken}`,
  ]);
  expect(client.getSession()).toEqual(newTokens);
});

test('403 volta para o chamador e mantém a sessão', async () => {
  const transport = jest.fn(async () =>
    json(403, { error: { code: 'FORBIDDEN', message: 'Acesso negado.' } }),
  );
  const client = createSessionClient({ baseUrl, transport });
  client.setSession(oldTokens);

  await expect(
    client.request('/admin/offers/a0000000-0000-4000-8000-000000000001/price-snapshots', {
      method: 'POST',
      authenticated: true,
    }),
  ).rejects.toMatchObject({ status: 403, code: 'FORBIDDEN' });

  expect(transport).toHaveBeenCalledTimes(1);
  expect(client.getSession()).toEqual(oldTokens);
});

test('limpa a sessão quando o refresh token é rejeitado', async () => {
  const transport = jest.fn(async (url: string) =>
    url.endsWith('/auth/refresh')
      ? json(401, { error: { code: 'INVALID_REFRESH_TOKEN', message: 'Token inválido.' } })
      : json(401, { error: { code: 'UNAUTHORIZED', message: 'Sessão inválida.' } }),
  );
  const client = createSessionClient({ baseUrl, transport });
  client.setSession(oldTokens);

  await expect(client.request('/users/me', { authenticated: true })).rejects.toMatchObject({
    status: 401,
    code: 'INVALID_REFRESH_TOKEN',
  });

  expect(client.getSession()).toBeUndefined();
  expect(transport).toHaveBeenCalledTimes(2);
});