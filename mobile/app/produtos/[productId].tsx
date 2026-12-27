import { Link, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import * as Linking from 'expo-linking';

import { priceWatchApi } from '@/api/app-client';
import { HttpError } from '@/api/client';
import type { Offer, Product } from '@/api/contract.generated';
import { describeAttribute, formatMoney, formatOfferPrice, loadEquivalentOffers, validOfferUrl } from '@/features/produto/ofertas';
import { Text } from '@/components/Themed';
import { AppButton, AppCard, Badge, IconTile, InfoBox, initialsOf, Screen, ScreenState, uiColors } from '@/components/ui';
import { isProductId } from '@/features/push/product-id';

type ProductResult = { id: string; product: Product; offers: Offer[] } | { id: string; message: string };

export default function ProductScreen() {
  const { productId } = useLocalSearchParams<{ productId: string }>();
  const [result, setResult] = useState<ProductResult>();
  const [attempt, setAttempt] = useState(0);
  const validId = isProductId(productId);
  const current = result?.id === productId ? result : undefined;

  useEffect(() => {
    if (!validId || !priceWatchApi) return;
    const controller = new AbortController();
    void Promise.all([
      priceWatchApi.call('getProduct', { path: { id: productId }, signal: controller.signal }),
      loadEquivalentOffers(priceWatchApi, productId, controller.signal),
    ]).then(([{ data }, offers]) => {
      if (!controller.signal.aborted) setResult({ id: productId, product: data, offers });
    })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const message = error instanceof HttpError && error.status === 404
          ? 'A variante não está disponível no catálogo.'
          : 'Falha ao consultar o produto.';
        setResult({ id: productId, message });
      });
    return () => controller.abort();
  }, [productId, validId, attempt]);

  function reload() {
    setResult(undefined);
    setAttempt((value) => value + 1);
  }

  const product = current && 'product' in current ? current.product : undefined;

  return (
    <Screen title="Produto" back headerContent={product && <ProductSummary product={product} />}>
      {!validId && <ScreenState kind="error" title="Identificador de produto inválido." />}
      {validId && !priceWatchApi && <ScreenState kind="error" title="Configure a API para consultar o produto." />}
      {validId && priceWatchApi && !current && <ScreenState kind="loading" title="Carregando produto…" />}
      {current && 'message' in current && <ScreenState kind="error" title={current.message} onRetry={reload} />}
      {current && 'product' in current && <PriceCard product={current.product} offers={current.offers} />}
      {validId && <Link href={{ pathname: '/produtos/[productId]/historico', params: { productId } }} asChild>
        <AppButton label="Ver histórico de preços" icon="history" variant="secondary" />
      </Link>}
      {current && 'product' in current && <>
        <Text accessibilityRole="header" style={styles.heading}>Ofertas equivalentes</Text>
        {current.offers.length
          ? current.offers.map(offer => <OfferCard key={offer.id} offer={offer} best={offer.id === current.product.lowestEligiblePrice?.offerId} />)
          : <ScreenState kind="empty" title="Nenhuma oferta encontrada." />}
        <Text style={styles.caption}>Preços baseados em capturas periódicas. Atualizar consulta os dados disponíveis; não solicita uma nova captura em tempo real.</Text>
        <AppButton label="Atualizar dados" icon="refresh" variant="secondary" onPress={reload} />
      </>}
      <Link href="/(tabs)/catalogo" asChild>
        <AppButton label="Abrir catálogo" variant="secondary" />
      </Link>
    </Screen>
  );
}

function ProductSummary({ product }: { product: Product }) {
  return <View style={styles.summary}>
    <IconTile icon="product" />
    <View style={styles.grow}>
      <Text accessibilityRole="header" style={styles.name} maxFontSizeMultiplier={1.3}>{product.name}</Text>
      {product.brand && <Text style={styles.onDark} maxFontSizeMultiplier={1.3}>{product.brand}</Text>}
      {Object.entries(product.variantAttributes).map(([name, value]) => (
        <Text key={name} style={styles.onDark} maxFontSizeMultiplier={1.3}>{describeAttribute(name, value)}</Text>
      ))}
    </View>
  </View>;
}

function PriceCard({ product, offers }: { product: Product; offers: Offer[] }) {
  const price = product.lowestEligiblePrice;
  const bestOffer = price ? offers.find(offer => offer.id === price.offerId) : undefined;
  const prices = offers.flatMap(({ eligible, latest }) => eligible && latest.priceCents !== null ? [latest.priceCents] : []);
  return <AppCard style={styles.card}>
    {price ? <>
      <Text style={styles.priceLabel}>Menor preço elegível{'\n'}<Text style={styles.price}>{formatMoney(price.priceCents, price.currency)}</Text></Text>
      <View style={styles.row}>
        <InfoBox label="Ofertas na comparação" value={String(prices.length)} />
        {prices.length > 1 && <InfoBox label="Diferença entre lojas" value={formatMoney(Math.max(...prices) - Math.min(...prices), price.currency)} color={uiColors.success} />}
      </View>
      {bestOffer && <Text style={styles.caption}>Menor oferta: {bestOffer.seller.name} · Fonte: {bestOffer.source.name} · Capturada em {formatDate(bestOffer.latest.fetchedAt)}</Text>}
      <Text style={styles.caption}>Observado em {formatDate(price.observedAt)}{'\n'}Válido até {formatDate(price.validUntil)}</Text>
    </> : <Text style={styles.offerName}>Sem oferta elegível no momento.</Text>}
    <Link href={{ pathname: '/alertas/novo/[productId]', params: { productId: product.id } }} asChild>
      <AppButton label="Criar alerta de preço" icon="alert" accessibilityLabel={`Monitorar ${product.name}`} />
    </Link>
  </AppCard>;
}

function OfferCard({ offer, best }: { offer: Offer; best: boolean }) {
  const observation = offer.latest;
  const { shipping, availability } = observation;
  const url = validOfferUrl(observation.sourceUrl);
  const [linkError, setLinkError] = useState(false);
  const outside = offer.freshness === 'expired' || !offer.eligible;
  return <AppCard style={[styles.card, best && styles.bestCard]}>
    <View style={styles.offerTitle}>
      <IconTile initials={initialsOf(offer.seller.name)} />
      <View style={styles.grow}>
        <Text accessibilityRole="header" style={styles.offerName}>{offer.seller.name}</Text>
        <Text style={styles.caption}>Origem: {offer.source.name}</Text>
      </View>
      <Text style={[styles.offerPrice, best && styles.bestPrice, outside && styles.outsidePrice]}>{formatOfferPrice(offer)}</Text>
    </View>
    <View style={styles.badges}>
      {best && <Badge label="Menor preço" tone="success" />}
      <Badge
        label={availability === 'in_stock' ? 'Disponível' : availability === 'out_of_stock' ? 'Indisponível' : 'Disponibilidade desconhecida'}
        tone={availability === 'in_stock' ? 'success' : availability === 'out_of_stock' ? 'danger' : 'neutral'}
      />
      <Badge
        label={`${outside ? 'Oferta fora da comparação' : 'Oferta elegível'}${offer.freshness === 'expired' ? ' — preço vencido' : ''}`}
        tone={outside ? 'warning' : 'accent'}
      />
    </View>
    <Text style={styles.caption}>{shipping.status === 'quoted' && observation.currency ? `Frete: ${formatMoney(shipping.amountCents, observation.currency)} · Total: ${formatMoney(shipping.totalCents, observation.currency)} · ${shipping.deliveryScope}` : 'Frete não informado'}</Text>
    <View>
      <Text style={styles.caption}>Capturado em {formatDate(observation.fetchedAt)}</Text>
      <Text style={styles.caption}>Preço observado em {formatDate(observation.observedAt)}</Text>
      <Text style={styles.caption}>Válida até {formatDate(offer.validUntil)}</Text>
    </View>
    {url && <AppButton label="Abrir oferta" icon="open" accessibilityLabel={`Abrir oferta de ${offer.seller.name}`} variant={best ? 'primary' : 'secondary'} onPress={() => { setLinkError(false); void Linking.openURL(url).catch(() => setLinkError(true)); }} />}
    {linkError && <Text accessibilityRole="alert" style={styles.error}>Não foi possível abrir a oferta.</Text>}
  </AppCard>;
}

function formatDate(value: string) {
  return new Date(value).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

const styles = StyleSheet.create({
  summary: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  grow: { flex: 1 },
  name: { color: uiColors.onDark, fontSize: 19, fontWeight: '700' },
  onDark: { color: uiColors.mutedOnDark, fontSize: 14 },
  heading: { fontSize: 18, fontWeight: '700', marginTop: 8 },
  card: { gap: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  priceLabel: { color: uiColors.muted, fontSize: 13, lineHeight: 38 },
  price: { color: uiColors.text, fontSize: 30, fontWeight: '700' },
  caption: { color: uiColors.muted, fontSize: 13, lineHeight: 19 },
  offerTitle: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  offerName: { fontSize: 16, fontWeight: '700' },
  offerPrice: { fontSize: 18, fontWeight: '700', flexShrink: 1, textAlign: 'right' },
  bestCard: { borderColor: uiColors.success, borderWidth: 2 },
  bestPrice: { color: uiColors.success },
  outsidePrice: { color: uiColors.muted },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  error: { color: uiColors.danger },
});
