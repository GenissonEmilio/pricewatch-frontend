/** @jest-environment node */
/// <reference types="jest" />
/* eslint-disable @typescript-eslint/no-require-imports */

const globals = globalThis as typeof globalThis & { __DEV__: boolean };
const originalDev = globals.__DEV__;
const originalUrl = process.env.EXPO_PUBLIC_API_URL;
const originalTransport = process.env.EXPO_PUBLIC_API_TRANSPORT;
const originalFetch = globalThis.fetch;

afterEach(() => {
  globals.__DEV__ = originalDev;
  if (originalUrl === undefined) delete process.env.EXPO_PUBLIC_API_URL;
  else process.env.EXPO_PUBLIC_API_URL = originalUrl;
  if (originalTransport === undefined) delete process.env.EXPO_PUBLIC_API_TRANSPORT;
  else process.env.EXPO_PUBLIC_API_TRANSPORT = originalTransport;
  globalThis.fetch = originalFetch;
  jest.resetModules();
});

function loadClient(development: boolean, transport?: string) {
  jest.resetModules();
  globals.__DEV__ = development;
  process.env.EXPO_PUBLIC_API_URL = 'https://api.example.com/api/v1';
  if (transport === undefined) delete process.env.EXPO_PUBLIC_API_TRANSPORT;
  else process.env.EXPO_PUBLIC_API_TRANSPORT = transport;
  return require('../api/app-client') as typeof import('../api/app-client');
}

test.each([[false, 'mock'], [true, undefined], [true, 'real']] as const)(
  'usa a API real sem fallback (dev=%p, transporte=%p)', async (development, transport) => {
    const fetchMock = jest.fn<Promise<Response>, [RequestInfo | URL, RequestInit?]>().mockRejectedValue(new TypeError('API offline'));
    globalThis.fetch = fetchMock;
    const app = loadClient(development, transport);
    expect(app.isMockApi).toBe(false);
    expect(app.mockApi).toBeUndefined();
    app.simulateNextApiFailure();
    await expect(app.priceWatchApi!.call('listProducts')).rejects.toThrow('API offline');
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.example.com/api/v1/products');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  },
);

test.each([[true, 'mock'], [false, 'internal-mock']] as const)(
  'o transporte selecionado fornece dados sem chamar fetch (dev=%p, transporte=%p)',
  async (development, transport) => {
    globalThis.fetch = jest.fn<Promise<Response>, [RequestInfo | URL, RequestInit?]>().mockRejectedValue(new Error('Não deve acessar a rede'));
    const app = loadClient(development, transport);
    expect(app.isMockApi).toBe(true);
    expect(app.mockApi).toBeDefined();
    await expect(app.priceWatchApi!.call('listProducts')).resolves.toMatchObject({ meta: { total: 4 } });
    app.simulateNextApiFailure();
    await expect(app.priceWatchApi!.call('listProducts')).rejects.toThrow('Falha de rede simulada.');
    expect(globalThis.fetch).not.toHaveBeenCalled();
  },
);
