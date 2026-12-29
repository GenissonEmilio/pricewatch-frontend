import { Redirect, router, Stack, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { apiClient, isMockApi, priceWatchApi, simulateNextApiFailure } from '@/api/app-client';
import { SessionRequiredError } from '@/api/client';
import type { User } from '@/api/contract.generated';
import { SessionCleanupError } from '@/api/session-client';
import { AppButton, AppText, Icon, ListRow, MockTools, Screen, ScreenState, uiColors } from '@/components/ui';
import { isPushAvailable } from '@/features/push/native-push';
import { PushRow } from '@/features/push/PushRow';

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

  const leavingAccount = logoutState !== 'idle';
  if (!leavingAccount && !apiClient?.getSession()) return <Redirect href="/login" />;

  // A estrutura abaixo é a mesma carregando, pronta ou saindo: só os textos mudam.
  // Trocar os elementos logo após o login quebrava o app no Android.
  const user = state.kind === 'ready' && !leavingAccount ? state.user : undefined;
  let status = 'Consultando sua conta…';
  if (state.kind === 'error') status = 'Conta indisponível';
  if (leavingAccount) status = 'Saindo…';

  return (
    <>
      <Stack.Screen options={{ title: 'Minha conta' }} />
      <Screen title="Minha conta" back>
        <View collapsable={false} style={styles.user}>
          <View collapsable={false} style={styles.avatar}><Icon name="account" filled size={48} /></View>
          <AppText variant="title" accessibilityRole="header" style={styles.centered}>{user?.name ?? status}</AppText>
          <AppText color={uiColors.muted} style={styles.centered}>{user?.email ?? ' '}</AppText>
        </View>
        <ListRow icon="monitoring" title="Meus alertas" disabled={leavingAccount} onPress={() => router.navigate('/(tabs)/monitoramento')} />
        <ListRow icon="notification" title="Minhas notificações" disabled={leavingAccount} onPress={() => router.navigate('/(tabs)/notificacoes')} />
        {isPushAvailable && <PushRow disabled={leavingAccount} />}
        <ListRow icon="refresh" title="Atualizar conta" disabled={leavingAccount} onPress={() => void loadAccount()} />
        <ListRow icon="logout" title="Sair" danger disabled={leavingAccount} onPress={() => void leave()} />
        {logoutState === 'cleanup-error' && (
          <ScreenState
            kind="error"
            title="Falha ao apagar os tokens do dispositivo"
            message="Tente concluir a saída novamente."
            onRetry={() => void leave()}
          />
        )}
        {state.kind === 'error' && !leavingAccount && (
          <ScreenState
            kind="error"
            title="Falha na consulta"
            message={state.message}
            onRetry={() => void loadAccount()}
          />
        )}
        {isMockApi && (
          <MockTools>
            <AppButton label="Simular falha ao sair" size="small" variant="ghost" disabled={leavingAccount} onPress={() => void leave(true)} />
          </MockTools>
        )}
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  user: { alignItems: 'center', gap: 4, paddingBottom: 14 },
  avatar: { width: 96, height: 96, borderRadius: 36, marginBottom: 12, backgroundColor: uiColors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  centered: { textAlign: 'center' },
});
