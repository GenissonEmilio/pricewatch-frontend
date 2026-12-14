import { Link, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { apiClient, isMockApi, mockApi, priceWatchApi, simulateNextApiFailure } from '@/api/app-client';
import { SessionRequiredError } from '@/api/client';
import type { Alert } from '@/api/contract.generated';
import { Text, View } from '@/components/Themed';
import { AppButton, AppCard, ConfirmDialog, ScreenState, uiColors } from '@/components/ui';
import {
  loadMonitoring,
  selectCurrentOffer,
  selectLastCapture,
  type AlertGroup,
  type MonitoringData,
} from '@/features/monitoramento/monitoramento';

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
const captureDate = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short',
  timeStyle: 'short',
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
    <ScrollView contentContainerStyle={styles.content}>
      <Text accessibilityRole="header" style={styles.title}>Monitoramento</Text>
      {isMockApi && <Text>Modo simulado</Text>}

      {state.kind === 'signed-out' ? (
        <>
          <Text>Entre para acompanhar seus alertas de preço.</Text>
          <Link href="/login" asChild>
            <AppButton label="Entrar" />
          </Link>
          <Link href="/cadastro" asChild>
            <AppButton label="Criar conta" variant="secondary" />
          </Link>
        </>
      ) : (
        <Link href="/conta" asChild>
          <AppButton label="Minha conta" variant="secondary" />
        </Link>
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
          {actionError && <ScreenState kind="error" title={actionError} />}
          <AlertSection
            title="Alertas ativos"
            group={state.data.active}
            products={state.data.products}
            statusLabel="Ativo"
            now={isMockApi ? undefined : now}
            pendingAlertId={pendingAlertId}
            onToggle={(alert) => void runAction({ kind: 'status', alert })}
            onDelete={setDeleteTarget}
          />
          <AlertSection
            title="Alertas pausados"
            group={state.data.paused}
            products={state.data.products}
            statusLabel="Pausado"
            now={isMockApi ? undefined : now}
            pendingAlertId={pendingAlertId}
            onToggle={(alert) => void runAction({ kind: 'status', alert })}
            onDelete={setDeleteTarget}
          />
          {isMockApi && (
            <>
              <AppButton
                label={simulateActionFailure ? 'Desmarcar falha na próxima ação' : 'Simular falha na próxima ação'}
                variant="secondary"
                disabled={pendingAlertId !== undefined}
                onPress={() => setSimulateActionFailure((value) => !value)}
              />
              <AppButton
                label="Simular preço vencido"
                variant="secondary"
                disabled={pendingAlertId !== undefined}
                onPress={() => {
                  mockApi?.advanceTime(24 * 60 * 60 * 1000);
                  void load();
                }}
              />
              <AppButton
                label="Simular falha na consulta"
                variant="secondary"
                disabled={pendingAlertId !== undefined}
                onPress={() => {
                  simulateNextApiFailure();
                  void load();
                }}
              />
            </>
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
    </ScrollView>
  );
}

function AlertSection({
  title,
  group,
  products,
  statusLabel,
  now,
  pendingAlertId,
  onToggle,
  onDelete,
}: {
  title: string;
  group: AlertGroup;
  products: MonitoringData['products'];
  statusLabel: string;
  now?: number;
  pendingAlertId?: string;
  onToggle: (alert: Alert) => void;
  onDelete: (target: DeleteTarget) => void;
}) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.heading}>
        {title} ({group.total})
      </Text>
      {group.items.length === 0 ? (
        <ScreenState kind="empty" title="Nenhum alerta neste estado" />
      ) : (
        group.items.map((alert) => {
          const product = products.get(alert.productId);
          const offers = product?.offers ?? [];
          const current = selectCurrentOffer(offers, now);
          const capture = current?.offer ?? selectLastCapture(offers);

          return (
            <AppCard key={alert.id} style={styles.card}>
              <Text accessibilityRole="header" style={styles.productName}>
                {product?.name ?? 'Produto indisponível'}
              </Text>
              <Text style={styles.cardText}>{statusLabel}</Text>
              <Text style={styles.cardText}>
                Preço-alvo {currency.format(alert.targetPriceCents / 100)}
              </Text>
              <Text style={styles.cardText}>
                {current
                  ? `Menor oferta elegível ${currency.format(current.priceCents / 100)}`
                  : 'Sem oferta elegível no momento'}
              </Text>
              {capture && (
                <>
                  <Text style={styles.cardText}>
                    {current ? 'Loja' : 'Loja da última captura'}: {capture.seller.name}
                  </Text>
                  <Text style={styles.cardText}>
                    {current ? 'Origem' : 'Origem da última captura'}: {capture.source.name}
                  </Text>
                  <Text style={styles.cardText}>
                    Última captura: {captureDate.format(new Date(capture.latest.fetchedAt))}
                  </Text>
                </>
              )}
              <Link
                href={{ pathname: '/alertas/editar/[alertId]', params: { alertId: alert.id } }}
                asChild
              >
                <AppButton
                  label="Editar alerta"
                  variant="secondary"
                  disabled={pendingAlertId !== undefined}
                />
              </Link>
              <AppButton
                label={alert.status === 'active' ? 'Pausar alerta' : 'Reativar alerta'}
                variant="secondary"
                loading={pendingAlertId === alert.id}
                disabled={pendingAlertId !== undefined}
                onPress={() => onToggle(alert)}
              />
              <AppButton
                label="Excluir alerta"
                variant="danger"
                disabled={pendingAlertId !== undefined}
                onPress={() => onDelete({ id: alert.id, productName: product?.name })}
              />
            </AppCard>
          );
        })
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 24, gap: 16 },
  title: { fontSize: 24, fontWeight: '700' },
  heading: { fontSize: 18, fontWeight: '700' },
  section: { gap: 8, backgroundColor: 'transparent' },
  card: { gap: 6 },
  productName: { color: uiColors.text, fontSize: 17, fontWeight: '700' },
  cardText: { color: uiColors.text },
});