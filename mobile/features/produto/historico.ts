import type { createApiAdapter } from '../../api/adapter';
import type { Snapshot } from '../../api/contract.generated';

export type HistoryDays = 30 | 60 | 90;
type Api = ReturnType<typeof createApiAdapter>;

export async function loadPriceHistory(api: Api, productId: string, days: HistoryDays, signal: AbortSignal): Promise<Snapshot[]> {
  const snapshots = new Map<string, Snapshot>();
  for (let page = 1; ; page += 1) {
    const response = await api.call('listPriceHistory', {
      path: { id: productId }, query: { days, page, pageSize: 20 }, signal,
    });
    for (const snapshot of response.data) snapshots.set(snapshot.id, snapshot);
    if (!response.data.length || page * response.meta.pageSize >= response.meta.total) {
      return [...snapshots.values()].sort((a, b) =>
        b.observation.observedAt.localeCompare(a.observation.observedAt) || b.id.localeCompare(a.id));
    }
  }
}

export function groupHistory(snapshots: Snapshot[]) {
  const groups = new Map<string, { offerId: string; seller: string; source: string; currency: string | null; snapshots: Snapshot[] }>();
  for (const snapshot of snapshots) {
    const currency = snapshot.observation.currency;
    const key = `${snapshot.offerId}:${currency ?? 'sem-moeda'}`;
    const group = groups.get(key) ?? {
      offerId: snapshot.offerId, seller: snapshot.seller.name, source: snapshot.source.name, currency, snapshots: [],
    };
    group.snapshots.push(snapshot);
    groups.set(key, group);
  }
  return [...groups.values()];
}

export function chartPoints(snapshots: Snapshot[]) {
  return snapshots.flatMap((snapshot) => {
    const { priceCents, observedAt } = snapshot.observation;
    const time = Date.parse(observedAt);
    return priceCents === null || !Number.isFinite(time) ? [] : [{ id: snapshot.id, time, priceCents }];
  }).sort((a, b) => a.time - b.time || a.id.localeCompare(b.id));
}
