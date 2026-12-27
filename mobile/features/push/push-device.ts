import { apiClient, priceWatchApi } from '@/api/app-client';
import { HttpError } from '@/api/client';

import { getPushRegistration, PushPermissionError, PushSetupError } from './native-push';

export type PushLink =
  | { status: 'active' }
  | { status: 'off' }
  | { status: 'blocked' }
  | { status: 'error'; message: string };

/**
 * Vincula este aparelho à sessão atual do app. A API ignora repetições do mesmo aparelho
 * e desfaz o vínculo quando a sessão termina, então nada precisa ser guardado aqui.
 * Só pede a permissão do sistema quando `askPermission` é verdadeiro.
 */
export async function linkPushDevice(askPermission = false): Promise<PushLink> {
  if (!priceWatchApi || !apiClient?.getSession()) return { status: 'off' };

  try {
    const body = await getPushRegistration(askPermission);
    await priceWatchApi.call('registerPushDevice', { body });
    return { status: 'active' };
  } catch (error) {
    if (error instanceof PushPermissionError) return { status: error.canAskAgain ? 'off' : 'blocked' };
    if (error instanceof PushSetupError) return { status: 'error', message: error.message };
    if (error instanceof HttpError && error.status === 409) {
      return { status: 'error', message: 'Este celular ainda está ligado a uma sessão anterior que não foi encerrada.' };
    }
    return { status: 'error', message: 'Não foi possível ativar agora. Toque para tentar de novo.' };
  }
}
