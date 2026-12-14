import type { createApiAdapter } from '../../api/adapter';
import { HttpError } from '../../api/client.ts';
import type { Alert, AlertStatus, Offer, Pagination, Product } from '../../api/contract.generated';

type Api = ReturnType<typeof createApiAdapter>;
type Page<T> = { data: T[]; meta: Pagination };

export type AlertGroup = {
  items: Alert[];
  total: number;
};

type ProductDetails = {
  name: string;
  offers: Offer[];
};

export type MonitoringData = {
  active: AlertGroup;
  paused: AlertGroup;
  products: Map<Product['id'], ProductDetails>;
};

const pageSize = 20;

async function listPages<T extends { id: string }>(
  fetchPage: (page: number) => Promise<Page<T>>,
): Promise<{ items: T[]; total: number }> {
  const items = new Map<string, T>();

  for (let page = 1; ; page += 1) {
    const { data, meta } = await fetchPage(page);
    for (const item of data) items.set(item.id, item);

    if (data.length === 0 || page * meta.pageSize >= meta.total) {
      return { items: [...items.values()], total: meta.total };
    }
  }
}

async function loadProduct(api: Api, id: Product['id'], signal: AbortSignal) {
  const path = { id };

  try {
    const { data: product } = await api.call('getProduct', { path, signal });
    const { items: offers } = await listPages((page) =>
      api.call('listProductOffers', { path, query: { page, pageSize }, signal }),
    );
    return { name: product.name, offers };
  } catch (error) {
    if (error instanceof HttpError && error.status === 404) return undefined;
    throw error;
  }
}

export async function loadMonitoring(api: Api, signal: AbortSignal): Promise<MonitoringData> {
  function listAlerts(status: AlertStatus) {
    return listPages((page) =>
      api.call('listAlerts', { query: { status, page, pageSize }, signal }),
    );
  }

  const [active, paused] = await Promise.all([listAlerts('active'), listAlerts('paused')]);
  const ids = [...new Set([...active.items, ...paused.items].map((alert) => alert.productId))];
  const products: MonitoringData['products'] = new Map();

  // Limita quantos produtos são consultados ao mesmo tempo.
  for (let offset = 0; offset < ids.length; offset += 4) {
    await Promise.all(ids.slice(offset, offset + 4).map(async (id) => {
      const details = await loadProduct(api, id, signal);
      if (details) products.set(id, details);
    }));
  }

  return { active, paused, products };
}

export function selectCurrentOffer(offers: Offer[], now?: number) {
  let best: { offer: Offer; priceCents: number } | undefined;

  for (const offer of offers) {
    const { priceCents, currency, availability } = offer.latest;
    if (
      !offer.eligible ||
      offer.freshness !== 'fresh' ||
      (now !== undefined && !(Date.parse(offer.validUntil) > now)) ||
      availability !== 'in_stock' ||
      currency !== 'BRL' ||
      priceCents === null ||
      priceCents <= 0
    ) continue;

    if (
      !best ||
      priceCents < best.priceCents ||
      (priceCents === best.priceCents && offer.id < best.offer.id)
    ) {
      best = { offer, priceCents };
    }
  }

  return best;
}

export function selectLastCapture(offers: Offer[]): Offer | undefined {
  return offers.reduce<Offer | undefined>((latest, offer) => (
    !latest || Date.parse(offer.latest.fetchedAt) > Date.parse(latest.latest.fetchedAt)
      ? offer
      : latest
  ), undefined);
}