import { Link } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Button, ScrollView, StyleSheet } from 'react-native';

import { apiClient, isMockApi, priceWatchApi, simulateNextApiFailure } from '@/api/app-client';
import type { ProductList } from '@/api/contract.generated';
import { ContractDemo } from '@/components/ContractDemo';
import { Text, View } from '@/components/Themed';
import { AppButton, ScreenState } from '@/components/ui';
import { apiConfig } from '@/config/api';

export default function CatalogoScreen() {
  const [message, setMessage] = useState('Consulte a API de teste.');
  const [loading, setLoading] = useState(false);
  const activeRequest = useRef<AbortController | undefined>(undefined);

  useEffect(() => () => activeRequest.current?.abort(), []);

  async function checkHealth(simulateFailure = false) {
    if (!apiClient || activeRequest.current) return;

    const controller = new AbortController();
    activeRequest.current = controller;

    if (simulateFailure) simulateNextApiFailure();

    setLoading(true);
    setMessage('Consultando…');

    try {
      await apiClient.getHealth(controller.signal);
      if (!controller.signal.aborted) setMessage('API de teste respondeu com sucesso.');
    } catch {
      if (!controller.signal.aborted) {
        setMessage('Falha ao consultar a API de teste. Tente novamente.');
      }
    } finally {
      activeRequest.current = undefined;
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Catálogo</Text>

      <Text style={styles.description}>
        Encontre produtos e consulte ofertas.
      </Text>

      {!isMockApi && apiConfig.status === 'invalid' && (
        <Text accessibilityRole="alert">A URL da API é inválida.</Text>
      )}

      <AlertProducts />

      {isMockApi && (
        <View style={styles.demo}>
          <Text accessibilityRole="header">API simulada</Text>
          <Text accessibilityLiveRegion="polite">{message}</Text>
          <Button title="Consultar API" disabled={loading} onPress={() => void checkHealth()} />
          <Button title="Simular falha" disabled={loading} onPress={() => void checkHealth(true)} />
        </View>
      )}
      {isMockApi && <ContractDemo />}
    </ScrollView>
  );
}

function AlertProducts() {
  const [products, setProducts] = useState<ProductList>();
  const [loading, setLoading] = useState(false);
  const [failedPage, setFailedPage] = useState<number>();
  const request = useRef<AbortController | undefined>(undefined);

  useEffect(() => () => request.current?.abort(), []);

  async function load(page: number) {
    if (!priceWatchApi || request.current) return;

    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setFailedPage(undefined);

    try {
      const result = await priceWatchApi.call('listProducts', {
        query: { page, pageSize: 20 },
        signal: controller.signal,
      });
      if (!controller.signal.aborted) setProducts(result);
    } catch {
      if (!controller.signal.aborted) setFailedPage(page);
    } finally {
      if (request.current === controller) request.current = undefined;
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  if (!priceWatchApi) return null;

  return (
    <View style={styles.products}>
      {loading ? (
        <ScreenState kind="loading" title="Carregando produtos…" />
      ) : failedPage !== undefined ? (
        <ScreenState
          kind="error"
          title="Falha ao carregar produtos"
          onRetry={() => void load(failedPage)}
        />
      ) : !products ? (
        <AppButton label="Escolher produto para alerta" onPress={() => void load(1)} />
      ) : products.data.length === 0 ? (
        <ScreenState kind="empty" title="Nenhum produto disponível" />
      ) : (
        <>
          <Text accessibilityRole="header">Escolha o produto do alerta</Text>
          {products.data.map((product) => (
            <Link
              key={product.id}
              href={{ pathname: '/alertas/novo/[productId]', params: { productId: product.id } }}
              asChild
            >
              <AppButton label={product.name} variant="secondary" />
            </Link>
          ))}
          {products.meta.page > 1 && (
            <AppButton label="Página anterior" onPress={() => void load(products.meta.page - 1)} />
          )}
          {products.meta.page * products.meta.pageSize < products.meta.total && (
            <AppButton label="Próxima página" onPress={() => void load(products.meta.page + 1)} />
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  description: {
    fontSize: 16,
    textAlign: 'center',
  },
  products: { alignSelf: 'stretch', gap: 8, marginTop: 24 },
  demo: {
    alignSelf: 'stretch',
    paddingTop: 24,
    gap: 8,
  },
});