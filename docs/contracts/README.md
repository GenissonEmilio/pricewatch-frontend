# Contrato local para o frontend

`openapi.yaml` é uma cópia versionada do contrato da API. `snapshot.json` registra repositório, commit de origem e SHA-256. Este arquivo local permite implementar tipos, cliente HTTP, mocks e telas sem executar o backend ou consultar outro repositório no build/CI.

FE-004 implementa o cliente e transporte selecionável; FE-005 implementa tipos, adapter tipado e mocks. Os 46 schemas e as 20 operações geram arquivos em `mobile/api/` e `mobile/mocks/` com origem, versão e hash no cabeçalho. Isso não significa que as operações de negócio do backend foram implementadas: respeitar `x-implementation` por operação.

O contrato canônico está em [pricewatch-backend/docs/openapi.yaml](https://github.com/GenissonEmilio/pricewatch-backend/blob/main/docs/openapi.yaml). Para atualizar: revisar a mudança, copiar a nova versão, registrar o commit e recalcular `sha256` no snapshot; atualizar tipos, mocks e testes afetados no mesmo PR. O CI usa os arquivos locais, sem baixar contrato nem aguardar implementação do backend. Divergências são discutidas pelo contrato antes de alterar os dois lados.

Mocks são exclusivos de desenvolvimento/testes e não substituem erros da API real. A [homologação conjunta](../VALIDACAO_RELEASE.md) exige evidências reais.

Depois de atualizar o snapshot, execute em `mobile`:

```bash
npm run contract:generate
npm run typecheck
npm run test:contract
```

`test:contract` verifica hash, geração atualizada, schemas, fixtures e trocas HTTP
do adapter com o mock, sem baixar arquivos nem iniciar backend. O CI também
executa essa validação. Não edite os arquivos `*.generated.ts` manualmente.
Os tipos representam a estrutura; limites numéricos, formatos e regras
condicionais continuam nos schemas, verificados com Ajv. Detalhes de uso,
cenários e limites estão no [guia da FE-005](../FE-005.md).
