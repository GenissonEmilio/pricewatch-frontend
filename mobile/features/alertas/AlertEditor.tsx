import { Redirect, router, Stack } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { apiClient, isMockApi, priceWatchApi } from '@/api/app-client';
import { HttpError, SessionRequiredError } from '@/api/client';
import { Text } from '@/components/Themed';
import { AppButton, AppCard, AppField, ScreenState, uiColors } from '@/components/ui';
import { formatTargetPrice, maskTargetPrice, parseTargetPrice } from './preco-alvo';

type Mode = 'create' | 'edit';
type Api = NonNullable<typeof priceWatchApi>;
type Details =
  | { kind: 'missing'; title: string }
  | { kind: 'ready'; productId: string; productName: string; target: string };
type EditorState = Details | { kind: 'loading' } | { kind: 'error' };

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

async function loadDetails(api: Api, mode: Mode, id: string, signal: AbortSignal): Promise<Details> {
  const alert = mode === 'edit'
    ? (await api.call('getAlert', { path: { id }, signal })).data
    : undefined;
  const productId = alert?.productId ?? id;

  try {
    const { data } = await api.call('getProduct', { path: { id: productId }, signal });
    return {
      kind: 'ready',
      productId,
      productName: data.name,
      target: alert ? formatTargetPrice(alert.targetPriceCents) : '',
    };
  } catch (error) {
    if (error instanceof HttpError && error.status === 404) {
      return { kind: 'missing', title: 'Produto não encontrado' };
    }
    throw error;
  }
}

export function AlertEditor({ mode, id }: { mode: Mode; id: unknown }) {
  if (!apiClient?.getSession() || !priceWatchApi) return <Redirect href="/login" />;

  const title = mode === 'edit' ? 'Editar alerta' : 'Criar alerta';

  return (
    <>
      <Stack.Screen options={{ title }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {isMockApi && <Text>Modo simulado</Text>}
        {mode === 'create' && <AppButton label="Voltar à tela anterior" variant="secondary" onPress={() => {
          if (router.canGoBack()) router.back();
          else router.replace('/(tabs)/catalogo');
        }} />}
        {typeof id === 'string' && uuid.test(id) ? (
          <EditorForm key={`${mode}:${id}`} mode={mode} id={id} api={priceWatchApi} />
        ) : (
          <ScreenState kind="error" title={mode === 'edit' ? 'Alerta inválido' : 'Produto inválido'} />
        )}
      </ScrollView>
    </>
  );
}

function EditorForm({ mode, id, api }: { mode: Mode; id: string; api: Api }) {
  const editing = mode === 'edit';
  const [state, setState] = useState<EditorState>({ kind: 'loading' });
  const [target, setTarget] = useState('');
  const [fieldError, setFieldError] = useState<string>();
  const [message, setMessage] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const alertRequest = useRef<AbortController | undefined>(undefined);

  useEffect(() => {
    const controller = new AbortController();

    void loadDetails(api, mode, id, controller.signal).then((details) => {
      if (controller.signal.aborted) return;
      if (details.kind === 'ready') setTarget(details.target);
      setState(details);
    }, (error: unknown) => {
      if (controller.signal.aborted) return;
      if (error instanceof SessionRequiredError || !apiClient?.getSession()) {
        router.replace('/login');
      } else if (error instanceof HttpError && error.status === 404) {
        setState({ kind: 'missing', title: 'Alerta não encontrado' });
      } else {
        setState({ kind: 'error' });
      }
    });

    return () => {
      controller.abort();
      alertRequest.current?.abort();
    };
  }, [api, mode, id, attempt]);

  function changeTarget(text: string) {
    const masked = maskTargetPrice(text);
    if (masked === undefined) return;
    setTarget(masked);
    setFieldError(undefined);
    setMessage(undefined);
  }

  async function save() {
    if (state.kind !== 'ready' || alertRequest.current || saved) return;

    setFieldError(undefined);
    setMessage(undefined);
    const targetPriceCents = parseTargetPrice(target);
    if (targetPriceCents === undefined) {
      setFieldError('Informe um valor de R$ 0,01 a R$ 21.474.836,47.');
      return;
    }

    const controller = new AbortController();
    alertRequest.current = controller;
    setSaving(true);

    try {
      if (editing) {
        await api.call('updateAlert', {
          path: { id },
          body: { targetPriceCents },
          signal: controller.signal,
        });
      } else {
        await api.call('createAlert', {
          body: { productId: state.productId, targetPriceCents },
          signal: controller.signal,
        });
      }
      if (!controller.signal.aborted) setSaved(true);
    } catch (error) {
      if (controller.signal.aborted) return;

      if (error instanceof SessionRequiredError || !apiClient?.getSession()) {
        router.replace('/login');
      } else if (error instanceof HttpError && error.status === 404) {
        setState({
          kind: 'missing',
          title: editing ? 'Alerta não encontrado' : 'Produto não encontrado',
        });
      } else if (error instanceof HttpError && error.status === 409 && error.code === 'ALERT_ALREADY_EXISTS') {
        setMessage('Já existe um alerta para este produto.');
      } else if (error instanceof HttpError && error.status === 400) {
        const field = error.fields?.find((item) => item.field === 'targetPriceCents');
        if (field) setFieldError(field.message);
        else setMessage('Revise os dados do alerta e tente novamente.');
      } else {
        setMessage('Não foi possível salvar o alerta. Tente novamente.');
      }
    } finally {
      if (alertRequest.current === controller) alertRequest.current = undefined;
      if (!controller.signal.aborted) setSaving(false);
    }
  }

  if (state.kind === 'loading') {
    return <ScreenState kind="loading" title={editing ? 'Consultando alerta…' : 'Consultando produto…'} />;
  }

  if (state.kind === 'missing') {
    return <ScreenState kind="error" title={state.title} />;
  }

  if (state.kind === 'error') {
    return (
      <ScreenState
        kind="error"
        title="Não foi possível carregar os dados do alerta"
        onRetry={() => {
          setState({ kind: 'loading' });
          setAttempt((previous) => previous + 1);
        }}
      />
    );
  }

  return (
    <AppCard style={styles.card}>
      <Text accessibilityRole="header" style={styles.title}>{state.productName}</Text>
      {saved ? (
        <>
          <Text accessibilityLiveRegion="polite" style={styles.text}>
            {editing ? 'Alerta atualizado.' : 'Alerta criado.'}
          </Text>
          <AppButton
            label="Voltar ao Monitoramento"
            onPress={() => router.dismissTo('/(tabs)/monitoramento')}
          />
        </>
      ) : (
        <>
          <AppField
            label="Preço-alvo (R$)"
            hint="Digite os números do valor. Exemplo: 199900 vira 1.999,00."
            keyboardType="number-pad"
            value={target}
            onChangeText={changeTarget}
            error={fieldError}
            editable={!saving}
          />
          {message && <Text accessibilityRole="alert" style={styles.error}>{message}</Text>}
          <AppButton
            label={editing ? 'Salvar alterações' : 'Criar alerta'}
            loading={saving}
            onPress={() => void save()}
          />
        </>
      )}
    </AppCard>
  );
}

const styles = StyleSheet.create({
  content: { padding: 24, gap: 16 },
  card: { gap: 14 },
  title: { color: uiColors.text, fontSize: 20, fontWeight: '700' },
  text: { color: uiColors.text },
  error: { color: uiColors.danger },
});
