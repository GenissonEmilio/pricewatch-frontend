# Desenvolvimento paralelo

Frontend e backend avançam de forma independente. `deps` e o campo **blocked by** do GitHub contêm somente issues do próprio repositório. `integrationRefs` e links ao outro repositório são referências de compatibilidade, sem bloqueio de início ou conclusão da entrega isolada.

## Frontend

O contrato versionado define métodos, URLs, parâmetros, corpos, status e erros. FE-004 implementa o cliente HTTP e um transporte injetável; FE-005 entrega tipos e mocks HTTP determinísticos. As telas usam o mesmo cliente nos dois modos. Mocks são selecionados explicitamente apenas em desenvolvimento/testes, com estados coerentes para criação, edição, sessão e nova consulta.

As issues de telas, integração, acessibilidade, build e push podem ser concluídas com código executável e testes do app contra esse transporte controlado. Não precisam esperar endpoints, banco ou coletor prontos. O adapter HTTP real e sua configuração devem ficar preparados. Entregar somente desenho, fixtures ou planejamento não conclui uma tela. Ações que não constam do contrato precisam ser contratadas antes de entrar no produto; o backend não precisa estar implementado para testar uma ação contratada.

No modo real, erro da API continua sendo erro: não trocar respostas por dados fictícios nem simular sucesso. A versão de desenvolvimento com mocks precisa ser identificada. Um build instalável pode ser validado antes do backend; isso não comprova funcionamento conjunto em produção.

## Backend

A API valida endpoints, autenticação, serialização e erros por cliente HTTP automatizado, independentemente das telas. Contratos entre coleta, catálogo, alertas e notificações permitem desenvolver adaptadores e regras isoladas; o aceite de persistência, transações ou fonte real continua exigindo evidência dessas integrações quando fizerem parte da issue.

Dependências internas entre Genisson e Felipe foram preservadas. Remover dependência do frontend não implementa Spring Data JPA, migrações, catálogo nem adaptador do provedor. Não substituir esses requisitos por banco em memória ou coletor fictício em produção.

## Integração e conclusão

FE-018/019 preparam e testam o adapter no app; BE-023/024 validam o lado HTTP. Cada lado registra cenários e resultados próprios e pode concluir sua preparação sem aguardar a issue correspondente. FE-022 revisa o fluxo do app; FE-023 valida instalação/build; BE-026 valida operação e atualização do backend por HTTP.

A comprovação ponta a ponta com app, API, PostgreSQL e fonte reais fica no [checklist da versão integrada](VALIDACAO_RELEASE.md). Esse checklist autoriza a versão integrada, sem bloquear a conclusão de tarefas isoladas. Registrar versão e ambiente da evidência; mock de contrato não aprova integração real. Push remoto real é conferido no incremento M4.

Mudanças de contrato precisam atualizar os consumidores e exemplos afetados. Uma proposta de contrato pode ser acordada e testada por ambas as frentes antes de implementar o serviço. Revisão de código e registro de validações continuam necessários; para as entregas de Genisson neste chat, a revisão técnica e integração são executadas pelo próprio fluxo autorizado.
