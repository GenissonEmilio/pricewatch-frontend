import { Link, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { apiClient, isMockApi, mockApi, priceWatchApi, simulateNextApiFailure } from '@/api/app-client';
import { SessionRequiredError } from '@/api/client';
import { Text, View } from '@/components/Themed';
import { AppButton, AppCard, ScreenState, uiColors } from '@/components/ui';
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
  const activeRequest = useRef<AbortController | undefined>(undefined);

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
    void load();
    return () => activeRequest.current?.abort();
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
          <AlertSection
            title="Alertas ativos"
            group={state.data.active}
            products={state.data.products}
            statusLabel="Ativo"
            now={isMockApi ? undefined : now}
          />
          <AlertSection
            title="Alertas pausados"
            group={state.data.paused}
            products={state.data.products}
            statusLabel="Pausado"
            now={isMockApi ? undefined : now}
          />
          {isMockApi && (
            <>
              <AppButton
                label="Simular preço vencido"
                variant="secondary"
                onPress={() => {
                  mockApi?.advanceTime(24 * 60 * 60 * 1000);
                  void load();
                }}
              />
              <AppButton
                label="Simular falha na consulta"
                variant="secondary"
                onPress={() => {
                  simulateNextApiFailure();
                  void load();
                }}
              />
            </>
          )}
        </>
      )}
    </ScrollView>
  );
}

function AlertSection({ title, group, products, statusLabel, now }: {
  title: string;
  group: AlertGroup;
  products: MonitoringData['products'];
  statusLabel: string;
  now?: number;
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
                <AppButton label="Editar alerta" variant="secondary" />
              </Link>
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