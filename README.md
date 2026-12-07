# PriceWatch Frontend React Native

App React Native com Expo e TypeScript. A fundação de navegação e configuração HTTP está em `mobile/`; as telas e serviços evoluem nas issues. No produto integrado, preços informam origem, variante, disponibilidade e data de observação.

## Desenvolvimento independente

Frontend pode implementar e concluir suas tarefas sem aguardar o backend. O [contrato local versionado](docs/contracts/README.md) orienta tipos, cliente HTTP e mocks explícitos de desenvolvimento/testes. FE-004/005 entregam esses adapters; as telas usam o contrato mesmo com endpoints ainda planejados. Produção usa a API real e não troca falhas por dados fictícios.

- [Backlog e dependências internas](docs/BACKLOG.md).
- [Regras de trabalho paralelo](docs/DESENVOLVIMENTO_PARALELO.md).
- [Checklist da versão integrada](docs/VALIDACAO_RELEASE.md).
- [Guia da equipe](https://github.com/GenissonEmilio/pricewatch-backend/blob/main/docs/GUIA_IMPLEMENTACAO.md) e [escopo](https://github.com/GenissonEmilio/pricewatch-backend/blob/main/docs/ESCOPO.md).
- [Como contribuir](CONTRIBUTING.md).

## Executar o frontend

```bash
cd mobile
npm ci
npm start
```

Para usar a API real, copie `.env.example` para `.env.local` dentro
de `mobile` e configure `EXPO_PUBLIC_API_URL` com o endereço da API
até `/api/v1`. A variável é pública. Use nela somente o endereço.
Falhas do transporte real chegam ao chamador.

Para validar com mock explícito no Android, rode:

```bash
EXPO_PUBLIC_API_TRANSPORT=mock npm start -- --go
```

No Expo Go, abra **Catálogo**, toque em **Consultar API**, simule
uma falha e tente novamente. Depois alterne entre **Catálogo** e
**Monitoramento**. A demonstração fica disponível em desenvolvimento.

## Validar o cliente HTTP

Dentro de `mobile`, rode:

```bash
npm run typecheck
npm run lint
npm run test:ci
npm run test:http
```

Os testes HTTP usam um servidor Node em `127.0.0.1` com uma porta
livre. O teste de contrato confere requisições e respostas contra
`docs/contracts/openapi.yaml`.

O cliente mantém a sessão em memória nesta etapa. Ele compartilha
uma renovação entre chamadas protegidas que recebem `401`, devolve
`403` ao chamador e limpa a sessão local no logout. Login e
armazenamento seguro ficam na FE-007.

A validação nativa desta entrega foi feita no Android com Expo Go
e mock explícito. A validação com API, banco e fonte reais faz
parte do checklist da versão integrada.

Builds e testes pesados no notebook de Genisson seguem o limitador
descrito em [CONTRIBUTING.md](CONTRIBUTING.md).

## Equipe

F1: [Jośe Herbert](https://github.com/Jose-Herbert-13). F2: [Jóse Augusto](https://github.com/Augusto-Junior12).
