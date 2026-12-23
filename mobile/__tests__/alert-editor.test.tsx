/// <reference types="jest" />

import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { priceWatchApi } from '@/api/app-client';
import { HttpError } from '@/api/client';
import type { AlertEnvelope } from '@/api/contract.generated';
import EditAlertScreen from '@/app/alertas/editar/[alertId]';
import NewAlertScreen from '@/app/alertas/novo/[productId]';
import { createFixtures } from '@/mocks/fixtures';

jest.mock('@/api/app-client', () => ({
  apiClient: { getSession: () => ({ accessToken: 'token-ficticio' }) },
  isMockApi: true,
  priceWatchApi: { call: jest.fn() },
}));

jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  useLocalSearchParams: () => mockRouteParams,
  router: { dismissTo: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: jest.fn() },
}));

const call = jest.mocked(priceWatchApi!.call);
const { products, alerts } = createFixtures();
const paused = alerts[0];
const product = products.find((item) => item.id === paused.productId)!;
let mockRouteParams: { productId?: string; alertId?: string };

beforeEach(() => {
  call.mockReset();
  jest.mocked(router.dismissTo).mockClear();
  jest.mocked(router.back).mockClear();
  jest.mocked(router.replace).mockClear();
  jest.mocked(router.canGoBack).mockReturnValue(true);
  mockRouteParams = { productId: product.id };
});

function holdSave() {
  let resolve!: (value: AlertEnvelope) => void;
  call.mockReturnValueOnce(new Promise<AlertEnvelope>((finish) => {
    resolve = finish;
  }));
  return resolve;
}

test('bloqueia o cadastro com o alvo vazio', async () => {
  call.mockResolvedValueOnce({ data: product });

  await render(<NewAlertScreen />);
  await screen.findByText(product.name);
  await fireEvent.press(screen.getByRole('button', { name: 'Criar alerta' }));

  expect(screen.getByText('Informe um valor de R$ 0,01 a R$ 21.474.836,47.')).toBeOnTheScreen();
  expect(call).toHaveBeenCalledTimes(1);
});

test('volta ao fluxo anterior e usa catálogo como retorno de link direto', async () => {
  call.mockResolvedValueOnce({ data: product });
  await render(<NewAlertScreen />);
  await screen.findByText(product.name);
  await fireEvent.press(screen.getByRole('button', { name: 'Voltar à tela anterior' }));
  expect(router.back).toHaveBeenCalledTimes(1);
  expect(router.replace).not.toHaveBeenCalled();

  jest.mocked(router.canGoBack).mockReturnValue(false);
  await fireEvent.press(screen.getByRole('button', { name: 'Voltar à tela anterior' }));
  expect(router.replace).toHaveBeenCalledWith('/(tabs)/catalogo');
});

test('cria com o productId da rota e só confirma depois da resposta', async () => {
  call.mockResolvedValueOnce({ data: product });
  const resolve = holdSave();

  await render(<NewAlertScreen />);
  const field = await screen.findByLabelText('Preço-alvo (R$)');
  await fireEvent.changeText(field, '220000');

  const button = screen.getByRole('button', { name: 'Criar alerta' });
  await fireEvent.press(button);
  expect(button).toBeDisabled();
  await fireEvent.press(button);
  expect(call).toHaveBeenCalledTimes(2);
  expect(call).toHaveBeenLastCalledWith('createAlert', {
    body: { productId: product.id, targetPriceCents: 220000 },
    signal: expect.any(AbortSignal),
  });
  expect(screen.queryByText('Alerta criado.')).toBeNull();

  await act(async () => resolve({
    data: { ...paused, status: 'active', targetPriceCents: 220000 },
  }));
  expect(screen.getByText('Alerta criado.')).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('button', { name: 'Voltar ao Monitoramento' }));
  expect(router.dismissTo).toHaveBeenCalledWith('/(tabs)/monitoramento');
});

test('mostra o conflito de duplicidade sem confirmar cadastro', async () => {
  call.mockResolvedValueOnce({ data: product });
  call.mockRejectedValueOnce(new HttpError(409, 'ALERT_ALREADY_EXISTS'));

  await render(<NewAlertScreen />);
  await fireEvent.changeText(await screen.findByLabelText('Preço-alvo (R$)'), '220000');
  await fireEvent.press(screen.getByRole('button', { name: 'Criar alerta' }));

  expect(await screen.findByText('Já existe um alerta para este produto.')).toBeOnTheScreen();
  expect(screen.queryByText('Alerta criado.')).toBeNull();
});

test('mostra o erro quando o produto não existe', async () => {
  call.mockRejectedValueOnce(new HttpError(404, 'NOT_FOUND'));

  await render(<NewAlertScreen />);

  expect(await screen.findByText('Produto não encontrado')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Criar alerta' })).toBeNull();
});

test('carrega o alerta da rota, preenche o alvo e envia só o novo preço na edição', async () => {
  mockRouteParams = { alertId: paused.id };
  call.mockResolvedValueOnce({ data: paused });
  call.mockResolvedValueOnce({ data: product });
  const resolve = holdSave();

  await render(<EditAlertScreen />);
  const field = await screen.findByLabelText('Preço-alvo (R$)');
  expect(field).toHaveDisplayValue('1.999,00');
  expect(call).toHaveBeenNthCalledWith(1, 'getAlert', {
    path: { id: paused.id },
    signal: expect.any(AbortSignal),
  });
  expect(call).toHaveBeenNthCalledWith(2, 'getProduct', {
    path: { id: paused.productId },
    signal: expect.any(AbortSignal),
  });

  await fireEvent.changeText(field, '209900');
  await fireEvent.press(screen.getByRole('button', { name: 'Salvar alterações' }));
  expect(call).toHaveBeenLastCalledWith('updateAlert', {
    path: { id: paused.id },
    body: { targetPriceCents: 209900 },
    signal: expect.any(AbortSignal),
  });
  expect(screen.queryByText('Alerta atualizado.')).toBeNull();

  await act(async () => resolve({ data: { ...paused, targetPriceCents: 209900 } }));
  expect(screen.getByText('Alerta atualizado.')).toBeOnTheScreen();
});

test('preserva o valor digitado e permite tentar salvar após falha de rede', async () => {
  mockRouteParams = { alertId: paused.id };
  call.mockResolvedValueOnce({ data: paused });
  call.mockResolvedValueOnce({ data: product });
  call.mockRejectedValueOnce(new TypeError('Falha de rede simulada'));
  call.mockResolvedValueOnce({ data: { ...paused, targetPriceCents: 209900 } });

  await render(<EditAlertScreen />);
  const field = await screen.findByLabelText('Preço-alvo (R$)');
  await fireEvent.changeText(field, '209900');
  await fireEvent.press(screen.getByRole('button', { name: 'Salvar alterações' }));

  expect(await screen.findByText('Não foi possível salvar o alerta. Tente novamente.')).toBeOnTheScreen();
  expect(field).toHaveDisplayValue('2.099,00');
  expect(screen.queryByText('Alerta atualizado.')).toBeNull();

  await fireEvent.press(screen.getByRole('button', { name: 'Salvar alterações' }));
  expect(await screen.findByText('Alerta atualizado.')).toBeOnTheScreen();
});
