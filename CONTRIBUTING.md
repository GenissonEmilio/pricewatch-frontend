# Como contribuir com o PriceWatch

1. Escolha uma issue cujas dependências internas permitam avançar e confirme a responsabilidade. Nunca cadastrar blocked by entre frontend e backend.
2. Atualize main e crie uma branch por tarefa. O número real da issue deve aparecer no PR.
3. Implemente comportamento completo e testes proporcionais. Use o contrato para desenvolver os dois lados em paralelo: app com mocks HTTP explícitos; API com cliente HTTP de teste. Migrações e integrações internas reais continuam exigidas onde aplicáveis.
4. Abra PR pequeno, descreva o resultado e informe os comandos realmente executados. Use Closes com a referência completa da issue quando cruzar repositórios.
5. Peça revisão de outra pessoa e registre evidências. Para entregas de Genisson neste chat, a revisão técnica e integração estão autorizadas no próprio fluxo. Não concluir uma tela ou endpoint apenas por planejamento ou fixtures.

## Definição de pronto

- Critérios de aceite atendidos e resultado verificável.
- Testes e checks definidos no projeto passando; simulação distinguida de integração real.
- Erros, estado vazio, autenticação e concorrência tratados quando aplicáveis.
- Sem credenciais, tokens ou dados pessoais reais em código, exemplos e logs.
- Contrato e configuração de operação atualizados; mudança de banco preserva dados existentes.
- PR revisado por outra pessoa; para entregas de Genisson neste chat, revisão técnica concluída no fluxo autorizado. Proteção automática de branch não foi configurada nesta preparação.
- Entrega isolada executável validada pelo contrato; E2E real registrado separadamente em [VALIDACAO_RELEASE.md](docs/VALIDACAO_RELEASE.md).

## Validação neste notebook

No notebook de Genisson, consultar /proc/meminfo, /proc/pressure/memory e processos antes de trabalho pesado. Preservar 3 GiB para o desktop; abaixo de 4 GiB disponíveis, serializar trabalhos pesados. Builds/testes pesados locais usam `/home/genissonemilio/.local/bin/codex-build -- comando argumentos`, com até dois workers. Não contornar uma recusa do executor; containers têm limites próprios. Demais máquinas devem adotar limites adequados ao ambiente.

Após validar, parar apenas servidores temporários criados pela tarefa e limpar resíduos regeneráveis próprios, medindo o espaço livre antes e depois. Preservar bancos, volumes, VMs, dependências em uso e trabalhos de outras pessoas. Não fazer limpeza global de caches.

## Trabalho independente

[Regras de desenvolvimento paralelo](docs/DESENVOLVIMENTO_PARALELO.md): dependências bloqueantes só do próprio repositório. Concluir preparação isolada não exige o outro lado disponível e não aprova automaticamente a versão integrada.
