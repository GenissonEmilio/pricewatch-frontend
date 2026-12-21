import {
  createHttpClient,
  HttpError,
  RequestInterruptedError,
  SessionRequiredError,
} from './client.ts';
import type { Session } from './contract.generated';

export type SessionTokens = Readonly<Pick<Session, 'accessToken' | 'refreshToken'>>;
export type SessionStorage = {
  load: () => Promise<SessionTokens | undefined>;
  save: (tokens?: SessionTokens) => Promise<void>;
};

export class SessionCleanupError extends Error {
  constructor() {
    super('Não foi possível apagar a sessão salva.');
    this.name = 'SessionCleanupError';
  }
}

type ClientOptions = Omit<Parameters<typeof createHttpClient>[0], 'getAccessToken'> & {
  sessionStorage?: SessionStorage;
};
type RequestArgs = Parameters<ReturnType<typeof createHttpClient>['request']>;

export function parseSessionTokens(value: unknown): SessionTokens | undefined {
  if (
    value &&
    typeof value === 'object' &&
    'accessToken' in value &&
    typeof value.accessToken === 'string' &&
    value.accessToken.length > 0 &&
    'refreshToken' in value &&
    typeof value.refreshToken === 'string' &&
    /^[A-Za-z0-9_-]{32,512}$/.test(value.refreshToken)
  ) {
    return { accessToken: value.accessToken, refreshToken: value.refreshToken };
  }
}

function readTokens(payload: unknown): SessionTokens {
  if (payload && typeof payload === 'object' && 'data' in payload) {
    const tokens = parseSessionTokens(payload.data);
    if (tokens) return tokens;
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

export function createSessionClient({ sessionStorage, ...options }: ClientOptions) {
  let session: SessionTokens | undefined;
  let version = 0;
  let pendingWrite = Promise.resolve();
  let logoutInFlight: Promise<void> | undefined;
  let refreshing: { version: number; promise: Promise<SessionTokens> } | undefined;

  const http = createHttpClient({
    ...options,
    getAccessToken: () => session?.accessToken,
  });

  function persist(tokens?: SessionTokens): Promise<void> {
    if (!sessionStorage) return Promise.resolve();

    // Uma gravação antiga precisa terminar antes que a próxima altere o disco.
    const write = pendingWrite.then(() => sessionStorage.save(tokens));
    pendingWrite = write.catch(() => {});
    return write;
  }

  async function setSession(tokens?: SessionTokens): Promise<void> {
    const startedAt = ++version;
    if (!sessionStorage) {
      session = tokens;
      return;
    }

    session = undefined;
    try {
      await persist(tokens);
    } catch (error) {
      if (tokens && version === startedAt) await persist();
      throw error;
    }

    if (version === startedAt) session = tokens;
  }

  async function restoreSession(): Promise<void> {
    if (!sessionStorage || version !== 0) return;

    const tokens = await sessionStorage.load();
    if (tokens && version === 0) {
      version += 1;
      session = tokens;
    }
  }

  function renew(tokens: SessionTokens, startedAt: number): Promise<SessionTokens> {
    if (refreshing?.version === startedAt) return refreshing.promise;

    const promise = http.request('/auth/refresh', {
      method: 'POST',
      body: { refreshToken: tokens.refreshToken },
    })
      .then(readTokens)
      .then(async (next) => {
        if (version !== startedAt) throw new SessionRequiredError();
        await persist(next);
        if (version !== startedAt) throw new SessionRequiredError();
        session = next;
        return next;
      })
      .catch(async (error: unknown) => {
        if (version === startedAt) await setSession();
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
    if (logoutInFlight) throw new SessionRequiredError();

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
          await setSession();
        }
        throw retryError;
      }
    }
  }

  function logout(signal?: AbortSignal): Promise<void> {
    if (logoutInFlight) return logoutInFlight;

    const current = session;
    const startedAt = ++version;
    // Invalida requisições antigas antes de aguardar a revogação no servidor.
    logoutInFlight = Promise.resolve()
      .then(async () => {
        try {
          if (current) {
            await http.request('/auth/logout', {
              method: 'POST',
              body: { refreshToken: current.refreshToken },
              expectedStatus: 204,
              signal,
            });
          }
        } finally {
          if (version === startedAt) {
            try {
              await setSession();
            } catch {
              throw new SessionCleanupError();
            }
          }
        }
      })
      .finally(() => {
        logoutInFlight = undefined;
      });

    return logoutInFlight;
  }

  return {
    request,
    logout,
    getHealth: http.getHealth,
    getJson: http.getJson,
    setSession,
    restoreSession,
    getSession: () => session,
  };
}