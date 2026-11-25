/// <reference types="jest" />

import { parseApiConfig } from '../config/api';

test('aceita uma URL pública e remove a barra final', () => {
  expect(parseApiConfig('https://api.example.com/v1/')).toEqual({
    status: 'ready',
    baseUrl: 'https://api.example.com/v1',
  });
});

test.each([undefined, '', '   '])('aceita configuração ausente (%p)', value => {
  expect(parseApiConfig(value)).toEqual({ status: 'missing' });
});

test.each([
  'api.example.com',
  'https://',
  'ftp://api.example.com',
  'https://usuario:senha@api.example.com',
  'https://api.example.com/?token=exemplo',
])('rejeita uma URL inválida para a configuração (%p)', value => {
  expect(parseApiConfig(value)).toEqual({ status: 'invalid' });
});