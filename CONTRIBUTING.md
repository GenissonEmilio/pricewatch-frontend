# Como contribuir com o PriceWatch

1. Escolha uma issue cujas dependências permitam avançar e confirme a responsabilidade com a equipe.
2. Atualize main e crie uma branch por tarefa. O número real da issue deve aparecer no PR.
3. Implemente comportamento completo e testes proporcionais. Atualize contratos e migrações antes dos consumidores.
4. Abra PR pequeno, descreva o resultado e informe os comandos realmente executados. Use Closes com a referência completa da issue quando cruzar repositórios.
5. Peça revisão de outra pessoa. Não concluir apenas porque foram criados arquivos de planejamento ou fixtures.

## Definição de pronto

- Critérios de aceite atendidos e resultado verificável.
- Testes e checks definidos no projeto passando; simulação distinguida de integração real.
- Erros, estado vazio, autenticação e concorrência tratados quando aplicáveis.
- Sem credenciais, tokens ou dados pessoais reais em código, exemplos e logs.
- Contrato e configuração de operação atualizados; mudança de banco preserva dados existentes.
- PR revisado por alguém além do autor. A revisão é um acordo da equipe; proteção automática de branch não foi configurada nesta preparação.

## Validação neste notebook

No notebook de Genisson, consultar /proc/meminfo, /proc/pressure/memory e processos antes de trabalho pesado. Preservar 3 GiB para o desktop; abaixo de 4 GiB disponíveis, serializar trabalhos pesados. Builds/testes pesados locais usam `/home/genissonemilio/.local/bin/codex-build -- comando argumentos`, com até dois workers. Não contornar uma recusa do executor; containers têm limites próprios. Demais máquinas devem adotar limites adequados ao ambiente.

Após validar, parar apenas servidores temporários criados pela tarefa e limpar resíduos regeneráveis próprios, medindo o espaço livre antes e depois. Preservar bancos, volumes, VMs, dependências em uso e trabalhos de outras pessoas. Não fazer limpeza global de caches.
