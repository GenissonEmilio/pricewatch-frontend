import { Platform } from 'react-native';

import { apiConfig } from '@/config/api';
import { createApiAdapter } from './adapter';
import { createSessionClient, parseSessionTokens } from './session-client';
import type { SessionStorage } from './session-client';
import type { createMockApi } from '../mocks/transport';

export const isMockApi = __DEV__ && process.env.EXPO_PUBLIC_API_TRANSPORT === 'mock';

// O require dentro de __DEV__ permite ao Metro remover os mocks no build de produção.
let mock: ReturnType<typeof createMockApi> | undefined;
if (__DEV__ && process.env.EXPO_PUBLIC_API_TRANSPORT === 'mock') {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { createMockApi: create } = require('../mocks/transport') as typeof import('../mocks/transport');
  mock = create({ latencyMs: 350 });
}
export const mockApi = mock;

export function simulateNextApiFailure() {
  mockApi?.failNext();
}

const baseUrl = isMockApi
  ? 'https://mock.example.invalid/api/v1'
  : apiConfig.status === 'ready' ? apiConfig.baseUrl : undefined;

function createSecureSessionStorage(scope: string): SessionStorage {
  const key = 'pricewatch.session.v1';

  return {
    async load() {
      const { getItemAsync } = await import('expo-secure-store');
      const raw = await getItemAsync(key);
      if (!raw) return;

      let saved: unknown;
      try {
        saved = JSON.parse(raw);
      } catch {
        return;
      }

      if (
        saved &&
        typeof saved === 'object' &&
        'scope' in saved &&
        saved.scope === scope &&
        'tokens' in saved
      ) {
        return parseSessionTokens(saved.tokens);
      }
    },
    async save(tokens) {
      const store = await import('expo-secure-store');
      if (tokens) {
        await store.setItemAsync(key, JSON.stringify({ scope, tokens }), {
          keychainAccessible: store.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
        });
      } else {
        await store.deleteItemAsync(key);
      }
    },
  };
}

export const apiClient = baseUrl
  ? createSessionClient({
      baseUrl,
      transport: mockApi?.transport,
      sessionStorage: !isMockApi && (Platform.OS === 'android' || Platform.OS === 'ios')
        ? createSecureSessionStorage(baseUrl)
        : undefined,
    })
  : undefined;

export const priceWatchApi = apiClient ? createApiAdapter(apiClient) : undefined;