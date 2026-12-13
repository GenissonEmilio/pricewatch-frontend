import {
  createHttpClient,
  HttpError,
  RequestInterruptedError,
  SessionRequiredError,
} from './client.ts';
import type { Session } from './contract.generated';

type SessionTokens = Readonly<Pick<Session, 'accessToken' | 'refreshToken'>>;
type ClientOptions = Omit<Parameters<typeof createHttpClient>[0], 'getAccessToken'>;
type RequestArgs = Parameters<ReturnType<typeof createHttpClient>['request']>;

function readTokens(payload: unknown): SessionTokens {
  if (payload && typeof payload === 'object' && 'data' in payload) {
    const data = payload.data;
    if (
      data &&
      typeof data === 'object' &&
      'accessToken' in data &&
      typeof data.accessToken === 'string' &&
      data.accessToken.length > 0 &&
      'refreshToken' in data &&
      typeof data.refreshToken === 'string' &&
      /^[A-Za-z0-9_-]{32,512}$/.test(data.refreshToken)
    ) {
      return { accessToken: data.accessToken, refreshToken: data.refreshToken };
    }
  }

  throw new Error('Resposta de renovação incompatível com o contrato.');
}

async function waitForRefresh(
  run: () => Promise<SessionTokens>,
  signal?: AbortSignal,
): Promise<SessionTokens> {
  if (!signal) return run();
  if (signal.aborted) throw new RequestInterruptedError('cancelled');

  let cancel = () => {};
  const interrupted = new Promise<never>((_, reject) => {
    cancel = () => reject(new RequestInterruptedError('cancelled'));
    signal.addEventListener('abort', cancel, { once: true });
  });

  try {
    return await Promise.race([interrupted, run()]);
  } finally {
    signal.removeEventListener('abort', cancel);
  }
}

export function createSessionClient(options: ClientOptions) {
  let session: SessionTokens | undefined;
  let version = 0;
  let refreshing: { version: number; promise: Promise<SessionTokens> } | undefined;

  const http = createHttpClient({
    ...options,
    getAccessToken: () => session?.accessToken,
  });

  function setSession(tokens?: SessionTokens) {
    version += 1;
    session = tokens;
  }

  function renew(tokens: SessionTokens, startedAt: number): Promise<SessionTokens> {
    if (refreshing?.version === startedAt) return refreshing.promise;

    const promise = http.request('/auth/refresh', {
      method: 'POST',
      body: { refreshToken: tokens.refreshToken },
    })
      .then(readTokens)
      .then((next) => {
        if (version !== startedAt) throw new SessionRequiredError();
        session = next;
        return next;
      })
      .catch((error: unknown) => {
        if (version === startedAt) setSession();
        throw error;
      })
      .finally(() => {
        if (refreshing?.promise === promise) refreshing = undefined;
      });

    refreshing = { version: startedAt, promise };
    return promise;
  }

  async function request(...args: RequestArgs): Promise<unknown> {
    const [path, settings] = args;
    if (!settings?.authenticated) return http.request(path, settings);

    const startedAt = version;
    const original = session;

    async function sendProtected() {
      const result = await http.request(path, settings);
      if (version !== startedAt) throw new SessionRequiredError();
      return result;
    }

    try {
      return await sendProtected();
    } catch (error) {
      if (!(error instanceof HttpError) || error.status !== 401) throw error;
      if (settings.signal?.aborted) throw new RequestInterruptedError('cancelled');

      const current = session;
      if (!current || version !== startedAt) throw new SessionRequiredError();

      const tokens = current === original
        ? await waitForRefresh(() => renew(current, startedAt), settings.signal)
        : current;

      if (version !== startedAt) throw new SessionRequiredError();

      try {
        return await sendProtected();
      } catch (retryError) {
        if (
          retryError instanceof HttpError &&
          retryError.status === 401 &&
          version === startedAt &&
          session === tokens
        ) {
          setSession();
        }
        throw retryError;
      }
    }
  }

  async function logout(signal?: AbortSignal): Promise<void> {
    const current = session;
    setSession();

    if (!current) return;

    await http.request('/auth/logout', {
      method: 'POST',
      body: { refreshToken: current.refreshToken },
      expectedStatus: 204,
      signal,
    });
  }

  return {
    request,
    logout,
    getHealth: http.getHealth,
    getJson: http.getJson,
    setSession,
    getSession: () => session,
  };
}
