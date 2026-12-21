import { createApiAdapter } from '@/api/adapter';
import { HttpError } from '@/api/client';
import type { LoginInput, PushDeviceRegistration } from '@/api/contract.generated';
import type { createSessionClient } from '@/api/session-client';

type Client = ReturnType<typeof createSessionClient>;
type Session = NonNullable<ReturnType<Client['getSession']>>;
type Storage = {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
};

const storageKey = 'pricewatch.push-test';

export function createPushTestSession(baseUrl: string, client: Client, storage: Storage) {
  const api = createApiAdapter(client);
  let deviceId: string | undefined;
  let restorePromise: Promise<void> | undefined;

  async function restore() {
    const json = await storage.getItemAsync(storageKey);
    if (!json) return;

    let saved: Partial<Session & { baseUrl: string; deviceId: string }> | null;
    try {
      saved = JSON.parse(json);
    } catch {
      return;
    }
    if (saved?.baseUrl !== baseUrl || typeof saved.accessToken !== 'string'
      || typeof saved.refreshToken !== 'string' || !saved.accessToken || !saved.refreshToken) return;

    client.setSession({ accessToken: saved.accessToken, refreshToken: saved.refreshToken });
    deviceId = typeof saved.deviceId === 'string' ? saved.deviceId : undefined;
  }

  async function save() {
    const session = client.getSession();
    if (!session) {
      deviceId = undefined;
      await storage.deleteItemAsync(storageKey);
      return;
    }
    const { accessToken, refreshToken } = session;
    await storage.setItemAsync(storageKey, JSON.stringify({ baseUrl, accessToken, refreshToken, deviceId }));
  }

  // O cliente pode renovar a credencial durante uma chamada protegida.
  async function updateDevice(action: () => Promise<void>) {
    const previous = client.getSession();
    try {
      await action();
    } catch (error) {
      if (previous && !client.getSession() && !(error instanceof HttpError && error.status === 401)) {
        client.setSession(previous);
      }
      throw error;
    } finally {
      await save();
    }
  }

  return {
    restore() {
      restorePromise ??= restore().catch((error: unknown) => {
        restorePromise = undefined;
        throw error;
      });
      return restorePromise;
    },
    snapshot() {
      return { signedIn: Boolean(client.getSession()), deviceId };
    },
    async login(credentials: LoginInput) {
      await api.login(credentials);
      await save();
    },
    register(body: PushDeviceRegistration) {
      return updateDevice(async () => {
        const response = await api.call('registerPushDevice', { body });
        deviceId = response.data.id;
      });
    },
    async remove() {
      const id = deviceId;
      if (!id) return;
      await updateDevice(async () => {
        await api.call('removePushDevice', { path: { id } });
        deviceId = undefined;
      });
    },
    async logout() {
      const session = client.getSession();
      // Preserve a credencial se a requisição falhar para permitir outra tentativa.
      if (session) {
        await api.call('logout', { body: { refreshToken: session.refreshToken } });
      }
      client.setSession();
      await save();
    },
  };
}
