import { Link, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { apiClient, isMockApi, mockApi, priceWatchApi, simulateNextApiFailure } from '@/api/app-client';
import { SessionRequiredError } from '@/api/client';
import type { Alert } from '@/api/contract.generated';
import { AppButton, AppCard, AppText, Badge, ConfirmDialog, IconButton, illustrations, LabeledValue, MockTools, Screen, ScreenState, uiColors } from '@/components/ui';
import { formatDateTime } from '@/features/formato';
import {
  loadMonitoring,
  selectCurrentOffer,
  selectLastCapture,
  type AlertGroup,
  type MonitoringData,
} from '@/features/monitoramento/monitoramento';
import { ProductImage } from '@/features/produto/ProductImage';

type HomeState =
  | { kind: 'signed-out' }
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'ready'; data: MonitoringData };

type AlertAction =
  | { kind: 'status'; alert: Alert }
  | { kind: 'delete'; id: string };

type DeleteTarget = { id: string; productName?: string };

const currency = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

export default function MonitoramentoScreen() {
  const [state, setState] = useState<HomeState>(() => ({
    kind: apiClient?.getSession() ? 'loading' : 'signed-out',
  }));
  const [now, setNow] = useState(Date.now);
  const [pendingAlertId, setPendingAlertId] = useState<string>();
  const [actionError, setActionError] = useState<string>();
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget>();
  const [simulateActionFailure, setSimulateActionFailure] = useState(false);
  const activeRequest = useRef<AbortController | undefined>(undefined);
  const activeMutation = useRef<AbortController | undefined>(undefined);

  const load = useCallback(async () => {
    activeRequest.current?.abort();
    if (!priceWatchApi || !apiClient?.getSession()) {
      setState({ kind: 'signed-out' });
      return;
    }

    const controller = new AbortController();
    activeRequest.current = controller;
    setState({ kind: 'loading' });

    try {
      const data = await loadMonitoring(priceWatchApi, controller.signal);
      if (!controller.signal.aborted) {
        setNow(Date.now());
        setState({ kind: 'ready', data });
      }
    } catch (error) {
      if (controller.signal.aborted) return;

      controller.abort();
      setState({
        kind: error instanceof SessionRequiredError || !apiClient.getSession()
          ? 'signed-out'
          : 'error',
      });
    } finally {
      if (activeRequest.current === controller) activeRequest.current = undefined;
    }
  }, []);

  useFocusEffect(useCallback(() => {
    setActionError(undefined);
    void load();
    return () => {
      activeRequest.current?.abort();
      activeMutation.current?.abort();
      activeMutation.current = undefined;
      setPendingAlertId(undefined);
      setDeleteTarget(undefined);
    };
  }, [load]));

  useEffect(() => {
    if (isMockApi || state.kind !== 'ready') return;

    let nextExpiry = Infinity;
    for (const { offers } of state.data.products.values()) {
      for (const offer of offers) {
        const expiry = Date.parse(offer.validUntil);
        if (expiry > now) nextExpiry = Math.min(nextExpiry, expiry);
      }
    }

    if (!Number.isFinite(nextExpiry)) return;
    const delay = Math.max(1, Math.min(nextExpiry - Date.now(), 2_147_483_647));
    const timer = setTimeout(() => setNow(Date.now()), delay);
    return () => clearTimeout(timer);
  }, [now, state]);

  async function runAction(action: AlertAction) {
    if (!priceWatchApi || activeMutation.current) return;

    const controller = new AbortController();
    const path = { id: action.kind === 'delete' ? action.id : action.alert.id };
    activeMutation.current = controller;
    setPendingAlertId(path.id);
    setActionError(undefined);

    try {
      if (isMockApi && simulateActionFailure) {
        setSimulateActionFailure(false);
        simulateNextApiFailure();
      }

      if (action.kind === 'delete') {
        await priceWatchApi.call('deleteAlert', { path, signal: controller.signal });
      } else {
        const status = action.alert.status === 'active' ? 'paused' : 'active';
        await priceWatchApi.call('updateAlert', {
          path,
          body: { status },
          signal: controller.signal,
        });
      }

      if (!controller.signal.aborted) {
        if (action.kind === 'delete') setDeleteTarget(undefined);
        await load();
      }
    } catch (error) {
      if (controller.signal.aborted) return;
      if (action.kind === 'delete') setDeleteTarget(undefined);

      if (error instanceof SessionRequiredError || !apiClient?.getSession()) {
        await load();
      } else {
        setActionError(action.kind === 'delete'
          ? 'Não foi possível excluir o alerta. Tente novamente.'
          : 'Não foi possível alterar o estado do alerta. Tente novamente.');
      }
    } finally {
      if (activeMutation.current === controller) {
        activeMutation.current = undefined;
        setPendingAlertId(undefined);
      }
    }
  }

  return (
    <Screen
      title="Meus alertas"
      actions={state.kind !== 'signed-out' && (
        <Link href="/conta" asChild><IconButton icon="account" label="Minha conta" /></Link>
      )}
    >
      {state.kind === 'signed-out' && (
        <>
          <ScreenState kind="empty" illustration="tag" title="Entre para acompanhar seus alertas de preço." message="Você diz quanto quer pagar e recebe um aviso quando o preço chegar lá." />
          <Link href="/login" asChild>
            <AppButton label="Entrar" />
          </Link>
          <Link href="/cadastro" asChild>
            <AppButton label="Criar conta" variant="secondary" />
          </Link>
        </>
      )}

      {state.kind === 'loading' && (
        <ScreenState kind="loading" title="Carregando alertas…" />
      )}
      {state.kind === 'error' && (
        <ScreenState
          kind="error"
          title="Não foi possível carregar os alertas"
          onRetry={() => void load()}
        />
      )}
      {state.kind === 'ready' && (
        <>
          <Summary data={state.data} now={isMockApi ? undefined : now} />
          {actionError && <ScreenState kind="error" title={actionError} />}
          {state.data.active.total + state.data.paused.total === 0 && <>
            <ScreenState kind="empty" illustration="bell" title="Você ainda não tem alertas" message="Abra um produto e escolha quanto quer pagar por ele." />
            <Link href="/(tabs)/catalogo" asChild><AppButton label="Ver produtos" /></Link>
          </>}
          <AlertSection
            title="Alertas ativos"
            group={state.data.active}
            products={state.data.products}
            now={isMockApi ? undefined : now}
            pendingAlertId={pendingAlertId}
            onToggle={(alert) => void runAction({ kind: 'status', alert })}
            onDelete={setDeleteTarget}
          />
          <AlertSection
            title="Alertas pausados"
            group={state.data.paused}
            products={state.data.products}
            now={isMockApi ? undefined : now}
            pendingAlertId={pendingAlertId}
            onToggle={(alert) => void runAction({ kind: 'status', alert })}
            onDelete={setDeleteTarget}
          />
          {isMockApi && (
            <MockTools>
              <AppButton
                label={simulateActionFailure ? 'Desmarcar falha na próxima ação' : 'Simular falha na próxima ação'}
                size="small"
                variant="ghost"
                disabled={pendingAlertId !== undefined}
                onPress={() => setSimulateActionFailure((value) => !value)}
              />
              <AppButton
                label="Simular preço vencido"
                size="small"
                variant="ghost"
                disabled={pendingAlertId !== undefined}
                onPress={() => {
                  mockApi?.advanceTime(24 * 60 * 60 * 1000);
                  void load();
                }}
              />
              <AppButton
                label="Simular falha na consulta"
                size="small"
                variant="ghost"
                disabled={pendingAlertId !== undefined}
                onPress={() => {
                  simulateNextApiFailure();
                  void load();
                }}
              />
            </MockTools>
          )}
        </>
      )}
      {deleteTarget && (
        <ConfirmDialog
          visible
          title="Excluir alerta?"
          message={deleteTarget.productName
            ? `Você deixará de acompanhar o preço de ${deleteTarget.productName}.`
            : 'Você deixará de acompanhar o preço deste produto.'}
          confirmLabel="Confirmar exclusão"
          destructive
          loading={pendingAlertId !== undefined}
          onCancel={() => {
            if (!activeMutation.current) setDeleteTarget(undefined);
          }}
          onConfirm={() => void runAction({ kind: 'delete', id: deleteTarget.id })}
        />
      )}
    </Screen>
  );
}

function Summary({ data, now }: { data: MonitoringData; now?: number }) {
  const reached = [...data.active.items, ...data.paused.items].filter((alert) => {
    const current = selectCurrentOffer(data.products.get(alert.productId)?.offers ?? [], now);
    return current !== undefined && current.priceCents <= alert.targetPriceCents;
  }).length;
  if (data.active.total + data.paused.total === 0) return null;

  return (
    <View style={styles.summary}>
      <View style={styles.summaryText}>
        <AppText variant="display" color={uiColors.lime}>{reached} na meta</AppText>
        <AppText color={uiColors.mutedOnInk}>
          {data.active.total} {data.active.total === 1 ? 'ativo' : 'ativos'} · {data.paused.total} {data.paused.total === 1 ? 'pausado' : 'pausados'}
        </AppText>
      </View>
      <Image source={illustrations.tag} style={styles.summaryImage} accessible={false} />
    </View>
  );
}

type AlertSectionProps = {
  title: string;
  group: AlertGroup;
  products: MonitoringData['products'];
  now?: number;
  pendingAlertId?: string;
  onToggle: (alert: Alert) => void;
  onDelete: (target: DeleteTarget) => void;
};

function AlertSection({ title, group, products, ...cardProps }: AlertSectionProps) {
  if (group.total === 0) return null;

  return (
    <View style={styles.section}>
      <AppText variant="heading" accessibilityRole="header">{title} ({group.total})</AppText>
      {group.items.map((alert) => (
        <AlertCard key={alert.id} alert={alert} product={products.get(alert.productId)} {...cardProps} />
      ))}
    </View>
  );
}

type AlertCardProps = Omit<AlertSectionProps, 'title' | 'group' | 'products'> & {
  alert: Alert;
  product: ReturnType<MonitoringData['products']['get']>;
};

function AlertCard({ alert, product, now, pendingAlertId, onToggle, onDelete }: AlertCardProps) {
  const offers = product?.offers ?? [];
  const current = selectCurrentOffer(offers, now);
  const capture = current?.offer ?? selectLastCapture(offers);
  const active = alert.status === 'active';
  const busy = pendingAlertId !== undefined;

  return (
    <AppCard style={styles.card}>
      <View style={styles.cardTitle}>
        <ProductImage name={product?.name} style={[styles.thumb, !active && styles.pausedThumb]} />
        <View style={styles.cardText}>
          <AppText variant="heading" accessibilityRole="header" numberOfLines={2}>{product?.name ?? 'Produto indisponível'}</AppText>
          {capture && (
            <AppText variant="caption">
              {current ? capture.seller.name : `Última captura em ${capture.seller.name}`} · {formatDateTime(capture.latest.fetchedAt)}
            </AppText>
          )}
        </View>
      </View>
      <View style={styles.row}>
        <LabeledValue label="Preço-alvo" value={currency.format(alert.targetPriceCents / 100)} color={uiColors.accent} />
        {current && <LabeledValue label="Melhor preço agora" value={currency.format(current.priceCents / 100)} />}
      </View>
      {current
        ? <TargetProgress priceCents={current.priceCents} targetCents={alert.targetPriceCents} />
        : <Badge label="Sem preço válido no momento" tone="neutral" />}
      <View style={styles.actions}>
        <Link href={{ pathname: '/alertas/editar/[alertId]', params: { alertId: alert.id } }} asChild>
          <AppButton
            label="Editar"
            accessibilityLabel="Editar alerta"
            icon="edit"
            size="small"
            variant="secondary"
            style={styles.action}
            disabled={busy}
          />
        </Link>
        <AppButton
          label={active ? 'Pausar' : 'Reativar'}
          accessibilityLabel={active ? 'Pausar alerta' : 'Reativar alerta'}
          icon={active ? 'pause' : 'play'}
          size="small"
          variant="secondary"
          style={styles.action}
          loading={pendingAlertId === alert.id}
          disabled={busy}
          onPress={() => onToggle(alert)}
        />
        <IconButton
          icon="delete"
          label="Excluir alerta"
          variant="danger"
          disabled={busy}
          onPress={() => onDelete({ id: alert.id, productName: product?.name })}
        />
      </View>
    </AppCard>
  );
}

// A barra enche conforme o preço atual se aproxima do alvo.
function TargetProgress({ priceCents, targetCents }: { priceCents: number; targetCents: number }) {
  const reached = priceCents <= targetCents;
  const percent = reached ? 100 : (targetCents / priceCents) * 100;

  return (
    <View style={styles.progress}>
      <View style={styles.track}>
        <View style={[styles.bar, reached && styles.barReached, { width: `${percent}%` }]} />
      </View>
      {reached
        ? <Badge label="Meta atingida" tone="lime" />
        : <AppText variant="caption">Faltam {currency.format((priceCents - targetCents) / 100)} para a meta</AppText>}
    </View>
  );
}

const styles = StyleSheet.create({
  summary: { flexDirection: 'row', alignItems: 'center', backgroundColor: uiColors.ink, borderRadius: 28, paddingLeft: 22, paddingRight: 14, overflow: 'hidden' },
  summaryText: { flex: 1, gap: 2, paddingVertical: 22 },
  summaryImage: { width: 112, height: 112 },
  section: { gap: 14, marginTop: 4 },
  card: { gap: 16 },
  cardTitle: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  cardText: { flex: 1, gap: 2 },
  thumb: { width: 68, height: 68, borderRadius: 20 },
  pausedThumb: { opacity: 0.55 },
  row: { flexDirection: 'row', gap: 12 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  action: { flex: 1, paddingHorizontal: 8 },
  progress: { gap: 8 },
  track: { height: 8, borderRadius: 4, backgroundColor: uiColors.accentSoft, overflow: 'hidden' },
  bar: { height: 8, borderRadius: 4, backgroundColor: uiColors.accent },
  barReached: { backgroundColor: uiColors.success },
});
