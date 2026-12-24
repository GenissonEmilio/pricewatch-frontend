import { Link, Redirect } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button, ScrollView, StyleSheet, TextInput } from 'react-native';

import { apiClient, isMockApi, mockApi } from '@/api/app-client';
import { HttpError, RequestInterruptedError, SessionRequiredError } from '@/api/client';
import { Text } from '@/components/Themed';
import { apiConfig } from '@/config/api';
import {
  getLocalTestRegistration, getPushRegistration, isPushTestEnabled, PushSetupError, scheduleLocalPushTest,
} from '@/features/push/native-push';
import { createPushTestSession } from '@/features/push/test-session';

const mockCredentials = mockApi?.credentials;
let mockSession: string | null = null;
const mockStorage = {
  async getItemAsync() { return mockSession; },
  async setItemAsync(_key: string, value: string) { mockSession = value; },
  async deleteItemAsync() { mockSession = null; },
};

const testSession = isPushTestEnabled && apiClient
  ? isMockApi
    ? createPushTestSession('mock-push', apiClient, mockStorage)
    : apiConfig.status === 'ready'
      ? createPushTestSession(apiConfig.baseUrl, apiClient, SecureStore)
      : undefined
  : undefined;

function describeError(error: unknown): string {
  if (error instanceof HttpError && error.status === 409) {
    return 'Este aparelho está vinculado a outra sessão ativa. Saia da sessão anterior ou aguarde sua expiração.';
  }
  if (error instanceof HttpError) {
    return `A API respondeu com HTTP ${error.status}. Confira a conta e a configuração do teste.`;
  }
  if (error instanceof PushSetupError || error instanceof RequestInterruptedError || error instanceof SessionRequiredError) {
    return error.message;
  }
  return 'Falha no teste. Confira a conexão e tente novamente.';
}

export default function PushTestScreen() {
  if (!isPushTestEnabled) return <Redirect href="/(tabs)/catalogo" />;

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.container}>
      {testSession
        ? <DeviceEnrollment session={testSession} />
        : <Text accessibilityRole="alert">Configure EXPO_PUBLIC_API_URL para testar com a API real.</Text>}
      <Link href="/(tabs)/catalogo" style={styles.link}>Abrir catálogo</Link>
    </ScrollView>
  );
}

function DeviceEnrollment({ session }: { session: ReturnType<typeof createPushTestSession> }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [ready, setReady] = useState(false);
  const [restoring, setRestoring] = useState(true);
  const [restoreAttempt, setRestoreAttempt] = useState(0);
  const [snapshot, setSnapshot] = useState(session.snapshot);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const actionInProgress = useRef(false);

  const run = useCallback(async (action: () => Promise<void>, success: string) => {
    if (actionInProgress.current) return;
    actionInProgress.current = true;
    setBusy(true);
    setMessage('');

    try {
      await action();
      setMessage(success);
    } catch (error) {
      setMessage(describeError(error));
    } finally {
      setSnapshot(session.snapshot());
      setBusy(false);
      actionInProgress.current = false;
    }
  }, [session]);

  useEffect(() => {
    let active = true;
    void session.restore()
      .then(() => {
        if (!active) return;
        setSnapshot(session.snapshot());
        setMessage('');
        setReady(true);
      })
      .catch((error: unknown) => {
        if (active) setMessage(describeError(error));
      })
      .finally(() => {
        if (active) setRestoring(false);
      });
    return () => { active = false; };
  }, [session, restoreAttempt]);

  return (
    <>
      <Text style={styles.heading}>Notificações de preço</Text>
      <Text>{isMockApi ? 'Modo simulado · notificações locais e API simulada.'
        : 'Use a conta de homologação para vincular este aparelho ao backend.'}</Text>
      {!ready && !restoring && <Button title="Tentar carregar sessão" onPress={() => {
        setRestoring(true);
        setRestoreAttempt((value) => value + 1);
      }} />}
      {ready && !snapshot.signedIn && (
        <>
          <TextInput
            accessibilityLabel="E-mail da conta de teste"
            autoCapitalize="none"
            autoComplete="email"
            editable={!busy}
            keyboardType="email-address"
            onChangeText={setEmail}
            placeholder="E-mail"
            style={styles.input}
            value={email}
          />
          <TextInput
            accessibilityLabel="Senha da conta de teste"
            autoComplete="current-password"
            editable={!busy}
            onChangeText={setPassword}
            placeholder="Senha"
            secureTextEntry
            style={styles.input}
            value={password}
          />
          {mockCredentials && <Button
            title="Usar conta fictícia"
            disabled={busy}
            onPress={() => void run(() => session.login(mockCredentials), 'Sessão simulada iniciada.')}
          />}
          <Button
            title="Entrar"
            disabled={busy || !email.trim() || !password}
            onPress={() => void run(async () => {
              const credentials = { email: email.trim(), password };
              setPassword('');
              await session.login(credentials);
            }, 'Sessão de teste iniciada.')}
          />
        </>
      )}
      {ready && snapshot.signedIn && (
        <>
          {snapshot.deviceId && <Text selectable>Dispositivo vinculado: {snapshot.deviceId}</Text>}
          <Button
            title={snapshot.deviceId ? 'Conferir vínculo' : 'Ativar notificações'}
            disabled={busy}
            onPress={() => void run(async () => {
              await session.register(await (isMockApi ? getLocalTestRegistration() : getPushRegistration()));
            }, isMockApi ? 'Aparelho vinculado no mock.' : 'Aparelho vinculado no backend.')}
          />
          {snapshot.deviceId && (
            <Button
              title="Desvincular aparelho"
              disabled={busy}
              onPress={() => void run(session.remove, 'Aparelho desvinculado.')}
            />
          )}
          <Button
            title="Sair"
            disabled={busy}
            onPress={() => void run(session.logout, 'Sessão encerrada.')}
          />
        </>
      )}
      {ready && isMockApi && <>
        {snapshot.signedIn && <Button
          title="Testar token inválido"
          disabled={busy}
          onPress={() => void run(
            () => session.register({ expoPushToken: 'invalido', platform: 'android' }),
            'Token aceito.',
          )}
        />}
        <Button title="Agendar notificação local" disabled={busy}
          onPress={() => void run(() => scheduleLocalPushTest('valid'), 'Notificação agendada.')} />
        <Button title="Agendar payload inválido" disabled={busy}
          onPress={() => void run(() => scheduleLocalPushTest('invalid'), 'Notificação inválida agendada.')} />
        <Button title="Agendar duas cópias" disabled={busy}
          onPress={() => void run(() => scheduleLocalPushTest('duplicate'), 'Par de notificações agendado.')} />
      </>}
      <Text accessibilityLiveRegion="polite">{busy || restoring ? 'Aguarde…' : message}</Text>
    </>
  );
}

const styles = StyleSheet.create({
  container: { gap: 16, padding: 24 },
  heading: { fontSize: 22, fontWeight: 'bold' },
  input: { borderWidth: 1, borderColor: '#687387', borderRadius: 8, backgroundColor: '#fff', color: '#101828', padding: 12 },
  link: { textDecorationLine: 'underline' },
});
