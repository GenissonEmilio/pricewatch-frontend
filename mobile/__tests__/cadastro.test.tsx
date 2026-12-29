/// <reference types="jest" />

import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { priceWatchApi } from '@/api/app-client';
import { HttpError } from '@/api/client';
import type { UserEnvelope } from '@/api/contract.generated';
import CadastroScreen from '@/app/cadastro';

jest.mock('@/api/app-client', () => ({
  isMockApi: true,
  priceWatchApi: { call: jest.fn() },
}));

jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  router: { dismissTo: jest.fn() },
}));

const callApi = jest.mocked(priceWatchApi!.call);

beforeEach(() => {
  callApi.mockReset();
  jest.mocked(router.dismissTo).mockClear();
});

async function fillValidForm() {
  await fireEvent.changeText(screen.getByLabelText('Nome'), ' Ana Teste ');
  await fireEvent.changeText(screen.getByLabelText('E-mail'), ' ANA@EXAMPLE.COM ');
  await fireEvent.changeText(screen.getByLabelText('Senha'), 'senha-teste-123');
  await fireEvent.changeText(screen.getByLabelText('Confirme a senha'), 'senha-teste-123');
}

test('mostra os erros dos campos e não envia um formulário vazio', async () => {
  await render(<CadastroScreen />);
  await fireEvent.press(screen.getByRole('button', { name: 'Criar conta' }));

  expect(screen.getByText('Informe um nome de 2 a 120 caracteres.')).toBeOnTheScreen();
  expect(screen.getByText('Informe um e-mail válido.')).toBeOnTheScreen();
  expect(screen.getByText('Use uma senha de 12 a 128 caracteres.')).toBeOnTheScreen();
  expect(screen.getByText('Confirme a senha.')).toBeOnTheScreen();
  expect(callApi).not.toHaveBeenCalled();
});

test('envia uma vez enquanto a API responde e permite voltar após o sucesso', async () => {
  let finish!: (response: UserEnvelope) => void;
  callApi.mockReturnValueOnce(new Promise<UserEnvelope>((resolve) => {
    finish = resolve;
  }));

  await render(<CadastroScreen />);
  await fillValidForm();

  const button = screen.getByRole('button', { name: 'Criar conta' });
  await fireEvent.press(button);
  expect(screen.getByRole('button', { name: 'Criar conta' })).toBeDisabled();
  await fireEvent.press(button);

  expect(callApi).toHaveBeenCalledTimes(1);
  expect(callApi).toHaveBeenCalledWith('register', {
    body: { name: 'Ana Teste', email: 'ana@example.com', password: 'senha-teste-123' },
    signal: expect.any(AbortSignal),
  });

  await act(async () => {
    finish({
      data: {
        id: 'a0000000-0000-4000-8000-000000000001',
        name: 'Ana Teste',
        email: 'ana@example.com',
        role: 'consumer',
      },
    });
  });

  expect(screen.getByText('Conta criada.')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
  expect(router.dismissTo).toHaveBeenCalledWith('/login');
  await fireEvent.press(screen.getByRole('button', { name: 'Voltar ao Monitoramento' }));
  expect(router.dismissTo).toHaveBeenCalledWith('/(tabs)/monitoramento');
});

test('associa e-mail duplicado ao campo de e-mail', async () => {
  callApi.mockRejectedValueOnce(new HttpError(409, 'EMAIL_ALREADY_REGISTERED'));

  await render(<CadastroScreen />);
  await fillValidForm();
  await fireEvent.press(screen.getByRole('button', { name: 'Criar conta' }));

  expect(await screen.findByText('Já existe uma conta com este e-mail.')).toBeOnTheScreen();
  expect(screen.getByLabelText('E-mail')).toHaveDisplayValue(' ANA@EXAMPLE.COM ');
  expect(screen.getByRole('button', { name: 'Criar conta' })).toBeEnabled();
});

test('mostra a mensagem por campo devolvida pela API', async () => {
  callApi.mockRejectedValueOnce(new HttpError(400, 'VALIDATION_ERROR', [
    { field: 'name', message: 'Revise o nome informado.' },
  ]));

  await render(<CadastroScreen />);
  await fillValidForm();
  await fireEvent.press(screen.getByRole('button', { name: 'Criar conta' }));

  expect(await screen.findByText('Revise o nome informado.')).toBeOnTheScreen();
  expect(screen.queryByText('Conta criada.')).toBeNull();
});