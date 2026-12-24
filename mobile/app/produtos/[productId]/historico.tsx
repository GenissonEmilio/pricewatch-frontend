import { Link, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { priceWatchApi } from '@/api/app-client';
import { HttpError } from '@/api/client';
import type { Snapshot } from '@/api/contract.generated';
import { Text } from '@/components/Themed';
import { AppButton } from '@/components/ui';
import { formatMoney } from '@/features/produto/ofertas';
import { HistoryChart } from '@/features/produto/HistoryChart';
import { groupHistory, loadPriceHistory, type HistoryDays } from '@/features/produto/historico';
import { isProductId } from '@/features/push/product-id';

type Result = { key: string; snapshots: Snapshot[] } | { key: string; error: string };
const periods: HistoryDays[] = [30, 60, 90];

export default function PriceHistoryScreen() {
  const { productId } = useLocalSearchParams<{ productId: string }>();
  const [days, setDays] = useState<HistoryDays>(30);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result>();
  const validId = isProductId(productId);
  const key = `${productId}:${days}:${attempt}`;
  const current = result?.key === key ? result : undefined;

  useEffect(() => {
    if (!validId || !priceWatchApi) return;
    const controller = new AbortController();
    void loadPriceHistory(priceWatchApi, productId, days, controller.signal)
      .then(snapshots => { if (!controller.signal.aborted) setResult({ key, snapshots }); })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setResult({ key, error: error instanceof HttpError && error.status === 404
          ? 'Produto não encontrado.' : 'Falha ao consultar o histórico.' });
      });
    return () => controller.abort();
  }, [productId, days, attempt, key, validId]);

  return <ScrollView contentContainerStyle={styles.container}>
    <Text accessibilityRole="header" style={styles.heading}>Histórico de preços</Text>
    <Text>Histórico de capturas periódicas. Atualizar consulta os dados disponíveis; não solicita nova captura em tempo real.</Text>
    <View style={styles.periods}>
      {periods.map(period => <AppButton key={period} label={`${period} dias${days === period ? ' selecionado' : ''}`}
        accessibilityState={{ selected: days === period }} variant={days === period ? 'primary' : 'secondary'}
        onPress={() => setDays(period)} />)}
    </View>
    {!validId && <Text accessibilityRole="alert">Identificador de produto inválido.</Text>}
    {validId && !priceWatchApi && <Text accessibilityRole="alert">Configure a API para consultar o histórico.</Text>}
    {validId && priceWatchApi && !current && <ActivityIndicator accessibilityLabel="Carregando histórico" />}
    {current && 'error' in current && <>
      <Text accessibilityRole="alert">{current.error}</Text>
      <AppButton label="Tentar novamente" onPress={() => setAttempt(value => value + 1)} />
    </>}
    {current && 'snapshots' in current && (current.snapshots.length
      ? groupHistory(current.snapshots).map(group => <View key={`${group.offerId}:${group.currency}`} style={styles.group}>
        <Text accessibilityRole="header" style={styles.groupHeading}>{group.seller} · {group.source}</Text>
        <Text>Oferta {group.offerId}</Text>
        <Text>Moeda: {group.currency ?? 'não informada'}</Text>
        <HistoryChart snapshots={group.snapshots} />
        {group.snapshots.map(snapshot => <View key={snapshot.id} style={styles.capture}>
          <Text>{new Date(snapshot.observation.observedAt).toLocaleString('pt-BR')} · {snapshot.observation.priceCents === null || !snapshot.observation.currency
            ? 'Preço indisponível' : formatMoney(snapshot.observation.priceCents, snapshot.observation.currency)}</Text>
          <Text>Loja: {snapshot.seller.name} · Origem: {snapshot.source.name}</Text>
          <Text>Capturada em {new Date(snapshot.observation.fetchedAt).toLocaleString('pt-BR')}</Text>
        </View>)}
      </View>)
      : <Text>Nenhuma captura encontrada nos últimos {days} dias.</Text>)}
    {current && 'snapshots' in current && <AppButton label="Atualizar histórico" onPress={() => setAttempt(value => value + 1)} />}
    <Link href={{ pathname: '/produtos/[productId]', params: { productId } }} style={styles.link}>Voltar ao produto</Link>
  </ScrollView>;
}

const styles = StyleSheet.create({
  container: { gap: 16, padding: 24 },
  heading: { fontSize: 24, fontWeight: 'bold' },
  periods: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  group: { gap: 10, padding: 12, borderWidth: 1, borderColor: '#888', borderRadius: 8 },
  groupHeading: { fontSize: 18, fontWeight: 'bold' },
  capture: { borderTopWidth: 1, borderColor: '#aaa', paddingTop: 8 },
  link: { textDecorationLine: 'underline' },
});
