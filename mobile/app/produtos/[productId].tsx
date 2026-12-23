import { Link, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Button, ScrollView, StyleSheet } from 'react-native';
import * as Linking from 'expo-linking';

import { priceWatchApi } from '@/api/app-client';
import { HttpError } from '@/api/client';
import type { Offer, Product } from '@/api/contract.generated';
import { formatMoney, formatOfferPrice, loadEquivalentOffers, validOfferUrl } from '@/features/produto/ofertas';
import { Text } from '@/components/Themed';
import { AppButton } from '@/components/ui';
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

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {!validId && <Text accessibilityRole="alert">Identificador de produto inválido.</Text>}
      {validId && !priceWatchApi && <Text accessibilityRole="alert">Configure a API para consultar o produto.</Text>}
      {validId && priceWatchApi && !current && <ActivityIndicator accessibilityLabel="Carregando produto" />}
      {current && 'message' in current && (
        <>
          <Text accessibilityRole="alert">{current.message}</Text>
          <Button title="Tentar novamente" onPress={() => {
            setResult(undefined);
            setAttempt((value) => value + 1);
          }} />
        </>
      )}
      {current && 'product' in current && <ProductDetails product={current.product} offers={current.offers} />}
      {current && 'product' in current && <Button title="Atualizar dados" onPress={() => {
        setResult(undefined);
        setAttempt(value => value + 1);
      }} />}
      {validId && <Link href={{ pathname: '/produtos/[productId]/historico', params: { productId } }} style={styles.link}>Ver histórico de preços</Link>}
      <Link href="/(tabs)/catalogo" style={styles.link}>Abrir catálogo</Link>
    </ScrollView>
  );
}

function ProductDetails({ product, offers }: { product: Product; offers: Offer[] }) {
  const price = product.lowestEligiblePrice;
  const bestOffer = price ? offers.find(offer => offer.id === price.offerId) : undefined;
  return (
    <>
      <Text accessibilityRole="header" style={styles.heading}>{product.name}</Text>
      <Text>Preços baseados em capturas periódicas. Atualizar consulta os dados disponíveis; não solicita uma nova captura em tempo real.</Text>
      {product.brand && <Text>{product.brand}</Text>}
      {Object.entries(product.variantAttributes).map(([attribute, value]) => (
        <Text key={attribute}>{attribute}: {value}</Text>
      ))}
      {price ? (
        <>
          <Text>Menor preço elegível {formatMoney(price.priceCents, price.currency)}</Text>
          <Text>Observado em {new Date(price.observedAt).toLocaleString('pt-BR')}</Text>
          <Text>Válido até {new Date(price.validUntil).toLocaleString('pt-BR')}</Text>
          {bestOffer && <Text>Menor oferta: {bestOffer.seller.name} · Fonte: {bestOffer.source.name} · Capturada em {new Date(bestOffer.latest.fetchedAt).toLocaleString('pt-BR')}</Text>}
        </>
      ) : <Text>Sem oferta elegível no momento.</Text>}
      <Link href={{ pathname: '/alertas/novo/[productId]', params: { productId: product.id } }} asChild>
        <AppButton label={`Monitorar ${product.name}`} />
      </Link>
      <Text accessibilityRole="header" style={styles.heading}>Ofertas equivalentes</Text>
      {offers.length ? offers.map(offer => <OfferDetails key={offer.id} offer={offer} />) : <Text>Nenhuma oferta encontrada.</Text>}
    </>
  );
}

function OfferDetails({ offer }: { offer: Offer }) {
  const observation = offer.latest;
  const url = validOfferUrl(observation.sourceUrl);
  const [linkError, setLinkError] = useState(false);
  return <>
    <Text accessibilityRole="header">{offer.seller.name}</Text>
    <Text>{formatOfferPrice(offer)}</Text>
    <Text>{observation.availability === 'in_stock' ? 'Disponível' : observation.availability === 'out_of_stock' ? 'Indisponível' : 'Disponibilidade desconhecida'}</Text>
    <Text>{offer.freshness === 'expired' || !offer.eligible ? 'Oferta fora da comparação' : 'Oferta elegível'}{offer.freshness === 'expired' ? ' — preço vencido' : ''}</Text>
    <Text>Origem: {offer.source.name}</Text>
    <Text>Capturado em {new Date(observation.fetchedAt).toLocaleString('pt-BR')}</Text>
    <Text>Preço observado em {new Date(observation.observedAt).toLocaleString('pt-BR')}</Text>
    <Text>Válida até {new Date(offer.validUntil).toLocaleString('pt-BR')}</Text>
    <Text>{observation.shipping.status === 'quoted' && observation.currency ? `Frete: ${formatMoney(observation.shipping.amountCents, observation.currency)} · Total: ${formatMoney(observation.shipping.totalCents, observation.currency)} · ${observation.shipping.deliveryScope}` : 'Frete não informado'}</Text>
    {url && <Button title={`Abrir oferta de ${offer.seller.name}`} onPress={() => { setLinkError(false); void Linking.openURL(url).catch(() => setLinkError(true)); }} />}
    {linkError && <Text accessibilityRole="alert">Não foi possível abrir a oferta.</Text>}
  </>;
}

const styles = StyleSheet.create({
  container: { gap: 12, padding: 24 },
  heading: { fontSize: 24, fontWeight: 'bold' },
  link: { textDecorationLine: 'underline' },
});
