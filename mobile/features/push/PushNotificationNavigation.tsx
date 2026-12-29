import { router, useRootNavigationState } from 'expo-router';
import type { NotificationResponse } from 'expo-notifications';
import { useEffect, useRef } from 'react';

import { apiClient, priceWatchApi } from '@/api/app-client';
import { HttpError, SessionRequiredError } from '@/api/client';

import { isProductId, productIdFromPush } from './product-id';

export function PushNotificationNavigation() {
  const navigationKey = useRootNavigationState()?.key;
  const handled = useRef(new Set<string>());

  useEffect(() => {
    if (!navigationKey || !apiClient || !priceWatchApi) return;
    const client = apiClient;
    const api = priceWatchApi;
    const controller = new AbortController();

    let disposed = false;
    let unsubscribe: (() => void) | undefined;

    void import('expo-notifications').then((notifications) => {
      if (disposed) return;

      notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: true,
          shouldSetBadge: false,
        }),
      });

      function openProduct(response: NotificationResponse) {
        const { actionIdentifier, notification: { request } } = response;
        notifications.clearLastNotificationResponse();
        const data = request.content.data;
        if (actionIdentifier !== notifications.DEFAULT_ACTION_IDENTIFIER || !data) return;

        const productId = productIdFromPush(data);
        if (!productId) return;

        const key = isProductId(data.notificationId)
          ? `notification:${data.notificationId.toLowerCase()}`
          : `request:${request.identifier}`;
        if (handled.current.has(key)) return;
        handled.current.add(key);
        if (handled.current.size > 64) {
          const oldest = handled.current.values().next().value;
          if (oldest !== undefined) handled.current.delete(oldest);
        }

        void openAuthenticatedProduct(productId);
      }

      async function openAuthenticatedProduct(productId: string) {
        function openLogin() {
          router.push({ pathname: '/login', params: { pushProductId: productId } });
        }

        if (!client.getSession()) {
          openLogin();
          return;
        }

        try {
          await api.call('getCurrentUser', { signal: controller.signal });
        } catch (error) {
          if (!controller.signal.aborted &&
            (!client.getSession() || error instanceof SessionRequiredError ||
              (error instanceof HttpError && error.status === 401))) {
            openLogin();
            return;
          }
          // Falha de rede ou servidor: abre o produto, que tem seu próprio aviso e nova tentativa.
        }

        if (!controller.signal.aborted) {
          router.push({ pathname: '/produtos/[productId]', params: { productId } });
        }
      }

      const subscription = notifications.addNotificationResponseReceivedListener(openProduct);
      unsubscribe = () => {
        subscription.remove();
        notifications.setNotificationHandler(null);
      };
      const lastResponse = notifications.getLastNotificationResponse();
      if (lastResponse) openProduct(lastResponse);
    });

    return () => {
      disposed = true;
      controller.abort();
      unsubscribe?.();
    };
  }, [navigationKey]);

  return null;
}
