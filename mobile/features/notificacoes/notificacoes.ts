import type { createApiAdapter } from '../../api/adapter';
import { HttpError } from '../../api/client.ts';
import type { Notification, NotificationList, Snapshot } from '../../api/contract.generated';

type Api = ReturnType<typeof createApiAdapter>;

type HistoricalShop =
  | { kind: 'found'; name: string }
  | { kind: 'error' };

export type NotificationPage = {
  result: NotificationList;
  shops: Map<Notification['id'], HistoricalShop>;
};

function isSameCapture(snapshot: Snapshot, event: Notification) {
  const observation = snapshot.observation;
  return snapshot.offerId === event.offerId
    && Date.parse(observation.observedAt) === Date.parse(event.observedAt)
    && observation.priceCents === event.priceCents
    && observation.currency === event.currency;
}

async function loadShopsForOffer(
  api: Api,
  events: Notification[],
  shops: NotificationPage['shops'],
  signal: AbortSignal,
) {
  const { productId, offerId } = events[0];
  const earliestEvent = Math.min(...events.map((event) => Date.parse(event.observedAt)));
  const unresolved = new Set(events);

  try {
    for (let page = 1; unresolved.size > 0; page += 1) {
      const { data, meta } = await api.call('listPriceHistory', {
        path: { id: productId },
        query: { offerId, days: 90, page, pageSize: 50 },
        signal,
      });

      for (const event of unresolved) {
        const snapshot = data.find((item) => isSameCapture(item, event));
        if (snapshot) {
          shops.set(event.id, { kind: 'found', name: snapshot.seller.name });
          unresolved.delete(event);
        }
      }

      const oldestCapture = data.at(-1);
      if (
        !oldestCapture ||
        page * meta.pageSize >= meta.total ||
        Date.parse(oldestCapture.observation.observedAt) < earliestEvent
      ) break;
    }
  } catch (error) {
    if (signal.aborted) throw error;
    if (error instanceof HttpError && error.status === 404) return;
    for (const event of unresolved) shops.set(event.id, { kind: 'error' });
  }
}

export async function loadNotificationPage(
  api: Api,
  page: number,
  signal: AbortSignal,
): Promise<NotificationPage> {
  const result = await api.call('listNotifications', {
    query: { page, pageSize: 20 },
    signal,
  });
  const groups = new Map<string, Notification[]>();

  for (const event of result.data) {
    const key = `${event.productId}:${event.offerId}`;
    const group = groups.get(key);
    if (group) group.push(event);
    else groups.set(key, [event]);
  }

  const shops: NotificationPage['shops'] = new Map();
  const groupsByOffer = [...groups.values()];
  for (let index = 0; index < groupsByOffer.length; index += 4) {
    await Promise.all(groupsByOffer.slice(index, index + 4).map((events) =>
      loadShopsForOffer(api, events, shops, signal),
    ));
  }

  return { result, shops };
}