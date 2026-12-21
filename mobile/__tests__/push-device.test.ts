/** @jest-environment node */
/// <reference types="jest" />

import { createSessionClient } from '../api/session-client';
import { productIdFromPush } from '../features/push/product-id';
import { createPushTestSession } from '../features/push/test-session';

const baseUrl = 'https://staging.example.test/api/v1';
const deviceId = 'a0000000-0000-4000-8000-000000000001';
const productId = 'b0000000-0000-4000-8000-000000000001';
const refreshToken = 'refresh_token_ficticio_para_teste_de_push';

function storageInMemory() {
  const stored = new Map<string, string>();
  return {
    async getItemAsync(key: string) { return stored.get(key) ?? null; },
    async setItemAsync(key: string, value: string) { stored.set(key, value); },
    async deleteItemAsync(key: string) { stored.delete(key); },
  };
}

test('cadastra, restaura, desvincula e revoga a sessão do aparelho', async () => {
  const storage = storageInMemory();
  const requests: { path: string; auth: string | null; body?: unknown }[] = [];
  let logoutOnline = false;
  function createClient() {
    const client = createSessionClient({
      baseUrl,
      transport: async (url, options) => {
        const path = url.slice(baseUrl.length);
        requests.push({
          path,
          auth: new Headers(options.headers).get('Authorization'),
          body: options.body && JSON.parse(String(options.body)),
        });
        if (path === '/auth/login') {
          return Response.json({ data: { accessToken: 'access-ficticio', refreshToken } });
        }
        if (path === '/devices') return Response.json({ data: { id: deviceId } });
        if (path === '/auth/logout' && !logoutOnline) throw new Error('offline');
        return new Response(null, { status: 204 });
      },
    });
    return createPushTestSession(baseUrl, client, storage);
  }

  const session = createClient();
  const credentials = { email: 'push@example.test', password: 'senha-ficticia' };
  const registration = { expoPushToken: 'ExpoPushToken[token-ficticio]', platform: 'android' } as const;

  await session.login(credentials);
  await session.register(registration);

  const restored = createClient();
  await restored.restore();
  expect(restored.snapshot()).toEqual({ signedIn: true, deviceId });
  await restored.remove();
  expect(restored.snapshot()).toEqual({ signedIn: true, deviceId: undefined });
  await restored.register(registration);

  await expect(restored.logout()).rejects.toThrow('offline');
  expect(restored.snapshot()).toEqual({ signedIn: true, deviceId });
  logoutOnline = true;
  await restored.logout();
  expect(restored.snapshot()).toEqual({ signedIn: false, deviceId: undefined });

  const afterLogout = createClient();
  await afterLogout.restore();
  expect(afterLogout.snapshot()).toEqual({ signedIn: false, deviceId: undefined });

  expect(requests).toEqual([
    { path: '/auth/login', auth: null, body: credentials },
    { path: '/devices', auth: 'Bearer access-ficticio', body: registration },
    { path: `/devices/${deviceId}`, auth: 'Bearer access-ficticio' },
    { path: '/devices', auth: 'Bearer access-ficticio', body: registration },
    { path: '/auth/logout', auth: null, body: { refreshToken } },
    { path: '/auth/logout', auth: null, body: { refreshToken } },
  ]);
});

test('usa apenas o UUID da variante como destino da notificação', () => {
  expect(productIdFromPush({ productId, url: 'https://example.test' })).toBe(productId);
  expect(productIdFromPush({ productId: '../../teste-push' })).toBeUndefined();
  expect(productIdFromPush({ productId: [productId] })).toBeUndefined();
  expect(productIdFromPush({ notificationId: productId })).toBeUndefined();
});
