/// <reference types="jest" />
import { fireEvent, render, screen } from '@testing-library/react-native';
import { AppButton, AppField } from '@/components/ui';

test('seleção continua acessível durante carregamento e impede ativação duplicada', async () => {
  const onPress = jest.fn();
  const view = await render(<AppButton label="30 dias" accessibilityState={{ selected: true }} onPress={onPress} />);
  await fireEvent.press(screen.getByRole('button', { name: '30 dias', selected: true }));
  expect(onPress).toHaveBeenCalledTimes(1);
  await view.rerender(<AppButton label="30 dias" accessibilityState={{ selected: true }} loading onPress={onPress} />);
  const busy = screen.getByRole('button', { name: '30 dias', selected: true, busy: true });
  expect(busy).toBeDisabled();
  await fireEvent.press(busy);
  expect(onPress).toHaveBeenCalledTimes(1);
});

test('erro do campo substitui a dica e fica disponível para anúncio', async () => {
  const view = await render(<AppField label="Preço-alvo" hint="Digite o valor" />);
  expect(screen.getByLabelText('Preço-alvo')).toHaveProp('accessibilityHint', 'Digite o valor');
  await view.rerender(<AppField label="Preço-alvo" hint="Digite o valor" error="Informe um valor válido" />);
  expect(screen.getByLabelText('Preço-alvo')).toHaveProp('accessibilityHint', 'Informe um valor válido');
  expect(screen.getByRole('alert')).toHaveProp('accessibilityLiveRegion', 'polite');
});
