# PriceWatch Frontend React Native

> **Projeto Integrador 2026/02 (IFS):** a documentação da entrega, os scripts SQL e as instruções de instalação estão no repositório da API, em [`entrega/`](https://github.com/GenissonEmilio/pricewatch-backend/blob/main/entrega/README.md). As telas estão no [projeto de interface](https://github.com/GenissonEmilio/pricewatch-backend/blob/main/entrega/13-projeto-de-interface.md).

App React Native com Expo e TypeScript. Navegação, cliente HTTP, tipos e fixtures pelo contrato estão em `mobile/`; as telas e serviços evoluem nas issues. No produto integrado, preços informam origem, variante, disponibilidade e data de observação.

## Desenvolvimento independente

Frontend pode implementar e concluir suas tarefas sem aguardar o backend. O [contrato local versionado](docs/contracts/README.md) orienta tipos, cliente HTTP e mocks explícitos de desenvolvimento/testes. FE-004/005 implementam esses adapters; as telas usam o contrato mesmo com endpoints ainda planejados. Produção usa a API real e não troca falhas por dados fictícios.

- [Backlog e dependências internas](docs/BACKLOG.md).
- [Regras de trabalho paralelo](docs/DESENVOLVIMENTO_PARALELO.md).
- [Checklist da versão integrada](docs/VALIDACAO_RELEASE.md).
- [Revisão FE-022: evidências e pendências Android](docs/FE-022.md).
- [Guia da equipe](https://github.com/GenissonEmilio/pricewatch-backend/blob/main/docs/GUIA_IMPLEMENTACAO.md) e [escopo](https://github.com/GenissonEmilio/pricewatch-backend/blob/main/docs/ESCOPO.md).
- [Como contribuir](CONTRIBUTING.md).

## Executar o frontend

```bash
cd mobile
npm ci
npm start
```

Para usar uma API real, copie `.env.example` para `.env.local` dentro
de `mobile` e configure `EXPO_PUBLIC_API_URL` com o endereço da API
até `/api/v1`. A variável é pública. Use nela somente o endereço.
Falhas do transporte real chegam ao chamador.

Para validar com mock explícito no Android, rode:

```bash
EXPO_PUBLIC_API_TRANSPORT=mock npm start -- --go
```

No Expo Go, abra **Catálogo** e aguarde a primeira página. Toque em
**Simular falha ao carregar mais** e confira que os produtos já carregados
continuam visíveis. Toque em **Tentar novamente** e, se houver mais páginas,
use **Carregar mais** até aparecer **Você chegou ao fim da lista**.
Altere a categoria para conferir que a consulta reinicia na primeira página.

Os dados são fictícios e usam o relógio fixo `2026-12-05T12:15:00Z`.
O mock conserva os dados em memória durante a execução do app. Veja o
[guia da FE-005](docs/FE-005.md) para consumir o adapter tipado e controlar
fixtures nos testes, e o [roteiro da FE-012](docs/FE-012.md) para
conferir a paginação do catálogo.

Para instalar o development build e validar push com a API real em um
celular, siga o [roteiro da FE-024](docs/FE-024.md).

## Validar o cliente HTTP

Dentro de `mobile`, rode:

```bash
npm run typecheck
npm run lint
npm run test:ci
npm run test:http
npm run test:contract
```

Os testes HTTP usam um servidor Node em `127.0.0.1` com uma porta
livre. O check de contrato confere o SHA-256 do snapshot, os arquivos gerados,
fixtures, requisições e respostas contra `docs/contracts/openapi.yaml`, sem backend.

O cliente mantém a sessão em memória nesta etapa. Ele compartilha
uma renovação entre chamadas protegidas que recebem `401`, devolve
`403` ao chamador e limpa a sessão local no logout. Login e
armazenamento seguro ficam na FE-007.

A FE-004 registra validação no Android com Expo Go e mock explícito.
A FE-005 foi validada no navegador e por exportação do bundle Android;
a execução nativa desta alteração ainda precisa ser conferida em dispositivo.
A validação com API, banco e fonte reais faz parte do checklist da versão integrada.

Builds e testes pesados no notebook de Genisson seguem o limitador
descrito em [CONTRIBUTING.md](CONTRIBUTING.md).

## Cadastro de conta (FE-006)

Para testar com o backend desligado, execute:

```bash
cd mobile
EXPO_PUBLIC_API_TRANSPORT=mock npm start -- --go
```

No Expo Go, abra **Monitoramento → Criar conta**. Confira os erros
dos campos em branco e das senhas diferentes. Cadastre um e-mail
fictício, volte para Monitoramento e tente cadastrá-lo novamente
na mesma execução do app. O erro de e-mail duplicado deve aparecer
no próprio campo.

O formulário usa o adapter compartilhado para enviar
`POST /auth/register`. O contrato retorna `201` com a conta criada,
sem abrir uma sessão. O login será ligado na FE-007.

O cadastro foi exercitado no Expo Go em Android com mock explícito.
A validação com a API real faz parte da integração da versão.

## Equipe

F1: [Jośe Herbert](https://github.com/Jose-Herbert-13). F2: [Jóse Augusto](https://github.com/Augusto-Junior12).
