import { Link, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { apiClient, isMockApi, priceWatchApi, simulateNextApiFailure } from '@/api/app-client';
import { SessionRequiredError } from '@/api/client';
import type { Notification } from '@/api/contract.generated';
import { Text } from '@/components/Themed';
import { AppButton, AppCard, Badge, IconButton, IconTile, Screen, ScreenState, uiColors } from '@/components/ui';
import { loadNotificationPage, type NotificationPage } from '@/features/notificacoes/notificacoes';

type NotificationsState =
  | { kind: 'signed-out' }
  | { kind: 'loading' }
  | { kind: 'error'; page: number }
  | ({ kind: 'ready' } & NotificationPage);

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const eventDate = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

export default function NotificacoesScreen() {
  const [state, setState] = useState<NotificationsState>(() => ({
    kind: apiClient?.getSession() ? 'loading' : 'signed-out',
  }));
  const [pendingId, setPendingId] = useState<string>();
  const [readError, setReadError] = useState<string>();
  const [simulateReadFailure, setSimulateReadFailure] = useState(false);
  const activeRequest = useRef<AbortController | undefined>(undefined);
  const readRequest = useRef<AbortController | undefined>(undefined);

  const load = useCallback(async (page = 1) => {
    activeRequest.current?.abort();
    if (!priceWatchApi || !apiClient?.getSession()) {
      setState({ kind: 'signed-out' });
      return;
    }

    const controller = new AbortController();
    activeRequest.current = controller;
    setReadError(undefined);
    setState({ kind: 'loading' });

    try {
      const data = await loadNotificationPage(priceWatchApi, page, controller.signal);
      if (!controller.signal.aborted) setState({ kind: 'ready', ...data });
    } catch (error) {
      if (controller.signal.aborted) return;
      if (error instanceof SessionRequiredError || !apiClient.getSession()) {
        setState({ kind: 'signed-out' });
      } else {
        setState({ kind: 'error', page });
      }
    } finally {
      if (activeRequest.current === controller) activeRequest.current = undefined;
    }
  }, []);

  useFocusEffect(useCallback(() => {
    void load();
    return () => {
      activeRequest.current?.abort();
      readRequest.current?.abort();
      readRequest.current = undefined;
      setPendingId(undefined);
    };
  }, [load]));

  async function markAsRead(notification: Notification) {
    if (!priceWatchApi || notification.readAt || readRequest.current) return;

    const controller = new AbortController();
    readRequest.current = controller;
    setPendingId(notification.id);
    setReadError(undefined);

    try {
      if (isMockApi && simulateReadFailure) {
        setSimulateReadFailure(false);
        simulateNextApiFailure();
      }

      const { data } = await priceWatchApi.call('markNotificationRead', {
        path: { id: notification.id },
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;

      const { id, readAt } = data;
      if (id !== notification.id || !readAt) {
        throw new Error('A API não confirmou a leitura.');
      }

      setState((previous) => {
        if (previous.kind !== 'ready') return previous;

        return {
          ...previous,
          result: {
            ...previous.result,
            data: previous.result.data.map((item) => item.id === id ? { ...item, readAt } : item),
          },
        };
      });
    } catch (error) {
      if (controller.signal.aborted) return;
      if (error instanceof SessionRequiredError || !apiClient?.getSession()) {
        setState({ kind: 'signed-out' });
      } else {
        setReadError('Não foi possível confirmar a leitura. Tente novamente.');
      }
    } finally {
      if (readRequest.current === controller) {
        readRequest.current = undefined;
        setPendingId(undefined);
      }
    }
  }

  return (
    <Screen title="Notificações" subtitle="Preços que atingiram sua meta" actions={(
      <Link href="/conta" asChild><IconButton icon="account" label="Minha conta" variant="onDark" /></Link>
    )}>
      {isMockApi && <Badge label="Modo simulado" tone="warning" />}

      {state.kind === 'signed-out' && (
        <>
          <ScreenState kind="empty" title="Entre para consultar suas notificações." />
          <Link href="/login" asChild><AppButton label="Entrar" /></Link>
        </>
      )}

      {state.kind === 'loading' && (
        <ScreenState kind="loading" title="Carregando notificações…" />
      )}

      {state.kind === 'error' && (
        <ScreenState
          kind="error"
          title="Não foi possível carregar as notificações"
          onRetry={() => void load(state.page)}
        />
      )}

      {state.kind === 'ready' && (
        <>
          {state.result.data.length === 0 && (
            <ScreenState kind="empty" title="Nenhuma notificação" />
          )}
          {readError && <ScreenState kind="error" title={readError} />}
          {state.result.data.map((notification) => {
            const shop = state.shops.get(notification.id);
            const shopName = shop?.kind === 'found'
              ? shop.name
              : shop?.kind === 'error' ? 'Falha ao consultar a captura' : 'Indisponível no histórico';

            return (
              <AppCard key={notification.id} style={[styles.card, !notification.readAt && styles.unread]}>
                <View style={styles.cardTitle}>
                  <IconTile icon="target" />
                  <View style={styles.cardText}>
                    <Text accessibilityRole="header" style={styles.heading}>Preço-alvo atingido</Text>
                    <Text style={styles.caption}>Loja: {shopName}</Text>
                  </View>
                  <Badge label={notification.readAt ? 'Lida' : 'Não lida'} tone={notification.readAt ? 'neutral' : 'accent'} />
                </View>
                <Text style={styles.price}>
                  Preço observado: {currency.format(notification.priceCents / 100)}
                </Text>
                <Text style={styles.caption}>
                  Data do evento: {eventDate.format(new Date(notification.createdAt))}
                </Text>
                <Link href={{ pathname: '/produtos/[productId]', params: { productId: notification.productId } }} asChild>
                  <AppButton label="Ver produto" accessibilityLabel="Ver produto da notificação" />
                </Link>
                {!notification.readAt && (
                  <AppButton
                    label="Marcar como lida"
                    variant="secondary"
                    loading={pendingId === notification.id}
                    disabled={pendingId !== undefined}
                    onPress={() => void markAsRead(notification)}
                  />
                )}
              </AppCard>
            );
          })}
          {state.result.meta.page > 1 && (
            <AppButton
              label="Página anterior"
              variant="secondary"
              disabled={pendingId !== undefined}
              onPress={() => void load(state.result.meta.page - 1)}
            />
          )}
          {state.result.meta.page * state.result.meta.pageSize < state.result.meta.total && (
            <AppButton
              label="Próxima página"
              variant="secondary"
              disabled={pendingId !== undefined}
              onPress={() => void load(state.result.meta.page + 1)}
            />
          )}
          {isMockApi && (
            <>
              {state.result.data.some((notification) => !notification.readAt) && (
                <AppButton
                  label={simulateReadFailure ? 'Desmarcar falha de leitura' : 'Simular falha na próxima leitura'}
                  variant="secondary"
                  disabled={pendingId !== undefined}
                  onPress={() => setSimulateReadFailure((previous) => !previous)}
                />
              )}
              <AppButton
                label="Simular falha na consulta"
                variant="secondary"
                disabled={pendingId !== undefined}
                onPress={() => {
                  simulateNextApiFailure();
                  void load(state.result.meta.page);
                }}
              />
            </>
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10 },
  unread: { borderLeftWidth: 5, borderLeftColor: uiColors.accent },
  cardTitle: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardText: { flex: 1 },
  heading: { fontSize: 16, fontWeight: '700' },
  price: { color: uiColors.success, fontSize: 16, fontWeight: '700' },
  caption: { color: uiColors.muted, fontSize: 13 },
});
