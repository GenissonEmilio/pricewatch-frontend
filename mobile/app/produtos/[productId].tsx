import { Link, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Button, ScrollView, StyleSheet } from 'react-native';

import { priceWatchApi } from '@/api/app-client';
import { HttpError } from '@/api/client';
import type { Product } from '@/api/contract.generated';
import { Text } from '@/components/Themed';
import { isProductId } from '@/features/push/product-id';

type ProductResult = { id: string; product: Product } | { id: string; message: string };
const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export default function ProductScreen() {
  const { productId } = useLocalSearchParams<{ productId: string }>();
  const [result, setResult] = useState<ProductResult>();
  const [attempt, setAttempt] = useState(0);
  const validId = isProductId(productId);
  const current = result?.id === productId ? result : undefined;

  useEffect(() => {
    if (!validId || !priceWatchApi) return;
    const controller = new AbortController();
    void priceWatchApi.call('getProduct', { path: { id: productId }, signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setResult({ id: productId, product: data });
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
      {current && 'product' in current && <ProductDetails product={current.product} />}
      <Link href="/(tabs)/catalogo" style={styles.link}>Abrir catálogo</Link>
    </ScrollView>
  );
}

function ProductDetails({ product }: { product: Product }) {
  const price = product.lowestEligiblePrice;
  return (
    <>
      <Text accessibilityRole="header" style={styles.heading}>{product.name}</Text>
      {product.brand && <Text>{product.brand}</Text>}
      {Object.entries(product.variantAttributes).map(([attribute, value]) => (
        <Text key={attribute}>{attribute}: {value}</Text>
      ))}
      {price ? (
        <>
          <Text>Menor preço elegível {currency.format(price.priceCents / 100)}</Text>
          <Text>Observado em {new Date(price.observedAt).toLocaleString('pt-BR')}</Text>
        </>
      ) : <Text>Sem oferta elegível no momento.</Text>}
    </>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12, padding: 24 },
  heading: { fontSize: 24, fontWeight: 'bold' },
  link: { textDecorationLine: 'underline' },
});
