import { Redirect, router, Stack } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { apiClient, isMockApi, priceWatchApi } from '@/api/app-client';
import { HttpError, SessionRequiredError } from '@/api/client';
import type { Product } from '@/api/contract.generated';
import { AppButton, AppCard, AppText, Chip, fonts, Icon, MockTools, Screen, ScreenState, uiColors } from '@/components/ui';
import { formatMoney } from '@/features/produto/ofertas';
import { ProductImage } from '@/features/produto/ProductImage';
import { formatTargetPrice, maskTargetPrice, parseTargetPrice } from './preco-alvo';

type Mode = 'create' | 'edit';
type Api = NonNullable<typeof priceWatchApi>;
type Details =
  | { kind: 'missing'; title: string }
  | { kind: 'ready'; product: Product; target: string };
type EditorState = Details | { kind: 'loading' } | { kind: 'error' };

const discounts = [5, 10, 15];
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
      product: data,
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
      <Screen title={title} back>
        {typeof id === 'string' && uuid.test(id) ? (
          <EditorForm key={`${mode}:${id}`} mode={mode} id={id} api={priceWatchApi} />
        ) : (
          <ScreenState kind="error" title={mode === 'edit' ? 'Alerta inválido' : 'Produto inválido'} />
        )}
        {isMockApi && <MockTools />}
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
          body: { productId: state.product.id, targetPriceCents },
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

  const { product } = state;
  const price = product.lowestEligiblePrice;

  return (
    <>
      <AppCard style={styles.product}>
        <ProductImage name={product.name} imageUrl={product.imageUrl} style={styles.image} />
        <View style={styles.productText}>
          <AppText variant="heading" accessibilityRole="header" numberOfLines={2}>{product.name}</AppText>
          <AppText variant="caption">{price ? `Melhor preço agora: ${formatMoney(price.priceCents, price.currency)}` : 'Sem preço válido no momento'}</AppText>
        </View>
      </AppCard>
      {saved ? (
        <>
          <ScreenState
            kind="empty"
            illustration="bell"
            title={editing ? 'Alerta atualizado.' : 'Alerta criado.'}
            message={`Avisaremos quando o preço chegar a R$\u00a0${target}.`}
          />
          <AppButton
            label="Voltar ao Monitoramento"
            onPress={() => router.dismissTo('/(tabs)/monitoramento')}
          />
        </>
      ) : (
        <>
          <AppCard style={styles.priceCard}>
            <AppText variant="heading" style={styles.centered}>Quanto você quer pagar?</AppText>
            <TextInput
              accessibilityLabel="Preço-alvo (R$)"
              accessibilityHint={fieldError ?? 'Digite só os números. Exemplo: 199900 vira 1.999,00.'}
              keyboardType="number-pad"
              placeholder="0,00"
              placeholderTextColor={uiColors.muted}
              selectionColor={uiColors.accent}
              value={target}
              onChangeText={changeTarget}
              editable={!saving}
              maxFontSizeMultiplier={1.3}
              style={[styles.input, fieldError && styles.inputError]}
            />
            <AppText variant="caption" style={styles.centered}>Valor em reais. Digite só os números.</AppText>
            {fieldError && <AppText variant="caption" accessibilityRole="alert" accessibilityLiveRegion="polite" color={uiColors.danger} style={styles.centered}>{fieldError}</AppText>}
            {price && <View style={styles.suggestions}>
              {discounts.map((discount) => {
                const suggestion = formatTargetPrice(Math.round(price.priceCents * (100 - discount) / 100));
                return <Chip
                  key={discount}
                  grow
                  label={`−${discount}%`}
                  accessibilityLabel={`${discount}% abaixo do preço atual`}
                  selected={target === suggestion}
                  onPress={() => changeTarget(suggestion)}
                />;
              })}
            </View>}
          </AppCard>
          {message && <AppText accessibilityRole="alert" color={uiColors.danger}>{message}</AppText>}
          <AppButton
            label={editing ? 'Salvar alterações' : 'Criar alerta'}
            icon={editing ? 'success' : 'alert'}
            loading={saving}
            onPress={() => void save()}
          />
          <View style={styles.tip}>
            <Icon name="info" />
            <AppText color={uiColors.accent} style={styles.tipText}>Com o alerta ativo, você será notificado quando uma captura registrar um preço igual ou abaixo do alvo.</AppText>
          </View>
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  product: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12 },
  image: { width: 76, height: 76, borderRadius: 18 },
  productText: { flex: 1, gap: 2 },
  priceCard: { gap: 12, paddingVertical: 24 },
  centered: { textAlign: 'center' },
  input: { minHeight: 76, padding: 8, borderRadius: 20, borderWidth: 2, borderColor: uiColors.field, backgroundColor: uiColors.field, color: uiColors.text, fontFamily: fonts.extrabold, fontSize: 38, textAlign: 'center', outlineColor: uiColors.accent },
  inputError: { borderColor: uiColors.danger },
  suggestions: { flexDirection: 'row', gap: 6, padding: 4, borderRadius: 28, backgroundColor: uiColors.field },
  tip: { flexDirection: 'row', gap: 12, backgroundColor: uiColors.accentSoft, borderRadius: 20, padding: 16 },
  tipText: { flex: 1 },
});
