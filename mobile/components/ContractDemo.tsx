import { useEffect, useRef, useState } from 'react';
import { Button, StyleSheet } from 'react-native';

import { apiClient, mockApi, priceWatchApi } from '@/api/app-client';
import { HttpError } from '@/api/client';
import type { MockScenario } from '@/mocks/fixtures';
import { Text, View } from './Themed';

export function ContractDemo() {
  const [message, setMessage] = useState('Escolha um cenário de desenvolvimento.');
  const [loading, setLoading] = useState(false);
  const request = useRef<AbortController | undefined>(undefined);
  useEffect(() => () => request.current?.abort(), []);

  async function run(action: (signal: AbortSignal) => Promise<string>) {
    if (request.current || !mockApi) return;
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setMessage('Consultando dados simulados…');
    try {
      const result = await action(controller.signal);
      if (!controller.signal.aborted) setMessage(result);
    } catch (error) {
      if (!controller.signal.aborted) {
        setMessage(error instanceof HttpError ? `Falha simulada: ${error.code}. Tente novamente.` : 'Falha de rede simulada. Tente novamente.');
      }
    } finally {
      request.current = undefined;
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  function catalog(scenario: MockScenario, fail = false) {
    return run(async (signal) => {
      mockApi!.reset(scenario);
      apiClient!.setSession();
      if (fail) mockApi!.failNext();
      const products = await priceWatchApi!.call('listProducts', { signal });
      if (!products.data.length) return 'Nenhum produto encontrado.';
      const offers = await priceWatchApi!.call('listProductOffers', { path: { id: products.data[0].id }, signal });
      return products.data.map((product) => `${product.name}: ${product.lowestEligiblePrice
        ? (product.lowestEligiblePrice.priceCents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
        : 'sem preço elegível'}`).join('\n') + '\n' + offers.data.map((offer) =>
        `${offer.seller.name}: ${offer.latest.availability === 'out_of_stock' ? 'indisponível' : offer.freshness === 'expired' ? 'preço vencido' : offer.eligible ? 'oferta elegível' : 'fora da comparação'}`).join('\n');
    });
  }

  function mutations() {
    return run(async (signal) => {
      mockApi!.reset();
      apiClient!.setSession();
      await priceWatchApi!.login(mockApi!.credentials, signal);
      const products = await priceWatchApi!.call('listProducts', { signal });
      const created = await priceWatchApi!.call('createAlert', { body: { productId: products.data[1].id, targetPriceCents: 199900 }, signal });
      await priceWatchApi!.call('updateAlert', { path: { id: created.data.id }, body: { status: 'paused' }, signal });
      const saved = await priceWatchApi!.call('getAlert', { path: { id: created.data.id }, signal });
      const list = await priceWatchApi!.call('listNotifications', { query: { read: false }, signal });
      await priceWatchApi!.call('markNotificationRead', { path: { id: list.data[0].id }, signal });
      const unread = await priceWatchApi!.call('listNotifications', { query: { read: false }, signal });
      await priceWatchApi!.call('deleteAlert', { path: { id: created.data.id }, signal });
      await priceWatchApi!.logout(signal);
      return `Alerta criado, consultado como ${saved.data.status === 'paused' ? 'pausado' : 'ativo'} e excluído.\nNotificações não lidas: ${unread.meta.total}. Sessão encerrada.`;
    });
  }

  return (
    <View style={styles.container}>
      <Text accessibilityRole="header">Cenários do contrato — dados simulados</Text>
      <Text accessibilityLiveRegion="polite">{message}</Text>
      <Button title="Consultar produtos" disabled={loading} onPress={() => void catalog('default')} />
      <Button title="Lista vazia" disabled={loading} onPress={() => void catalog('empty')} />
      <Button title="Sem estoque" disabled={loading} onPress={() => void catalog('unavailable')} />
      <Button title="Preço vencido" disabled={loading} onPress={() => void catalog('expired')} />
      <Button title="Falha no catálogo" disabled={loading} onPress={() => void catalog('default', true)} />
      <Button title="Testar sessão, alerta e leitura" disabled={loading} onPress={() => void mutations()} />
    </View>
  );
}

const styles = StyleSheet.create({ container: { alignSelf: 'stretch', gap: 8, paddingTop: 24 } });
