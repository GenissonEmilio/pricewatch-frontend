import { Link, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Linking from 'expo-linking';

import { priceWatchApi } from '@/api/app-client';
import { HttpError } from '@/api/client';
import type { Offer, Product } from '@/api/contract.generated';
import { describeAttribute, formatMoney, formatOfferPrice, loadEquivalentOffers, validOfferUrl } from '@/features/produto/ofertas';
import { ProductImage, productKind } from '@/features/produto/ProductImage';
import { formatDateTime } from '@/features/formato';
import { AppButton, AppCard, AppText, BackButton, Badge, fonts, Icon, ListRow, PriceTag, ScreenState, uiColors } from '@/components/ui';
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
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.screen, product && { backgroundColor: productKind(product.name).color }]}>
      {/* Elementos absolutos ignoram o recuo do SafeAreaView; esta View os mantém abaixo da barra de status. */}
      <View style={styles.body}>
        <View style={styles.back}><BackButton /></View>
        <ScrollView contentContainerStyle={styles.scroll}>
          {product && <ProductImage name={product.name} imageUrl={product.imageUrl} style={styles.image} />}
          <View style={styles.sheet}>
            {!validId && <ScreenState kind="error" title="Identificador de produto inválido." />}
            {validId && !priceWatchApi && <ScreenState kind="error" title="Configure a API para consultar o produto." />}
            {validId && priceWatchApi && !current && <ScreenState kind="loading" title="Carregando produto…" />}
            {current && 'message' in current && <ScreenState kind="error" title={current.message} onRetry={reload} />}
            {current && 'product' in current && <ProductSummary product={current.product} offers={current.offers} />}
            {validId && <Link href={{ pathname: '/produtos/[productId]/historico', params: { productId } }} asChild>
              <ListRow icon="history" title="Ver histórico de preços" subtitle="Últimos 30, 60 ou 90 dias" />
            </Link>}
            {current && 'product' in current && <Offers offers={current.offers} bestOfferId={current.product.lowestEligiblePrice?.offerId} />}
            {product && <>
              <AppButton label="Atualizar dados" icon="refresh" size="small" variant="secondary" onPress={reload} />
              <AppText variant="caption" style={styles.note}>
                Os preços vêm de capturas periódicas. Atualizar busca os dados já capturados.{product.imageUrl ? '' : ' Imagem ilustrativa.'}
              </AppText>
            </>}
          </View>
        </ScrollView>
        {product && <SafeAreaView edges={['bottom']} style={styles.footer}>
          <Link href={{ pathname: '/alertas/novo/[productId]', params: { productId: product.id } }} asChild>
            <AppButton label="Me avise quando baixar" icon="alert" accessibilityLabel={`Monitorar ${product.name}`} />
          </Link>
        </SafeAreaView>}
      </View>
    </SafeAreaView>
  );
}

function ProductSummary({ product, offers }: { product: Product; offers: Offer[] }) {
  const price = product.lowestEligiblePrice;
  const bestOffer = price ? offers.find(offer => offer.id === price.offerId) : undefined;
  const prices = offers.flatMap(({ eligible, latest }) => eligible && latest.priceCents !== null ? [latest.priceCents] : []);
  const savings = Math.max(...prices) - Math.min(...prices);
  return <View style={styles.summary}>
    {product.brand && <AppText variant="strong" color={uiColors.accent}>{product.brand}</AppText>}
    <AppText variant="title" accessibilityRole="header">{product.name}</AppText>
    <View style={styles.badges}>
      {Object.entries(product.variantAttributes).map(([name, value]) => <Badge key={name} label={describeAttribute(name, value)} tone="neutral" />)}
    </View>
    <AppCard style={styles.priceCard}>
      {price ? <>
        <AppText variant="caption">Melhor preço agora{bestOffer ? ` · ${bestOffer.seller.name}` : ''}</AppText>
        <PriceTag large price={formatMoney(price.priceCents, price.currency)} />
        {prices.length > 1 && savings > 0 && <AppText variant="strong" color={uiColors.success}>
          {formatMoney(savings, price.currency)} a menos que na loja mais cara
        </AppText>}
        <AppText variant="caption">Observado em {formatDateTime(price.observedAt)} · válido até {formatDateTime(price.validUntil)}</AppText>
      </> : <>
        <AppText variant="heading">Sem preço válido agora</AppText>
        <AppText variant="caption">Nenhuma loja tem um preço dentro da validade. Crie um alerta para saber quando voltar.</AppText>
      </>}
    </AppCard>
  </View>;
}

function Offers({ offers, bestOfferId }: { offers: Offer[]; bestOfferId?: string }) {
  const valid = offers.filter(offer => offer.eligible && offer.freshness === 'fresh');
  const outside = offers.filter(offer => !valid.includes(offer));
  valid.sort((a, b) => (a.latest.priceCents ?? 0) - (b.latest.priceCents ?? 0));
  return <>
    <AppText variant="heading" accessibilityRole="header" style={styles.offersTitle}>Onde comprar</AppText>
    {valid.map(offer => <OfferCard key={offer.id} offer={offer} best={offer.id === bestOfferId} />)}
    {!valid.length && <AppText color={uiColors.muted}>Nenhuma loja com preço válido no momento.</AppText>}
    {outside.length > 0 && <>
      <AppText variant="heading" accessibilityRole="header" style={styles.offersTitle}>Fora da comparação</AppText>
      {outside.map(offer => <OfferCard key={offer.id} offer={offer} outside />)}
    </>}
  </>;
}

function offerStatus(offer: Offer) {
  if (offer.freshness === 'expired') return 'Preço vencido';
  if (offer.latest.availability === 'out_of_stock') return 'Indisponível';
  if (offer.latest.availability === 'unknown') return 'Estoque não informado';
  return offer.eligible ? 'Disponível' : 'Fora da comparação';
}

function OfferCard({ offer, best = false, outside = false }: { offer: Offer; best?: boolean; outside?: boolean }) {
  const observation = offer.latest;
  const { shipping, currency } = observation;
  const url = validOfferUrl(observation.sourceUrl);
  const [showDetails, setShowDetails] = useState(false);
  const [linkError, setLinkError] = useState(false);
  return <AppCard style={styles.offer}>
    <View style={styles.offerRow}>
      <View style={[styles.store, best && styles.bestStore]}><Icon name="store" color={best ? uiColors.ink : uiColors.accent} /></View>
      <View style={styles.grow}>
        <AppText variant="strong" accessibilityRole="header">{offer.seller.name}</AppText>
        <AppText variant="caption">
          {shipping.status === 'quoted' && currency ? `Frete ${formatMoney(shipping.amountCents, currency)}` : 'Frete não informado'}
        </AppText>
      </View>
      <AppText style={[styles.offerPrice, outside && styles.outsidePrice]}>{formatOfferPrice(offer)}</AppText>
    </View>
    <View style={styles.badges}>
      {best && <Badge label="Menor preço" tone="lime" />}
      <Badge label={offerStatus(offer)} tone={outside ? 'warning' : 'success'} />
    </View>
    {showDetails && <View style={styles.details}>
      <Detail label="Origem" value={offer.source.name} />
      <Detail label="Preço observado" value={formatDateTime(observation.observedAt)} />
      <Detail label="Capturado" value={formatDateTime(observation.fetchedAt)} />
      <Detail label="Válido até" value={formatDateTime(offer.validUntil)} />
      {shipping.status === 'quoted' && currency && <>
        <Detail label="Total com frete" value={formatMoney(shipping.totalCents, currency)} />
        <Detail label="Entrega" value={shipping.deliveryScope} />
      </>}
    </View>}
    <View style={styles.offerActions}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Detalhes da oferta de ${offer.seller.name}`} accessibilityState={{ expanded: showDetails }} onPress={() => setShowDetails(value => !value)} style={styles.detailsButton}>
        <AppText variant="strong" color={uiColors.muted}>Detalhes</AppText>
        <Icon name={showDetails ? 'up' : 'down'} color={uiColors.muted} />
      </Pressable>
      {url && <AppButton label="Ir para a loja" icon="open" size="small" variant="secondary" accessibilityLabel={`Abrir oferta de ${offer.seller.name}`} onPress={() => { setLinkError(false); void Linking.openURL(url).catch(() => setLinkError(true)); }} />}
    </View>
    {linkError && <AppText variant="caption" accessibilityRole="alert" color={uiColors.danger}>Não foi possível abrir a oferta.</AppText>}
  </AppCard>;
}

function Detail({ label, value }: { label: string; value: string }) {
  return <View style={styles.detail}>
    <AppText variant="caption">{label}</AppText>
    <AppText variant="caption" color={uiColors.text} style={styles.detailValue}>{value}</AppText>
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: uiColors.background },
  body: { flex: 1 },
  back: { position: 'absolute', zIndex: 1, left: 20, top: 8 },
  scroll: { flexGrow: 1 },
  image: { height: 290 },
  sheet: { flexGrow: 1, backgroundColor: uiColors.background, borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 20, paddingTop: 26, paddingBottom: 56, gap: 14 },
  summary: { gap: 8 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  priceCard: { gap: 10, marginTop: 10 },
  offersTitle: { marginTop: 12 },
  offer: { gap: 14 },
  offerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  grow: { flex: 1 },
  store: { width: 46, height: 46, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: uiColors.accentSoft },
  bestStore: { backgroundColor: uiColors.lime },
  offerPrice: { fontFamily: fonts.extrabold, fontSize: 18, lineHeight: 24, letterSpacing: -0.4 },
  outsidePrice: { color: uiColors.muted },
  details: { gap: 8, padding: 14, borderRadius: 16, backgroundColor: uiColors.field },
  detail: { flexDirection: 'row', justifyContent: 'space-between', gap: 16 },
  detailValue: { flexShrink: 1, textAlign: 'right', fontFamily: fonts.bold },
  offerActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  detailsButton: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 2 },
  note: { textAlign: 'center' },
  footer: { marginTop: -26, backgroundColor: uiColors.surface, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 14, borderTopLeftRadius: 26, borderTopRightRadius: 26, boxShadow: '0px -6px 24px rgba(23, 21, 46, 0.08)' },
});
