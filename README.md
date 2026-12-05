# PriceWatch Frontend React Native

App React Native com Expo e TypeScript. A fundação de navegação e configuração HTTP está em `mobile/`; as telas e serviços evoluem nas issues. No produto integrado, preços informam origem, variante, disponibilidade e data de observação.

## Desenvolvimento independente

Frontend pode implementar e concluir suas tarefas sem aguardar o backend. O [contrato local versionado](docs/contracts/README.md) orienta tipos, cliente HTTP e mocks explícitos de desenvolvimento/testes. FE-004/005 entregam esses adapters; as telas usam o contrato mesmo com endpoints ainda planejados. Produção usa a API real e não troca falhas por dados fictícios.

- [Backlog e dependências internas](docs/BACKLOG.md).
- [Regras de trabalho paralelo](docs/DESENVOLVIMENTO_PARALELO.md).
- [Checklist da versão integrada](docs/VALIDACAO_RELEASE.md).
- [Guia da equipe](https://github.com/GenissonEmilio/pricewatch-backend/blob/main/docs/GUIA_IMPLEMENTACAO.md) e [escopo](https://github.com/GenissonEmilio/pricewatch-backend/blob/main/docs/ESCOPO.md).
- [Como contribuir](CONTRIBUTING.md).

## Executar a fundação

```bash
cd mobile
npm ci
npm run start
```

Copiar `mobile/.env.example` para `mobile/.env` e configurar a URL pública conforme o ambiente. O desenvolvimento por mocks do contrato não exige um servidor backend disponível. A escolha explícita do transporte será implementada em FE-004/005.

Checks definidos em `mobile/package.json`:

```bash
npm run typecheck
npm run lint
npm run test:ci
```

Builds/testes pesados no notebook de Genisson seguem o limitador descrito em [CONTRIBUTING.md](CONTRIBUTING.md). Concluir tarefas isoladas não aprova automaticamente a versão integrada.

## Equipe

F1: [Jośe Herbert](https://github.com/Jose-Herbert-13). F2: [Jóse Augusto](https://github.com/Augusto-Junior12).
