# FE-021 — busca, histórico e seleção

Base: `main` em `fde796f`. Contrato local: snapshot `5571f4b`, 48 tipos e 22 operações. Esta entrega amplia testes; não altera endpoints, payloads, dependências ou comportamento de produção.

## Cobertura automatizada

- `mobile/__tests__/catalogo-fluxo.test.tsx`: tela React Native com adapter e cliente HTTP reais, transporte `createMockApi` explícito. Retém a página 2 enquanto uma busca por `256` retorna; liberá-la depois não adiciona variantes antigas. Confere URLs (páginas 1, 2, 1), categoria e faixa em centavos, limpeza dos filtros e botões de detalhe/monitoramento com somente `productId`.
- `mobile/__tests__/historico.test.tsx`: respostas antigas de sucesso e erro não substituem o período de 90 dias. Respostas HTTP controladas de zero/uma captura exibem vazio ou um gráfico identificado com uma captura, data real, loja e origem. Mantém testes de separação por oferta, períodos, atualização e tentativa após falha. Eventos assíncronos são aguardados e mocks reiniciados entre testes.
- `mobile/integration/catalog-selection.browser.mjs`: Chrome real executando Expo Web; paginação, seleção da variante de 256 GB, detalhe, histórico com exatamente um ponto no DOM, troca para 60 dias, retorno ao detalhe e Monitorar sem sessão encaminhando ao login. Exige perfil limpo e modo mock.

Os testes existentes de `produto-ofertas` e `alert-editor` complementam a seleção, inclusive identidade estável diante da mudança de oferta e criação do alerta. Os testes de componente substituem o Link para observar seu destino; o smoke de navegador exercita o Router real. Não confundir esses níveis de evidência.

## Execução em 23/12/2026

Na pasta `mobile`:

| Comando | Resultado |
| --- | --- |
| `npm run test:ci -- --silent` | 25 suítes, 122 testes aprovados |
| `npm run test:contract` | snapshot consistente; validação de fixtures aprovada |
| `npm run test:http` | 7 testes aprovados usando servidor HTTP local |
| `npm run typecheck` | aprovado |
| `npm run lint` | aprovado |

Para repetir o smoke, iniciar em terminais separados:

```sh
cd mobile
CI=1 EXPO_OFFLINE=1 EXPO_PUBLIC_API_TRANSPORT=mock npm run web -- --localhost --port 8091
```

```sh
google-chrome --headless --disable-gpu --disable-background-networking --no-first-run --remote-debugging-port=9223 --user-data-dir=/tmp/fe021-navigation about:blank
```

```sh
cd mobile
node integration/catalog-selection.browser.mjs
```

Resultado: quatro mensagens `PASS` (catálogo, seleção, histórico, monitorar). Neste ambiente restrito, Chrome precisou de `--no-sandbox`. O catálogo também foi conferido pelo DOM hidratado, contendo identificação de dados simulados e produtos. HTTP 200 isoladamente não foi usado como evidência de renderização.

## Falhas, avisos e limites

- A primeira edição por script usou caminho relativo incorreto e falhou antes de alterar arquivos; corrigido. A execução seguinte dos novos testes passou.
- Uma chamada adicional de lint na raiz falhou por ausência de `package.json`; reexecutada em `mobile`, passou.
- O primeiro smoke procurou texto selecionado com caixa exata; React Native Web apresenta o botão em maiúsculas. A espera foi corrigida para comparação sem diferença de caixa, e o fluxo foi reexecutado com sucesso.
- Node emite `MODULE_TYPELESS_PACKAGE_JSON` nos testes HTTP; não houve falha. Chrome emitiu `PHONE_REGISTRATION_ERROR`/`DEPRECATED_ENDPOINT` do serviço GCM, sem impedir renderização/navegação; push não foi validado.
- Não executado em Android/iOS físico ou emulador. Não comprovados gestos, desempenho nativo, API, banco ou fonte reais. Esses itens permanecem no [gate de release](VALIDACAO_RELEASE.md).
- Falhas são injetadas explicitamente nos testes; não foi criado fallback fictício no modo real. Não houve migração nem credencial adicionada.
- Expo e Chrome foram encerrados após validar; arquivos/perfis temporários próprios em `/tmp/fe021-*` foram removidos.
