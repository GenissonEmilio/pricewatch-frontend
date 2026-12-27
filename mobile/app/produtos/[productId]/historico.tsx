import { Link, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { priceWatchApi } from '@/api/app-client';
import { HttpError } from '@/api/client';
import type { Snapshot } from '@/api/contract.generated';
import { AppButton, AppCard, AppText, Badge, Chip, LabeledValue, Screen, ScreenState, uiColors } from '@/components/ui';
import { formatDateTime } from '@/features/formato';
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

  return <Screen title="Histórico de preços" back>
    <View style={styles.periods}>
      {periods.map(period => <Chip key={period} grow label={`${period} dias`} accessibilityLabel={`${period} dias${days === period ? ' selecionado' : ''}`}
        selected={days === period} onPress={() => setDays(period)} />)}
    </View>
    {!validId && <ScreenState kind="error" title="Identificador de produto inválido." />}
    {validId && !priceWatchApi && <ScreenState kind="error" title="Configure a API para consultar o histórico." />}
    {validId && priceWatchApi && !current && <ScreenState kind="loading" title="Carregando histórico…" />}
    {current && 'error' in current && <ScreenState kind="error" title={current.error} onRetry={() => setAttempt(value => value + 1)} />}
    {current && 'snapshots' in current && <>
      {current.snapshots.length
        ? groupHistory(current.snapshots).map(group => <OfferHistory key={`${group.offerId}:${group.currency}`} group={group} />)
        : <ScreenState kind="empty" title={`Nenhuma captura encontrada nos últimos ${days} dias.`} message="Tente um período maior." />}
      <AppButton label="Atualizar histórico" icon="refresh" size="small" variant="secondary" onPress={() => setAttempt(value => value + 1)} />
      <AppText variant="caption" style={styles.note}>Os preços vêm de capturas periódicas. Atualizar busca os dados já capturados.</AppText>
    </>}
    <Link href={{ pathname: '/produtos/[productId]', params: { productId } }} asChild>
      <AppButton label="Voltar ao produto" size="small" variant="ghost" />
    </Link>
  </Screen>;
}

const visibleCaptures = 4;

function OfferHistory({ group }: { group: ReturnType<typeof groupHistory>[number] }) {
  const [showAll, setShowAll] = useState(false);
  const { currency, snapshots } = group;
  const prices = chartPoints(snapshots).map(point => point.priceCents);
  const change = prices.length > 1 ? (prices[prices.length - 1] / prices[0] - 1) * 100 : 0;
  const captures = showAll ? snapshots : snapshots.slice(0, visibleCaptures);
  return <AppCard style={styles.group}>
    <View style={styles.groupTitle}>
      <View style={styles.grow}>
        <AppText variant="strong" accessibilityRole="header">{group.seller}</AppText>
        <AppText variant="caption">{group.source}{currency !== 'BRL' ? ` · moeda ${currency ?? 'não informada'}` : ''}</AppText>
      </View>
      {change !== 0 && <Badge
        label={`${change < 0 ? 'Caiu' : 'Subiu'} ${Math.abs(change).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`}
        tone={change < 0 ? 'lime' : 'warning'}
      />}
    </View>
    {currency && prices.length > 0 && <View style={styles.extremes}>
      <LabeledValue label="Menor no período" value={formatMoney(Math.min(...prices), currency)} />
      <LabeledValue label="Maior no período" value={formatMoney(Math.max(...prices), currency)} />
    </View>}
    <HistoryChart snapshots={snapshots} />
    <View>
      {captures.map(({ id, observation }) => <View key={id} style={styles.capture}>
        <AppText variant="caption" style={styles.grow}>Capturado em {formatDateTime(observation.fetchedAt)}</AppText>
        <AppText variant="strong">{observation.priceCents === null || !observation.currency
          ? 'Preço indisponível' : formatMoney(observation.priceCents, observation.currency)}</AppText>
      </View>)}
    </View>
    {snapshots.length > visibleCaptures && <AppButton
      label={showAll ? 'Mostrar menos' : `Ver as ${snapshots.length} capturas`}
      size="small" variant="secondary" onPress={() => setShowAll(value => !value)}
    />}
  </AppCard>;
}

const styles = StyleSheet.create({
  periods: { flexDirection: 'row', padding: 4, gap: 4, borderRadius: 28, backgroundColor: uiColors.surface },
  group: { gap: 16 },
  groupTitle: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  grow: { flex: 1 },
  extremes: { flexDirection: 'row', gap: 12 },
  capture: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44, borderTopWidth: 1, borderColor: uiColors.line },
  note: { textAlign: 'center' },
});
