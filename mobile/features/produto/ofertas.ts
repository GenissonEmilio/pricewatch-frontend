import type { createApiAdapter } from '../../api/adapter';
import type { Offer } from '../../api/contract.generated';

type Api = ReturnType<typeof createApiAdapter>;

export async function loadEquivalentOffers(api: Api, productId: string, signal: AbortSignal): Promise<Offer[]> {
  const offers = new Map<string, Offer>();
  for (let page = 1; ; page += 1) {
    const response = await api.call('listProductOffers', {
      path: { id: productId }, query: { page, pageSize: 20 }, signal,
    });
    for (const offer of response.data) {
      if (offer.productId === productId) offers.set(offer.id, offer);
    }
    if (!response.data.length || page * response.meta.pageSize >= response.meta.total) return [...offers.values()];
  }
}

export function validOfferUrl(sourceUrl: string | null | undefined): string | undefined {
  if (!sourceUrl) return;
  try {
    const url = new URL(sourceUrl);
    if (url.protocol !== 'https:' || !url.hostname || url.username || url.password) return;
    return url.href;
  } catch { return; }
}

export function formatOfferPrice(offer: Offer): string {
  if (offer.latest.priceCents === null || !offer.latest.currency) return 'Preço indisponível';
  return formatMoney(offer.latest.priceCents, offer.latest.currency);
}

export function formatMoney(cents: number, currency: string): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency }).format(cents / 100);
}
