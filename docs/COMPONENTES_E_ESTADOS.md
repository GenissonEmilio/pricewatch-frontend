# FE-003 — Componentes e estados comuns

Os componentes compartilhados ficam em `mobile/components/ui` e são exportados pelo `index.ts`. As cores do visual PriceWatch ficam em `theme.ts`. As telas F1 (login, monitoramento, alertas) e F2 (catálogo, busca, produto, histórico) usam os mesmos campos, botões e estados por meio de `PreviewScreen` ou diretamente.

| Componente | Contrato de uso | Estado relevante |
| --- | --- | --- |
| `AppButton` | `label`, `onPress`, `variant`, `disabled`, `loading` | Desabilitado ou carregando bloqueia o toque; carregando exibe indicador e estado acessível ocupado. |
| `AppField` | `label`, props de `TextInput`, `hint`, `error` | Rótulo acessível, dica e erro anunciado como alerta. `editable={false}` identifica os campos ilustrativos da FE-002. |
| `AppCard` | Conteúdo e props de `View` | Superfície e borda comuns. |
| `ScreenState` | `kind`, `title`, `message`, `onRetry` | Carregamento, erro com nova tentativa e vazio sem ação fictícia. |
| `ConfirmDialog` | `visible`, título, mensagem, confirmação, cancelamento | Cancelar não executa a mutação; carregamento bloqueia ações repetidas; opção destrutiva usa cor própria. |

Os componentes não fazem chamadas HTTP. A tela que os utiliza controla o estado e só informa sucesso após a resposta do serviço. `ConfirmDialog` será ligado às ações reais de alertas na FE-010; nesta issue sua ação é testada isoladamente. Os campos e botões ilustrativos das telas FE-002 permanecem desabilitados até as issues de fluxo.

## Validação

Executar em `mobile/`: `npm run typecheck`, `EXPO_NO_TELEMETRY=1 npm run lint` e `npm run test:ci`. Os testes de componentes cobrem bloqueio de botão, estado de carregamento, erro acessível do campo, nova tentativa e confirmação/cancelamento. Não há banco, provedor ou API envolvidos nesses testes.
