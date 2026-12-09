# Scripts operacionais e de QA / Operational and QA scripts

## Português (Brasil)
Reúne scripts de auditoria de catálogo, inventário MFIT, processamento de outbox WhatsApp, tarefas de backup/restauração, inicialização local, validação da landing page e testes de integração PostgreSQL.

Scripts que iniciam serviços, restauram chaves, alteram dados ou registram tarefas no Windows podem produzir efeitos persistentes. Leia o código, confirme parâmetros, teste em ambiente descartável e valide backup/rollback antes de executar. Nunca executar scripts de restauração com produção sem autorização explícita.

## English
Contains catalog audit, MFIT inventory, WhatsApp outbox, backup/restore, local startup, landing-page verification, and PostgreSQL integration-test scripts.

Scripts that start services, restore keys, modify data, or register Windows tasks may have persistent effects. Read the code, verify parameters, test in a disposable environment, and validate backup/rollback before execution. Never run restore scripts against production without explicit authorization.
