# Contrato local para o frontend

`openapi.yaml` é uma cópia versionada do contrato da API. `snapshot.json` registra repositório, commit de origem e SHA-256. Este arquivo local permite implementar tipos, cliente HTTP, mocks e telas sem executar o backend ou consultar outro repositório no build/CI.

FE-004 implementa o cliente e transporte selecionável; FE-005 implementa tipos e mocks. A presença do snapshot não significa que esses adapters ou as operações de negócio já foram implementados. Respeitar `x-implementation` por operação.

O contrato canônico está em [pricewatch-backend/docs/openapi.yaml](https://github.com/GenissonEmilio/pricewatch-backend/blob/main/docs/openapi.yaml). Para atualizar: revisar a mudança, copiar a nova versão, registrar o commit e recalcular `sha256` no snapshot; atualizar tipos, mocks e testes afetados no mesmo PR. O CI usa os arquivos locais, sem baixar contrato nem aguardar implementação do backend. Divergências são discutidas pelo contrato antes de alterar os dois lados.

Mocks são exclusivos de desenvolvimento/testes e não substituem erros da API real. A [homologação conjunta](../VALIDACAO_RELEASE.md) exige evidências reais.
