import { router, Stack } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';

import { isMockApi, priceWatchApi } from '@/api/app-client';
import { HttpError } from '@/api/client';
import { Text } from '@/components/Themed';
import { AppButton, AppCard, AppField, Badge, Icon, uiColors } from '@/components/ui';
import { AuthLayout } from '@/features/auth/AuthLayout';
import {
  validateRegistration,
  type RegistrationErrors,
  type RegistrationFields,
} from '@/features/registration/validation';

const emptyFields: RegistrationFields = {
  name: '',
  email: '',
  password: '',
  confirmation: '',
};

function registrationFailure(error: unknown): {
  errors: RegistrationErrors;
  message: string;
} {
  if (error instanceof HttpError) {
    if (error.status === 409 && error.code === 'EMAIL_ALREADY_REGISTERED') {
      return {
        errors: { email: 'Já existe uma conta com este e-mail.' },
        message: 'Use outro e-mail para criar uma conta.',
      };
    }

    if (error.status === 400) {
      const errors: RegistrationErrors = {};

      for (const { field, message } of error.fields ?? []) {
        if (field === 'name' || field === 'email' || field === 'password') {
          errors[field] = message;
        }
      }

      return { errors, message: 'Revise os dados do cadastro.' };
    }

    if (error.status === 429) {
      return {
        errors: {},
        message: error.retryAfterSeconds
          ? `Aguarde ${error.retryAfterSeconds} segundos e tente novamente.`
          : 'Muitas tentativas. Aguarde um pouco e tente novamente.',
      };
    }
  }

  return {
    errors: {},
    message: 'Não foi possível criar a conta. Tente novamente.',
  };
}

export default function CadastroScreen() {
  const [fields, setFields] = useState(emptyFields);
  const [errors, setErrors] = useState<RegistrationErrors>({});
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [registered, setRegistered] = useState(false);
  const activeRequest = useRef<AbortController | undefined>(undefined);

  useEffect(() => () => activeRequest.current?.abort(), []);

  function change(field: keyof RegistrationFields, value: string) {
    setFields((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({
      ...current,
      [field]: undefined,
      ...(field === 'password' ? { confirmation: undefined } : {}),
    }));
    setMessage('');
  }

  async function submit() {
    if (activeRequest.current || registered) return;

    const result = validateRegistration(fields);
    if (!result.ok) {
      setErrors(result.errors);
      setMessage('Revise os campos indicados.');
      return;
    }

    setErrors({});
    if (!priceWatchApi) {
      setMessage('Configure a URL da API para cadastrar a conta.');
      return;
    }

    const controller = new AbortController();
    activeRequest.current = controller;
    setLoading(true);
    setMessage('');

    try {
      await priceWatchApi.call('register', {
        body: result.body,
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;

      setFields(emptyFields);
      setRegistered(true);
    } catch (error) {
      if (controller.signal.aborted) return;

      const failure = registrationFailure(error);
      setErrors(failure.errors);
      setMessage(failure.message);
    } finally {
      activeRequest.current = undefined;
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Criar conta' }} />
      <AuthLayout active="cadastro" subtitle="Crie sua conta para monitorar preços" onSwitch={() => router.dismissTo('/login')}>
        <AppCard style={styles.form}>
          {isMockApi && <Badge label="Modo simulado" tone="warning" />}

          {registered ? (
            <>
              <Icon name="success" color={uiColors.success} size={40} />
              <Text accessibilityRole="header" style={styles.title}>Conta criada.</Text>
              <Text>O próximo passo é entrar na sua conta.</Text>
              <AppButton
                label="Voltar ao Monitoramento"
                onPress={() => router.dismissTo('/(tabs)/monitoramento')}
              />
            </>
          ) : (
            <>
              <AppField
                label="Nome"
                icon="account"
                autoComplete="name"
                value={fields.name}
                error={errors.name}
                editable={!loading}
                onChangeText={(value) => change('name', value)}
              />
              <AppField
                label="E-mail"
                icon="email"
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                value={fields.email}
                error={errors.email}
                editable={!loading}
                onChangeText={(value) => change('email', value)}
              />
              <AppField
                label="Senha"
                icon="lock"
                autoComplete="new-password"
                secureTextEntry
                value={fields.password}
                error={errors.password}
                hint="Use de 12 a 128 caracteres."
                editable={!loading}
                onChangeText={(value) => change('password', value)}
              />
              <AppField
                label="Confirme a senha"
                icon="lock"
                secureTextEntry
                value={fields.confirmation}
                error={errors.confirmation}
                editable={!loading}
                onChangeText={(value) => change('confirmation', value)}
              />
              {message ? (
                <Text accessibilityLiveRegion="polite" style={styles.message}>
                  {message}
                </Text>
              ) : null}
              <AppButton label="Criar conta" loading={loading} onPress={() => void submit()} />
            </>
          )}
        </AppCard>
      </AuthLayout>
    </>
  );
}

const styles = StyleSheet.create({
  form: { gap: 16 },
  title: { fontSize: 20, fontWeight: '700' },
  message: { color: uiColors.danger },
});
