import { Link, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { priceWatchApi } from '@/api/app-client';
import { HttpError } from '@/api/client';
import type { Snapshot } from '@/api/contract.generated';
import { Text } from '@/components/Themed';
import { AppButton, AppCard, Chip, InfoBox, Screen, ScreenState, uiColors } from '@/components/ui';
import { formatMoney } from '@/features/produto/ofertas';
import { HistoryChart } from '@/features/produto/HistoryChart';
import { chartPoints, groupHistory, loadPriceHistory, type HistoryDays } from '@/features/produto/historico';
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

  return <Screen title="Histórico de preços" subtitle="Capturas por loja" back>
    <View style={styles.periods}>
      {periods.map(period => <Chip key={period} label={`${period} dias`} accessibilityLabel={`${period} dias${days === period ? ' selecionado' : ''}`}
        selected={days === period} onPress={() => setDays(period)} />)}
    </View>
    {!validId && <ScreenState kind="error" title="Identificador de produto inválido." />}
    {validId && !priceWatchApi && <ScreenState kind="error" title="Configure a API para consultar o histórico." />}
    {validId && priceWatchApi && !current && <ScreenState kind="loading" title="Carregando histórico…" />}
    {current && 'error' in current && <ScreenState kind="error" title={current.error} onRetry={() => setAttempt(value => value + 1)} />}
    {current && 'snapshots' in current && <>
      {current.snapshots.length
        ? groupHistory(current.snapshots).map(group => <OfferHistory key={`${group.offerId}:${group.currency}`} group={group} />)
        : <ScreenState kind="empty" title={`Nenhuma captura encontrada nos últimos ${days} dias.`} />}
      <Text style={styles.caption}>Histórico de capturas periódicas. Atualizar consulta os dados disponíveis; não solicita nova captura em tempo real.</Text>
      <AppButton label="Atualizar histórico" icon="refresh" variant="secondary" onPress={() => setAttempt(value => value + 1)} />
    </>}
    <Link href={{ pathname: '/produtos/[productId]', params: { productId } }} asChild>
      <AppButton label="Voltar ao produto" variant="secondary" />
    </Link>
  </Screen>;
}

function OfferHistory({ group }: { group: ReturnType<typeof groupHistory>[number] }) {
  const { currency } = group;
  const prices = chartPoints(group.snapshots).map(point => point.priceCents);
  return <AppCard style={styles.group}>
    <View>
      <Text accessibilityRole="header" style={styles.groupHeading}>{group.seller} · {group.source}</Text>
      <Text style={styles.caption} numberOfLines={1} ellipsizeMode="middle">Oferta {group.offerId}</Text>
      {currency !== 'BRL' && <Text style={styles.caption}>Moeda: {currency ?? 'não informada'}</Text>}
    </View>
    {currency && prices.length > 0 && <View style={styles.extremes}>
      <InfoBox label="Menor no período" value={formatMoney(Math.min(...prices), currency)} color={uiColors.success} />
      <InfoBox label="Maior no período" value={formatMoney(Math.max(...prices), currency)} color={uiColors.warning} />
    </View>}
    <HistoryChart snapshots={group.snapshots} />
    {group.snapshots.map(({ id, observation }) => <View key={id} style={styles.capture}>
      <View style={styles.captureDates}>
        <Text>{formatDate(observation.observedAt)}</Text>
        <Text style={styles.caption}>Capturada em {formatDate(observation.fetchedAt)}</Text>
      </View>
      <Text style={styles.capturePrice}>{observation.priceCents === null || !observation.currency
        ? 'Preço indisponível' : formatMoney(observation.priceCents, observation.currency)}</Text>
    </View>)}
  </AppCard>;
}

function formatDate(value: string) {
  return new Date(value).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

const styles = StyleSheet.create({
  periods: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  group: { gap: 14 },
  groupHeading: { fontSize: 16, fontWeight: '700' },
  caption: { color: uiColors.muted, fontSize: 13, lineHeight: 19 },
  extremes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  capture: { flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, borderColor: uiColors.border, paddingTop: 12 },
  captureDates: { flex: 1 },
  capturePrice: { fontSize: 16, fontWeight: '700' },
});
