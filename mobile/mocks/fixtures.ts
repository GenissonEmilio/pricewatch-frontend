import type { Alert, Category, Notification, Offer, Product, Session, Snapshot, User } from '../api/contract.generated';
import { examples } from './schemas.generated.ts';

export type MockScenario = 'default' | 'empty' | 'unavailable' | 'expired';
export const MOCK_NOW = '2026-12-05T12:15:00Z';
export const mockCredentials = { email: 'ana@example.com', password: 'senha-exemplo-123' };

export function mockId(prefix: string, index: number) {
  return `${prefix}0000000-0000-4000-8000-${String(index).padStart(12, '0')}`;
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/** Cada instância recebe cópias próprias; relógio, IDs e ordem são determinísticos. */
export function createFixtures(scenario: MockScenario = 'default') {
  const user = clone(examples.User.value.data) as User;
  const session = clone(examples.Session.value.data) as Session;
  const categories = clone(examples.CategoryList.value.data) as Category[];
  const original = clone(examples.Product.value.data) as Product;
  const products: Product[] = [original,
    { ...clone(original), id: mockId('a', 2), name: 'Telefone Exemplo 256 GB', variantAttributes: { storage: '256 GB', color: 'azul', condition: 'novo' }, lowestEligiblePrice: null },
    { ...clone(original), id: mockId('a', 3), name: 'Telefone Exemplo 128 GB vermelho', variantAttributes: { storage: '128 GB', color: 'vermelho', condition: 'novo' }, lowestEligiblePrice: null },
    { ...clone(original), id: mockId('a', 4), name: 'Telefone Exemplo 128 GB usado', variantAttributes: { storage: '128 GB', color: 'azul', condition: 'usado' }, lowestEligiblePrice: null },
  ];
  const offers = clone(examples.OfferList.value.data) as Offer[];
  const fresh = offers[0];
  offers.push(
    {
      ...clone(fresh), id: mockId('b', 3), productId: products[1].id,
      latest: {
        ...clone(fresh.latest),
        priceCents: 249900,
        sourceUrl: 'https://example.com/ofertas/telefone-256-azul',
      },
    },
    {
      ...clone(fresh), id: mockId('b', 4), productId: products[2].id, eligible: false,
      latest: {
        ...clone(fresh.latest), priceCents: null, currency: null, availability: 'out_of_stock',
        sourceUrl: 'https://example.com/ofertas/telefone-128-vermelho',
      },
    },
    {
      ...clone(offers[1]), id: mockId('b', 5), productId: products[3].id,
      latest: {
        ...clone(offers[1].latest),
        sourceUrl: 'https://example.com/ofertas/telefone-128-azul-usado',
      },
    },
    {
      ...clone(fresh), id: mockId('b', 6), eligible: false,
      latest: {
        ...clone(fresh.latest), priceCents: 10000, currency: 'USD', availability: 'unknown',
        sourceUrl: 'https://example.com/ofertas/telefone-128-azul-usd',
      },
    },
  );

  if (scenario === 'unavailable' || scenario === 'expired') {
    for (const offer of offers) {
      offer.eligible = false;
      if (scenario === 'unavailable') offer.latest.availability = 'out_of_stock';
      else {
        offer.freshness = 'expired';
        offer.latest.observedAt = '2026-12-04T12:00:00Z';
        offer.latest.fetchedAt = '2026-12-04T12:00:00Z';
        offer.validUntil = '2026-12-04T18:00:00Z';
      }
    }
  }

  for (const product of products) {
    const lowest = offers.filter((offer) => offer.productId === product.id && offer.eligible)
      .sort((a, b) => a.latest.priceCents! - b.latest.priceCents! || a.id.localeCompare(b.id))[0];
    product.lowestEligiblePrice = lowest ? {
      offerId: lowest.id, priceCents: lowest.latest.priceCents!, currency: 'BRL',
      observedAt: lowest.latest.observedAt, validUntil: lowest.validUntil,
    } : null;
  }

  const snapshots: Snapshot[] = offers.map((offer, index) => ({
    id: mockId('a', 100 + index), offerId: offer.id, seller: clone(offer.seller),
    source: clone(offer.source), observation: clone(offer.latest),
  }));
  // Capturas de demonstração em janelas distintas, sempre associadas à mesma oferta.
  snapshots.push(...[45, 75].map((daysAgo, index) => ({
    id: mockId('a', 200 + index), offerId: fresh.id, seller: clone(fresh.seller), source: clone(fresh.source),
    observation: {
      ...clone(fresh.latest),
      priceCents: (fresh.latest.priceCents ?? 0) + (index + 1) * 10000,
      observedAt: new Date(Date.parse(MOCK_NOW) - daysAgo * 86400000).toISOString(),
      fetchedAt: new Date(Date.parse(MOCK_NOW) - daysAgo * 86400000).toISOString(),
    },
  })));
  const alerts = clone(examples.AlertList.value.data) as Alert[];
  const notifications = clone(examples.NotificationList.value.data) as Notification[];
  if (scenario === 'empty') {
    products.length = offers.length = snapshots.length = alerts.length = notifications.length = categories.length = 0;
  }
  return { user, session, products, offers, snapshots, categories, alerts, notifications };
}
