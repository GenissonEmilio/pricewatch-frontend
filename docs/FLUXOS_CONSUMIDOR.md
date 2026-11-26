# FE-002 — Fluxos do consumidor e mapa de telas

Referência: [issue FE-002](https://github.com/GenissonEmilio/pricewatch-frontend/issues/2). Este mapa acompanha as telas introdutórias React Native em `mobile/app/(tabs)`. O aplicativo Flutter `mobile-price-comparator` serviu de referência **visual**: cabeçalho escuro, fundo claro, cartões brancos, acento roxo e navegação inferior. Seus modelos e chamadas de API não foram copiados.

## Navegação

| Destino | Entrada | Próximo passo | Implementação funcional |
| --- | --- | --- | --- |
| Catálogo | Aba inicial | Busca, produto quando houver dados reais | FE-012 |
| Busca | Aba Buscar ou catálogo | Produto, voltar ao catálogo | FE-013 |
| Produto e comparação | Produto selecionado no catálogo | Histórico, alerta, loja válida | FE-014 |
| Histórico | Produto | Voltar ao mesmo produto | FE-015 |
| Monitoramento | Aba Monitoramento | Entrar, alerta, notificações | FE-008 |
| Novo alerta | Produto identificado ou monitoramento | Entrar se necessário; voltar à origem | FE-009, FE-016 |
| Notificações | Aba Alertas ou monitoramento | Produto correto; voltar à lista | FE-011 |
| Perfil | Aba Perfil | Login ou cadastro; logout após autenticação | FE-007, FE-011 |
| Login e cadastro | Perfil ou ação protegida | Retomar intenção após sessão válida | FE-006, FE-007 |

Todas as rotas estão no grupo `(tabs)`. Uma pilha contém as abas principais em `(main)` e as telas de detalhe. Produto e histórico recebem `productId` na rota; alerta recebe `productId` na navegação. A barra inferior preserva Catálogo e Monitoramento e acrescenta Buscar, Alertas e Perfil. Produto, histórico, alerta, login e cadastro entram na pilha, com retorno à tela de origem. As telas exibem apenas composição e estados, sem afirmar que dados foram carregados.

## Jornadas e estados

1. **Buscar e comparar:** catálogo → busca/filtros → produto → ofertas equivalentes → loja de origem. Retorno preserva a consulta e o produto quando o fluxo funcional for ligado. Sem ofertas, o produto permanece identificado e não aparece preço zero nem botão de compra.
2. **Histórico:** produto → histórico 30/60/90 dias → produto. Sem capturas, mostrar ausência; com um ponto, não inventar curva. Séries de lojas distintas permanecem distintas.
3. **Monitorar:** produto → autenticação se necessária → alerta com `productId` → monitoramento. Cancelar login ou formulário retorna à origem. Salvar só confirma depois da resposta da API.
4. **Uso diário:** monitoramento → editar/pausar/reativar/excluir alerta. Excluir exige confirmação; erro conserva estado anterior. O preço mostra origem, disponibilidade e última captura. Preço vencido não é apresentado como atual.
5. **Notificações:** lista → produto correspondente → lista. Evento conserva sua data e preço histórico; marcar leitura depende da confirmação da API.
6. **Sessão:** após 401, a FE-004/FE-007 tenta renovação; rejeição leva ao login e limpa dados privados. 403 indica acesso negado. Logout impede voltar a telas privadas.

Falha de rede mostra erro e opção de tentar novamente, sem resultados fictícios. Produto inexistente ou sem ofertas, busca vazia, histórico vazio, faixa de preço invertida e sessão expirada têm mensagens próprias. A atualização dos preços é periódica; não há promessa de coleta instantânea ou compra no app.

## Revisão e dependências

Herbert (F1) e Augusto (F2) devem revisar juntos as jornadas acima, incluindo volta entre telas, preço vencido, produto sem ofertas e sessão expirada. Esta implementação mostra as telas introdutórias; autenticação, consultas, mutações, filtros e regras de negócio continuam nas issues próprias. O contrato do backend não estava acessível na análise anterior (HTTP 404); confirmar nele acesso anônimo, validade das ofertas e regras de alertas antes da integração. A revisão conjunta e o teste em aparelho ainda precisam ser registrados no PR.
