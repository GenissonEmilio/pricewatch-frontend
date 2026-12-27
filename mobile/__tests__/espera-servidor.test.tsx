/// <reference types="jest" />

import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import { ServerWaitScreen } from '@/features/servidor/ServerWaitScreen';
import { useServer } from '@/features/servidor/useServer';
import type { ServerCheck } from '@/features/servidor/waitForServer';

let returnToApp: (state: AppStateStatus) => void;

beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_event, listener) => {
    returnToApp = listener as typeof returnToApp;
    return { remove: jest.fn() } as unknown as ReturnType<typeof AppState.addEventListener>;
  });
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

const seen: string[] = [];

function Harness({ check }: { check?: ServerCheck }) {
  const { status, retry } = useServer(check);
  if (seen.at(-1) !== status) seen.push(status);
  return status === 'ready' || status === 'checking' ? null : <ServerWaitScreen status={status} onRetry={retry} />;
}

async function open(check?: ServerCheck) {
  seen.length = 0;
  return render(<Harness check={check} />);
}

const pass = (ms: number) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });
const booting = () => Promise.reject(new Error('HTTP 503'));

test('com a API ativa, abre sem mostrar a espera', async () => {
  await open(async () => {});
  await pass(5_000);
  expect(seen).toEqual(['checking', 'ready']);
});

test('sem API real configurada, não espera', async () => {
  await open();
  expect(seen).toEqual(['ready']);
});

test('espera a API acordar e segue sozinho', async () => {
  const check = jest.fn(booting);
  await open(check);
  await pass(1_900);
  expect(seen).toEqual(['checking']);

  await pass(200);
  await pass(118_000);
  expect(screen.getByText('Iniciando o servidor')).toBeOnTheScreen();
  expect(screen.getByText(/^Tempo de espera: 1:5\d$/)).toBeOnTheScreen();

  check.mockResolvedValue(undefined as never);
  await pass(2_000);
  expect(seen).toEqual(['checking', 'starting', 'ready']);
});

test('uma resposta que fica pendente também mostra a espera', async () => {
  await open(() => new Promise(() => {}));
  await pass(2_100);
  expect(seen).toEqual(['checking', 'starting']);
});

test('sem conexão, avisa e continua tentando', async () => {
  const check = jest.fn(() => Promise.reject(new TypeError('Network request failed')));
  await open(check);
  await pass(5_000);
  expect(screen.getByText('Ainda sem resposta')).toBeOnTheScreen();

  check.mockResolvedValue(undefined as never);
  await pass(2_000);
  expect(seen.at(-1)).toBe('ready');
});

test('depois do prazo, oferece tentar de novo', async () => {
  const check = jest.fn(booting);
  await open(check);
  await pass(2_100);
  await pass(250_000);
  expect(screen.getByText('O servidor não respondeu')).toBeOnTheScreen();
  const calls = check.mock.calls.length;
  await pass(60_000);
  expect(check).toHaveBeenCalledTimes(calls);

  check.mockResolvedValue(undefined as never);
  await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));
  await pass(0);
  expect(seen).toEqual(['checking', 'starting', 'failed', 'ready']);
});

test('ao voltar do segundo plano, só mostra a espera se a API hibernou', async () => {
  const check = jest.fn(async () => {});
  await open(check);
  await pass(0);

  await act(async () => { returnToApp('active'); });
  await pass(5_000);
  expect(check).toHaveBeenCalledTimes(2);
  expect(seen).toEqual(['checking', 'ready']);

  check.mockImplementation(booting);
  await act(async () => { returnToApp('active'); });
  await pass(2_100);
  expect(seen.at(-1)).toBe('starting');
});
