/// <reference types="jest" />

import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';

import { createApiAdapter } from '@/api/adapter';
import { priceWatchApi } from '@/api/app-client';
import { createSessionClient } from '@/api/session-client';
import LoginScreen from '@/app/login';
import { createMockApi } from '@/mocks/transport';

jest.mock('@/api/app-client', () => ({
  isMockApi: false,
  priceWatchApi: { login: jest.fn() },
}));

jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  router: { replace: jest.fn() },
  useLocalSearchParams: jest.fn(),
}));

const login = jest.mocked(priceWatchApi!.login);

beforeEach(() => {
  login.mockReset();
  jest.mocked(useLocalSearchParams).mockReturnValue({});
  jest.mocked(router.replace).mockClear();
});

function setupLogin() {
  const mock = createMockApi();
  const client = createSessionClient({
    baseUrl: 'https://mock.example.invalid/api/v1',
    transport: mock.transport,
  });
  login.mockImplementation(createApiAdapter(client).login);
  return { client, mock };
}

async function submit() {
  await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
}

test('mostra erros por campo e não envia um formulário vazio', async () => {
  await render(<LoginScreen />);
  await submit();

  expect(screen.getByText('Informe um e-mail válido.')).toBeOnTheScreen();
  expect(screen.getByText('Informe sua senha, com até 128 caracteres.')).toBeOnTheScreen();
  expect(login).not.toHaveBeenCalled();
  expect(router.replace).not.toHaveBeenCalled();
});

test('senha inválida mantém a sessão fechada e permite corrigir e entrar', async () => {
  const { client, mock } = setupLogin();
  await render(<LoginScreen />);
  await fireEvent.changeText(screen.getByLabelText('E-mail'), ' ANA@EXAMPLE.COM ');
  await fireEvent.changeText(screen.getByLabelText('Senha'), 'senha-incorreta');
  await submit();

  expect(await screen.findByText('E-mail ou senha inválidos.')).toBeOnTheScreen();
  expect(login).toHaveBeenCalledWith(
    { email: mock.credentials.email, password: 'senha-incorreta' },
    expect.any(AbortSignal),
  );
  expect(client.getSession()).toBeUndefined();
  expect(router.replace).not.toHaveBeenCalled();

  await fireEvent.changeText(screen.getByLabelText('Senha'), mock.credentials.password);
  await submit();

  await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/conta'));
  expect(client.getSession()).toBeDefined();
  expect(screen.queryByText('E-mail ou senha inválidos.')).toBeNull();
});

test('falha de rede mostra uma mensagem própria e mantém a sessão fechada', async () => {
  const { client, mock } = setupLogin();
  mock.failNext();

  await render(<LoginScreen />);
  await fireEvent.changeText(screen.getByLabelText('E-mail'), mock.credentials.email);
  await fireEvent.changeText(screen.getByLabelText('Senha'), mock.credentials.password);
  await submit();

  expect(await screen.findByText('Falha de conexão com a API. Tente novamente.')).toBeOnTheScreen();
  expect(client.getSession()).toBeUndefined();
  expect(router.replace).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Entrar' })).toBeEnabled();
});
test('retoma o produto do push após login bem-sucedido', async () => {
  const { mock } = setupLogin();
  const productId = 'a0000000-0000-4000-8000-000000000002';
  jest.mocked(useLocalSearchParams).mockReturnValue({ pushProductId: productId });

  await render(<LoginScreen />);
  await fireEvent.changeText(screen.getByLabelText('E-mail'), mock.credentials.email);
  await fireEvent.changeText(screen.getByLabelText('Senha'), mock.credentials.password);
  await submit();

  await waitFor(() => expect(router.replace).toHaveBeenCalledWith({
    pathname: '/produtos/[productId]',
    params: { productId },
  }));
});
