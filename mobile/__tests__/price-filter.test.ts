import { parsePriceFilter } from '@/features/catalogo/priceFilter';

test.each([['1', 100], ['0,01', 1], ['1.900,00', NaN], ['1999,99', 199999], ['', undefined], ['0', NaN], ['1,234', NaN], ['21474836,48', NaN]])('converte reais para centavos dentro do contrato (%s)', (input, expected) => {
  expect(parsePriceFilter(input)).toEqual(expected);
});
