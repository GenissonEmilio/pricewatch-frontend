import { apiConfig } from '@/config/api';
import { createSessionClient } from './session-client';

type ClientOptions = Parameters<typeof createSessionClient>[0];
type Transport = NonNullable<ClientOptions['transport']>;

export const isMockApi = __DEV__ && process.env.EXPO_PUBLIC_API_TRANSPORT === 'mock';

let failNextRequest = false;

export function simulateNextApiFailure() {
  if (isMockApi) failNextRequest = true;
}

const mockTransport: Transport = async (url, options) => {
  await new Promise<void>((resolve) => setTimeout(resolve, 350));

  if (options.signal?.aborted) throw new Error('Requisição cancelada.');

  if (failNextRequest) {
    failNextRequest = false;
    throw new Error('Falha de rede simulada.');
  }

  if (new URL(url).pathname !== '/api/v1/health' || options.method !== 'GET') {
    return new Response(null, { status: 404 });
  }

  return new Response(JSON.stringify({ data: { status: 'ok' } }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};

const baseUrl = isMockApi
  ? 'https://mock.example.invalid/api/v1'
  : apiConfig.status === 'ready' ? apiConfig.baseUrl : undefined;

export const apiClient = baseUrl
  ? createSessionClient({
      baseUrl,
      transport: isMockApi ? mockTransport : undefined,
    })
  : undefined;