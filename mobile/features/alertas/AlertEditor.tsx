import { Redirect, router, Stack } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { apiClient, isMockApi, priceWatchApi } from '@/api/app-client';
import { HttpError, SessionRequiredError } from '@/api/client';
import { Text } from '@/components/Themed';
import { AppButton, AppCard, AppField, Badge, Icon, IconTile, Screen, ScreenState, uiColors } from '@/components/ui';
import { formatMoney } from '@/features/produto/ofertas';
import { formatTargetPrice, maskTargetPrice, parseTargetPrice } from './preco-alvo';

type Mode = 'create' | 'edit';
type Api = NonNullable<typeof priceWatchApi>;
type Details =
  | { kind: 'missing'; title: string }
  | { kind: 'ready'; productId: string; productName: string; currentPrice?: string; target: string };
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
      currentPrice: data.lowestEligiblePrice
        ? formatMoney(data.lowestEligiblePrice.priceCents, data.lowestEligiblePrice.currency)
        : undefined,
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
      <Screen title={title} subtitle="Defina o preço que você quer pagar" back>
        {isMockApi && <Badge label="Modo simulado" tone="warning" />}
        {typeof id === 'string' && uuid.test(id) ? (
          <EditorForm key={`${mode}:${id}`} mode={mode} id={id} api={priceWatchApi} />
        ) : (
          <ScreenState kind="error" title={mode === 'edit' ? 'Alerta inválido' : 'Produto inválido'} />
        )}
      </Screen>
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
      <View style={styles.product}>
        <IconTile icon="product" />
        <View style={styles.productText}>
          <Text accessibilityRole="header" style={styles.title}>{state.productName}</Text>
          <Text style={styles.caption}>{state.currentPrice ? `Menor preço atual: ${state.currentPrice}` : 'Sem preço elegível no momento'}</Text>
        </View>
      </View>
      {saved ? (
        <>
          <View style={styles.success}>
            <Icon name="success" color={uiColors.success} size={24} />
            <Text accessibilityLiveRegion="polite" style={styles.successText}>
              {editing ? 'Alerta atualizado.' : 'Alerta criado.'}
            </Text>
          </View>
          <AppButton
            label="Voltar ao Monitoramento"
            onPress={() => router.dismissTo('/(tabs)/monitoramento')}
          />
        </>
      ) : (
        <>
          <AppField
            label="Preço-alvo (R$)"
            icon="target"
            placeholder="0,00"
            hint="Digite os números do valor. Exemplo: 199900 vira 1.999,00."
            keyboardType="number-pad"
            value={target}
            onChangeText={changeTarget}
            error={fieldError}
            editable={!saving}
          />
          <View style={styles.tip}>
            <Icon name="info" />
            <Text style={styles.tipText}>Com o alerta ativo, você será notificado quando uma captura registrar um preço igual ou abaixo do alvo.</Text>
          </View>
          {message && <Text accessibilityRole="alert" style={styles.error}>{message}</Text>}
          <AppButton
            label={editing ? 'Salvar alterações' : 'Criar alerta'}
            icon="alert"
            loading={saving}
            onPress={() => void save()}
          />
        </>
      )}
    </AppCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: 16 },
  product: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  productText: { flex: 1, gap: 2 },
  title: { fontSize: 17, fontWeight: '700' },
  caption: { color: uiColors.muted, fontSize: 13 },
  tip: { flexDirection: 'row', gap: 10, backgroundColor: uiColors.accentLight, borderRadius: 12, padding: 14 },
  tipText: { flex: 1, color: uiColors.accent, fontSize: 14 },
  success: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: uiColors.successLight, borderRadius: 12, padding: 14 },
  successText: { flex: 1, color: uiColors.success, fontSize: 16, fontWeight: '700' },
  error: { color: uiColors.danger },
});
