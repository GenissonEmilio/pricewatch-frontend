# Validação da versão integrada

Este checklist registra a homologação conjunta. Não é uma dependência de desenvolvimento nem um bloqueio entre issues FE/BE. A conclusão de uma issue isolada segue seus testes de app ou HTTP; publicar/declarar a versão integrada pronta exige as evidências abaixo. Não marcar um item com base apenas em mocks.

## Evidências da execução

Registrar commit/build do frontend, commit da API, versão do contrato, ambiente, versão das migrações, data, responsável e links/logs sanitizados. Usar contas e dados de teste; não registrar credenciais.

## M3 — primeira versão integrada

- [ ] Instalar e abrir o app apontando para a API real; confirmar que o modo simulado está desativado.
- [ ] Cadastrar, entrar, renovar, encerrar sessão e conferir o isolamento entre duas contas.
- [ ] Consultar catálogo, busca, filtros, comparação e histórico pelo app; conferir variante, vendedor, moeda, origem, frete e timestamps.
- [ ] Com a fonte homologada em BE-027 e coleta real ativa, observar nova captura no PostgreSQL e no histórico do app; mostrar falha/expiração sem fabricar preço corrente.
- [ ] Criar, alterar, pausar, reativar e excluir alerta; comprovar avaliação e notificação interna a partir de captura real elegível, sem duplicação indevida.
- [ ] Reiniciar app e API e conferir persistência; executar atualização/migração preservando dados e demonstrar recuperação operacional.
- [ ] Conferir indisponibilidade, erros e limites de acesso com evidências dos dois lados.

## M4 — push

- [ ] No aparelho físico, autorizar/recusar notificações e registrar/remover o dispositivo na API real conforme sessão.
- [ ] Entregar push pelo provedor real e abrir o produto correto; conferir logout, duplicidade, token rejeitado e falha de entrega sem perder a notificação interna.

Eventos injetados localmente e mocks HTTP comprovam preparação e comportamento isolado. Registrar separadamente quais itens reais ainda não foram executados.
