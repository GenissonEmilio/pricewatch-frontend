import type { ErrorEnvelope } from './contract.generated';

type Query = Record<string, string | number | boolean | undefined>;

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  query?: Query;
  body?: unknown;
  expectedStatus?: number | readonly number[];
  headers?: Record<string, string>;
  authenticated?: boolean;
  signal?: AbortSignal;
  timeoutMs?: number;
};

export type HttpTransport = (url: string, options: RequestInit) => Promise<Response>;

type ClientOptions = {
  baseUrl: string;
  transport?: HttpTransport;
  timeoutMs?: number;
  getAccessToken?: () => string | undefined;
};

export class HttpError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly fields?: ErrorEnvelope['error']['fields'];
  readonly retryAfterSeconds?: number;

  constructor(status: number, code?: string, fields?: ErrorEnvelope['error']['fields'], retryAfterSeconds?: number) {
    super(`A API respondeu com HTTP ${status}.`);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    this.fields = fields;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

function readErrorCode(payload: unknown): string | undefined {
  if (!payload || typeof payload !== 'object' || !('error' in payload)) {
    return undefined;
  }

  const error = payload.error;
  if (!error || typeof error !== 'object' || !('code' in error)) {
    return undefined;
  }

  return typeof error.code === 'string' ? error.code : undefined;
}

function readErrorFields(payload: unknown): ErrorEnvelope['error']['fields'] {
  if (!payload || typeof payload !== 'object' || !('error' in payload)) return;
  const error = payload.error;
  if (!error || typeof error !== 'object' || !('fields' in error) || !Array.isArray(error.fields)) return;
  if (error.fields.every((field: unknown) => field && typeof field === 'object'
    && 'field' in field && typeof field.field === 'string'
    && 'message' in field && typeof field.message === 'string')) {
    return error.fields;
  }
}

export class RequestInterruptedError extends Error {
  readonly kind: 'timeout' | 'cancelled';

  constructor(kind: 'timeout' | 'cancelled') {
    super(kind === 'timeout' ? 'A requisição excedeu o tempo limite.' : 'Requisição cancelada.');
    this.name = 'RequestInterruptedError';
    this.kind = kind;
  }
}

export class SessionRequiredError extends Error {
  constructor() {
    super('Entre na sua conta para continuar.');
    this.name = 'SessionRequiredError';
  }
}

async function withRequestTimeout<T>(
  run: (signal: AbortSignal) => Promise<T>,
  timeoutMs: number,
  signal?: AbortSignal,
): Promise<T> {
  if (signal?.aborted) {
    throw new RequestInterruptedError('cancelled');
  }

  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let cancel = () => {};

  const interrupted = new Promise<never>((_, reject) => {
    const stop = (kind: 'timeout' | 'cancelled') => {
      reject(new RequestInterruptedError(kind));
      controller.abort();
    };

    cancel = () => stop('cancelled');
    signal?.addEventListener('abort', cancel, { once: true });
    timer = setTimeout(() => stop('timeout'), timeoutMs);
  });

  try {
    return await Promise.race([interrupted, run(controller.signal)]);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
}

// Logo depois de iniciar no plano gratuito, a API levou quase 13 segundos em uma consulta.
const REQUEST_TIMEOUT_MS = 30_000;
// A consulta de saúde é repetida durante a espera, então pode desistir antes.
const HEALTH_TIMEOUT_MS = 10_000;

export function createHttpClient({
  baseUrl,
  transport = (url, options) => fetch(url, options),
  timeoutMs = REQUEST_TIMEOUT_MS,
  getAccessToken = () => undefined,
}: ClientOptions) {
  const base = baseUrl.replace(/\/+$/, '');

  async function request(
    path: `/${string}`,
    {
      method = 'GET',
      query = {},
      body,
      expectedStatus = 200,
      authenticated = false,
      signal,
      timeoutMs: requestTimeoutMs = timeoutMs,
      headers: extraHeaders,
    }: RequestOptions = {},
  ): Promise<unknown> {
    const url = new URL(`${base}${path}`);

    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }

    const headers: Record<string, string> = { ...extraHeaders, Accept: 'application/json' };

    if (authenticated) {
      const token = getAccessToken();
      if (!token) {
        throw new SessionRequiredError();
      }
      headers.Authorization = `Bearer ${token}`;
    }

    const options: RequestInit = { method, headers };

    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }

    return withRequestTimeout(async (requestSignal) => {
      const response = await transport(url.toString(), { ...options, signal: requestSignal });

      const statuses = typeof expectedStatus === 'number' ? [expectedStatus] : expectedStatus;
      if (!response.ok || !statuses.includes(response.status)) {
        const payload: unknown = await response.json().catch(() => undefined);
        const retryAfter = Number(response.headers.get('Retry-After'));
        throw new HttpError(response.status, readErrorCode(payload), readErrorFields(payload),
          Number.isInteger(retryAfter) && retryAfter > 0 ? retryAfter : undefined);
      }

      if (response.status === 204) {
        return undefined;
      }

      return response.json();
    }, requestTimeoutMs, signal);
  }

  function getJson(path: `/${string}`, query: Query = {}) {
    return request(path, { query });
  }

  return {
    request,
    getJson,

    async getHealth(signal?: AbortSignal) {
      const payload = await request('/health', {
        signal,
        timeoutMs: Math.min(timeoutMs, HEALTH_TIMEOUT_MS),
      });

      if (
        !payload ||
        typeof payload !== 'object' ||
        Object.keys(payload).length !== 1 ||
        !('data' in payload) ||
        !payload.data ||
        typeof payload.data !== 'object' ||
        Object.keys(payload.data).length !== 1 ||
        !('status' in payload.data) ||
        payload.data.status !== 'ok'
      ) {
        throw new Error('Resposta de saúde incompatível com o contrato.');
      }

      return { data: { status: 'ok' as const } };
    },
  };
}
