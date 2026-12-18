import { router, useRootNavigationState } from 'expo-router';
import type { NotificationResponse } from 'expo-notifications';
import { useEffect, useRef } from 'react';

import { productIdFromPush } from './product-id';

export function PushNotificationNavigation() {
  const navigationKey = useRootNavigationState()?.key;
  const handled = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (!navigationKey) return;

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
        if (actionIdentifier !== notifications.DEFAULT_ACTION_IDENTIFIER || handled.current === request.identifier) return;
        if (!request.content.data) return;

        const productId = productIdFromPush(request.content.data);
        if (productId) {
          handled.current = request.identifier;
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
      unsubscribe?.();
    };
  }, [navigationKey]);

  return null;
}
