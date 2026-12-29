import type { createApiAdapter } from '../../api/adapter';
import type { Offer } from '../../api/contract.generated';

type Api = ReturnType<typeof createApiAdapter>;

const httpsPrefix = 'https://';
const maxOfferUrlLength = 2048;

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
  if (!sourceUrl?.startsWith(httpsPrefix) || [...sourceUrl].length > maxOfferUrlLength || /[\s\\]/.test(sourceUrl)) return;

  const authority = sourceUrl.slice(httpsPrefix.length).split(/[/?#]/, 1)[0];
  if (!authority || authority.includes('@')) return;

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

export function formatMoney(minorUnits: number, currency: string): string {
  const format = new Intl.NumberFormat('pt-BR', { style: 'currency', currency });
  const fractionDigits = format.resolvedOptions().maximumFractionDigits ?? 2;
  return format.format(minorUnits / 10 ** fractionDigits);
}

const attributeLabels: Record<string, string> = { storage: 'Armazenamento', color: 'Cor', condition: 'Condição' };

// Atributos sem tradução conhecida aparecem com o nome enviado pela API.
export function describeAttribute(name: string, value: string): string {
  return `${attributeLabels[name] ?? name}: ${value}`;
}
