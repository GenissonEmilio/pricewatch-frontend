import { Redirect, router, Stack, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { apiClient, isMockApi, priceWatchApi, simulateNextApiFailure } from '@/api/app-client';
import { SessionRequiredError } from '@/api/client';
import type { User } from '@/api/contract.generated';
import { SessionCleanupError } from '@/api/session-client';
import { Text } from '@/components/Themed';
import { AppButton, Badge, IconTile, initialsOf, Screen, ScreenState, uiColors } from '@/components/ui';

type AccountState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; user: User };

export default function AccountScreen() {
  const [state, setState] = useState<AccountState>({ kind: 'loading' });
  const [logoutState, setLogoutState] = useState<'idle' | 'pending' | 'cleanup-error'>('idle');
  const leaving = useRef(false);
  const activeRequest = useRef<AbortController | undefined>(undefined);

  const loadAccount = useCallback(async () => {
    if (leaving.current || !priceWatchApi || !apiClient?.getSession()) return;

    activeRequest.current?.abort();
    const controller = new AbortController();
    activeRequest.current = controller;
    setState({ kind: 'loading' });

    try {
      const response = await priceWatchApi.call('getCurrentUser', {
        signal: controller.signal,
      });

      if (!controller.signal.aborted) {
        setState({ kind: 'ready', user: response.data });
      }
    } catch (error) {
      if (controller.signal.aborted) return;

      if (error instanceof SessionRequiredError || !apiClient.getSession()) {
        router.replace('/login');
        return;
      }

      setState({
        kind: 'error',
        message: error instanceof TypeError
          ? 'Falha de conexão com a API.'
          : 'Não foi possível consultar sua conta.',
      });
    } finally {
      if (activeRequest.current === controller) activeRequest.current = undefined;
    }
  }, []);

  useFocusEffect(useCallback(() => {
    void loadAccount();
    return () => activeRequest.current?.abort();
  }, [loadAccount]));

  async function leave(simulateFailure = false) {
    if (leaving.current || !priceWatchApi) return;

    leaving.current = true;
    activeRequest.current?.abort();
    setLogoutState('pending');

    try {
      if (simulateFailure && isMockApi) simulateNextApiFailure();
      await priceWatchApi.logout();
      router.replace('/login');
    } catch (error) {
      if (error instanceof SessionCleanupError) {
        setLogoutState('cleanup-error');
        return;
      }

      router.replace('/login');
      Alert.alert('Você saiu deste aparelho', 'Não foi possível confirmar o encerramento da sessão no servidor.');
    } finally {
      leaving.current = false;
    }
  }

  if (logoutState !== 'idle') {
    return (
      <>
        <Stack.Screen options={{ title: 'Minha conta' }} />
        <Screen title="Minha conta">
          {logoutState === 'pending' ? (
            <ScreenState kind="loading" title="Saindo…" />
          ) : (
            <ScreenState
              kind="error"
              title="Falha ao apagar os tokens do dispositivo"
              message="Tente concluir a saída novamente."
              onRetry={() => void leave()}
            />
          )}
        </Screen>
      </>
    );
  }

  if (!apiClient?.getSession()) return <Redirect href="/login" />;

  return (
    <>
      <Stack.Screen options={{ title: 'Minha conta' }} />
      <Screen title="Minha conta" back headerContent={state.kind === 'ready' && (
        <View style={styles.user}>
          <IconTile initials={initialsOf(state.user.name)} />
          <View style={styles.userText}>
            <Text accessibilityRole="header" style={styles.name}>{state.user.name}</Text>
            <Text style={styles.email}>{state.user.email}</Text>
          </View>
        </View>
      )}>
        {isMockApi && <Badge label="Modo simulado" tone="warning" />}

        {state.kind === 'loading' && (
          <ScreenState kind="loading" title="Consultando sua conta…" />
        )}
        {state.kind === 'error' && (
          <ScreenState
            kind="error"
            title="Falha na consulta"
            message={state.message}
            onRetry={() => void loadAccount()}
          />
        )}
        {state.kind === 'ready' && (
          <>
            <AppButton
              label="Meus alertas"
              icon="monitoring"
              variant="secondary"
              onPress={() => router.navigate('/(tabs)/monitoramento')}
            />
            <AppButton
              label="Minhas notificações"
              icon="notification"
              variant="secondary"
              onPress={() => router.navigate('/(tabs)/notificacoes')}
            />
            <AppButton
              label="Atualizar conta"
              icon="refresh"
              variant="secondary"
              onPress={() => void loadAccount()}
            />
          </>
        )}
        <AppButton label="Sair" icon="logout" variant="dangerLight" onPress={() => void leave()} />
        {isMockApi && (
          <AppButton
            label="Simular falha ao sair"
            variant="secondary"
            onPress={() => void leave(true)}
          />
        )}
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  user: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  userText: { flex: 1, gap: 2 },
  name: { color: uiColors.onDark, fontSize: 19, fontWeight: '700' },
  email: { color: uiColors.mutedOnDark, fontSize: 14 },
});
