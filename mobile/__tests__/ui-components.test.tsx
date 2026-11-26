import { fireEvent, render, screen } from '@testing-library/react-native';

import { AppButton, AppField, ScreenState } from '../components/ui';
import { ConfirmDialogContent } from '../components/ui/ConfirmDialog';

describe('componentes compartilhados', () => {
  test('botão bloqueia ação durante carregamento e quando desabilitado', async () => {
    const onPress = jest.fn();
    const view = await render(<AppButton label="Salvar" onPress={onPress} disabled />);
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));
    expect(onPress).not.toHaveBeenCalled();

    await view.rerender(<AppButton label="Salvar" onPress={onPress} loading />);
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeBusy();
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));
    expect(onPress).not.toHaveBeenCalled();
  });

  test('campo associa rótulo e informa erro de forma acessível', async () => {
    await render(<AppField label="E-mail" value="invalido" error="Informe um e-mail válido" onChangeText={() => {}} />);
    expect(screen.getByLabelText('E-mail')).toHaveDisplayValue('invalido');
    expect(screen.getByRole('alert')).toHaveTextContent('Informe um e-mail válido');
  });

  test('estado de erro oferece nova tentativa; vazio não simula ação', async () => {
    const retry = jest.fn();
    const view = await render(<ScreenState kind="error" title="Falha na consulta" onRetry={retry} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(retry).toHaveBeenCalledTimes(1);
    await view.rerender(<ScreenState kind="empty" title="Sem produtos" />);
    expect(screen.queryByRole('button', { name: 'Tentar novamente' })).toBeNull();
  });

  test('confirmação separa cancelar de confirmar', async () => {
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    await render(<ConfirmDialogContent title="Excluir alerta" message="Tem certeza?" confirmLabel="Excluir" onConfirm={onConfirm} onCancel={onCancel} destructive />);
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Excluir' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  test('confirmação em andamento bloqueia os dois botões', async () => {
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    await render(<ConfirmDialogContent title="Excluir alerta" message="Aguarde" confirmLabel="Excluir" onConfirm={onConfirm} onCancel={onCancel} loading />);
    expect(screen.getByRole('button', { name: 'Excluir' })).toBeBusy();
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', { name: 'Excluir' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();
  });
});
