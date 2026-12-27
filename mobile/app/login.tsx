import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { isMockApi, mockApi, priceWatchApi, simulateNextApiFailure } from '@/api/app-client';
import { HttpError, RequestInterruptedError } from '@/api/client';
import { AppButton, AppField, AppText, MockTools, uiColors } from '@/components/ui';
import { AuthLayout } from '@/features/auth/AuthLayout';
import { isPushAvailable } from '@/features/push/native-push';
import { isProductId } from '@/features/push/product-id';
import { linkPushDevice } from '@/features/push/push-device';

function loginError(error: unknown) {
  if (error instanceof HttpError) {
    if (error.status === 401 && error.code === 'INVALID_CREDENTIALS') {
      return 'E-mail ou senha inválidos.';
    }
    if (error.status === 429) {
      return 'Muitas tentativas. Aguarde e tente novamente.';
    }
    return 'A API não conseguiu iniciar a sessão. Tente novamente.';
  }

  if (error instanceof RequestInterruptedError) return error.message;
  if (error instanceof TypeError) return 'Falha de conexão com a API. Tente novamente.';

  return 'Não foi possível iniciar a sessão. Tente novamente.';
}

export default function LoginScreen() {
  const { pushProductId } = useLocalSearchParams<{ pushProductId?: string }>();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState<string>();
  const [passwordError, setPasswordError] = useState<string>();
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const activeRequest = useRef<AbortController | undefined>(undefined);

  useEffect(() => () => activeRequest.current?.abort(), []);

  function fillMockCredentials() {
    const credentials = mockApi?.credentials;
    if (!credentials) return;

    setEmail(credentials.email);
    setPassword(credentials.password);
    setEmailError(undefined);
    setPasswordError(undefined);
    setMessage('');
  }

  async function submit(simulateFailure = false) {
    if (activeRequest.current) return;
    setMessage('');

    const normalizedEmail = email.trim().toLowerCase();
    const invalidEmail = normalizedEmail.length > 254
      || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail);
    const passwordLength = Array.from(password).length;
    const invalidPassword = passwordLength < 1 || passwordLength > 128;

    setEmailError(invalidEmail ? 'Informe um e-mail válido.' : undefined);
    setPasswordError(invalidPassword ? 'Informe sua senha, com até 128 caracteres.' : undefined);
    if (invalidEmail || invalidPassword) return;

    if (!priceWatchApi) {
      setMessage('Configure a URL da API para entrar.');
      return;
    }

    const controller = new AbortController();
    activeRequest.current = controller;
    setLoading(true);

    try {
      if (simulateFailure) simulateNextApiFailure();

      await priceWatchApi.login(
        { email: normalizedEmail, password },
        controller.signal,
      );

      if (controller.signal.aborted) return;
      // Só troca de tela: atualizar o formulário durante a transição quebrava o app no Android.
      if (isProductId(pushProductId)) {
        // Minha conta já faz este vínculo; aqui o login vai direto ao produto.
        if (isPushAvailable) void linkPushDevice();
        router.replace({ pathname: '/produtos/[productId]', params: { productId: pushProductId } });
      } else {
        router.replace('/conta');
      }
    } catch (error) {
      activeRequest.current = undefined;
      if (controller.signal.aborted) return;
      setMessage(loginError(error));
      setLoading(false);
    }
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Entrar' }} />
      <AuthLayout
        title="Bom te ver de novo"
        subtitle="Entre para acompanhar seus alertas de preço."
        question="Ainda não tem conta?"
        switchLabel="Criar conta"
        onSwitch={() => router.push('/cadastro')}
      >
        <AppField
          label="E-mail"
          icon="email"
          placeholder="nome@exemplo.com"
          autoComplete="email"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          value={email}
          error={emailError}
          editable={!loading}
          onChangeText={(value) => {
            setEmail(value);
            setEmailError(undefined);
            setMessage('');
          }}
        />
        <AppField
          label="Senha"
          placeholder="Sua senha"
          icon="lock"
          autoComplete="current-password"
          secureTextEntry
          value={password}
          error={passwordError}
          editable={!loading}
          onChangeText={(value) => {
            setPassword(value);
            setPasswordError(undefined);
            setMessage('');
          }}
        />
        {message ? (
          <AppText accessibilityLiveRegion="polite" color={uiColors.danger}>{message}</AppText>
        ) : null}
        <AppButton label="Entrar" loading={loading} onPress={() => void submit()} />
        {isMockApi && (
          <MockTools>
            <AppButton label="Usar conta fictícia" size="small" variant="ghost" disabled={loading} onPress={fillMockCredentials} />
            <AppButton label="Simular falha de conexão" size="small" variant="ghost" disabled={loading} onPress={() => void submit(true)} />
          </MockTools>
        )}
      </AuthLayout>
    </>
  );
}
