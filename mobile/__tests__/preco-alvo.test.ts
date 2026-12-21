/// <reference types="jest" />

import {
  formatTargetPrice,
  maskTargetPrice,
  parseTargetPrice,
} from '@/features/alertas/preco-alvo';

test('aplica a máscara à medida que os centavos são digitados ou apagados', () => {
  expect(maskTargetPrice('1')).toBe('0,01');
  expect(maskTargetPrice('0,012')).toBe('0,12');
  expect(maskTargetPrice('123456')).toBe('1.234,56');
  expect(maskTargetPrice('0,0')).toBe('');
});

test('preserva caracteres válidos e rejeita texto ou sinal de negativo', () => {
  expect(maskTargetPrice('1.234,56')).toBe('1.234,56');
  expect(maskTargetPrice('-12')).toBeUndefined();
  expect(maskTargetPrice('12abc')).toBeUndefined();
});

test('converte em centavos inteiros e preenche o valor recebido na edição', () => {
  expect(parseTargetPrice('0,01')).toBe(1);
  expect(parseTargetPrice('1.234,56')).toBe(123456);
  expect(formatTargetPrice(199900)).toBe('1.999,00');
  expect(parseTargetPrice(formatTargetPrice(2_147_483_647))).toBe(2_147_483_647);
});

test.each(['', '0,00', '12,3', '-1,00', '12a,00', '21.474.836,48'])(
  'rejeita o alvo inválido %p',
  (value) => expect(parseTargetPrice(value)).toBeUndefined(),
);